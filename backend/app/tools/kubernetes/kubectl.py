"""
Guarded kubectl: an allowlist of commands that change the cluster.

There is no shell, so pipes, redirects and other programs cannot be used.
Anything not listed here is refused, and the commands that remain still need
the user's approval (app/agents/approval.py).
"""

import os
import re
import shlex
import shutil
import subprocess

import yaml

from app.tools.kubernetes.connection import IN_CLUSTER, active_cluster

TIMEOUT_SECONDS = 120
OUTPUT_LIMIT = 2000
MANIFEST_LIMIT = 20_000
# Secrets of InfraMind itself that kubectl and its credential plugins never need.
PRIVATE_ENV = re.compile(r"(API_KEY|DATABASE_URL|PASSWORD)")

NAME = re.compile(r"^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$")
VALUE = re.compile(r"^[A-Za-z0-9_.,:/@=+%-]*$")

KINDS = {
    "deployment": "deployment", "deployments": "deployment", "deploy": "deployment",
    "statefulset": "statefulset", "statefulsets": "statefulset", "sts": "statefulset",
    "daemonset": "daemonset", "daemonsets": "daemonset", "ds": "daemonset",
    "pod": "pod", "pods": "pod", "po": "pod",
    "service": "service", "services": "service", "svc": "service",
    "job": "job", "jobs": "job",
}
WORKLOADS = {"deployment", "statefulset", "daemonset"}

# Verb -> {flag: takes a value}. "-n" is accepted everywhere it makes sense.
FLAGS = {
    "scale": {"--replicas": True},
    "rollout restart": {},
    "rollout undo": {"--to-revision": True},
    "rollout pause": {},
    "rollout resume": {},
    "set image": {},
    "set resources": {"-c": True, "--containers": True, "--limits": True, "--requests": True},
    "set env": {"-c": True, "--containers": True},
    "label": {"--overwrite": False},
    "annotate": {"--overwrite": False},
    "delete": {},
    "create job": {"--from": True},
    "apply": {"-f": True},
    "cordon": {},
    "uncordon": {},
    "drain": {"--ignore-daemonsets": False, "--delete-emptydir-data": False},
}
NODE_VERBS = {"cordon", "uncordon", "drain"}
NO_DRY_RUN = {"rollout restart", "rollout pause", "rollout resume"}

# What a manifest may create. No Secrets, RBAC, namespaces or webhooks.
MANIFEST_KINDS = {
    "Deployment", "StatefulSet", "DaemonSet", "Service", "ConfigMap", "Job", "CronJob",
    "HorizontalPodAutoscaler", "PodDisruptionBudget", "Ingress",
}
# Pod settings that would give a workload access to the node or other identities.
API_VERSIONS = {"v1", "apps/v1", "batch/v1", "autoscaling/v1", "autoscaling/v2",
                "policy/v1", "networking.k8s.io/v1"}
ESCALATING = {"hostPath", "hostNetwork", "hostPID", "hostIPC", "hostPort", "privileged",
              "capabilities", "serviceAccountName", "serviceAccount"}


class CommandRefused(Exception):
    """The command is not allowed; the message says why."""


def kubectl_enabled() -> bool:
    return os.getenv("KUBECTL_ENABLED", "false").lower() == "true"


def _split_flags(verb: str, words: list[str]) -> tuple[list[str], dict[str, str]]:
    positional, flags = [], {}
    items = iter(words)
    for word in items:
        # "key-" removes a label or variable; it does not start with a dash.
        if not word.startswith("-"):
            positional.append(word)
            continue
        flag, has_value, value = word.partition("=")
        if flag == "--namespace":
            flag = "-n"
        takes_value = True if flag == "-n" else FLAGS[verb].get(flag)
        if takes_value is None:
            raise CommandRefused(f"The flag {flag} is not allowed with {verb}.")
        if takes_value and not has_value:
            value = next(items, "")
        if takes_value and (not value or value.startswith("-") and value != "-"):
            raise CommandRefused(f"The flag {flag} needs a value.")
        if not takes_value and has_value:
            raise CommandRefused(f"Write {flag} without a value.")
        if not VALUE.match(value):
            raise CommandRefused(f"Unsupported characters in {flag}.")
        flags[flag] = value
    return positional, flags


def _resource(words: list[str], allowed: set[str]) -> tuple[str, str, list[str]]:
    """Read "kind name" or "kind/name"; return it with the remaining words."""
    if words and "/" in words[0]:
        kind, name, rest = *words[0].split("/", 1), words[1:]
    elif len(words) >= 2:
        kind, name, rest = words[0], words[1], words[2:]
    else:
        raise CommandRefused("Name one resource, for example deployment/web.")
    kind = KINDS.get(kind.lower())
    if kind not in allowed:
        raise CommandRefused(f"Allowed here: {', '.join(sorted(allowed))}.")
    if not NAME.match(name):
        raise CommandRefused("Invalid resource name.")
    return kind, name, rest


def _walk_keys(value):
    if isinstance(value, dict):
        for key, item in value.items():
            yield key
            yield from _walk_keys(item)
    elif isinstance(value, list):
        for item in value:
            yield from _walk_keys(item)


def _check_manifest(manifest: str, namespace: str) -> tuple[str, str]:
    """Return (the objects named, the manifest as it will be applied)."""
    if len(manifest) > MANIFEST_LIMIT:
        raise CommandRefused("The manifest is too large.")
    try:
        documents = [d for d in yaml.safe_load_all(manifest) if d is not None]
    except yaml.YAMLError:
        raise CommandRefused("The manifest is not valid YAML.")
    if not documents:
        raise CommandRefused("The manifest is empty.")

    names = []
    for document in documents:
        kind = document.get("kind") if isinstance(document, dict) else None
        if kind not in MANIFEST_KINDS or document.get("apiVersion") not in API_VERSIONS:
            raise CommandRefused(f"Manifests may not contain {kind or 'that'}.")
        meta = document.get("metadata") or {}
        if meta.get("namespace") not in (None, namespace):
            raise CommandRefused("The manifest namespace must match -n.")
        found = ESCALATING.intersection(_walk_keys(document))
        if found:
            raise CommandRefused(f"Manifests may not set {', '.join(sorted(found))}.")
        names.append(f"{kind}/{meta.get('name')}")
    # Apply what was checked: kubectl might read the original YAML differently.
    return ", ".join(names), yaml.safe_dump_all(documents, sort_keys=False)


def parse_command(command: str, manifest: str | None, protected: set[str]) -> dict:
    """Check a command. Returns {verb, argv, namespace, target, manifest}."""
    try:
        words = shlex.split(command or "")
    except ValueError:
        raise CommandRefused("The command has unbalanced quotes.")
    if words[:1] == ["kubectl"]:
        words = words[1:]

    verb = " ".join(words[:2]) if words[:1] in (["rollout"], ["set"], ["create"]) else (
        words[0] if words else ""
    )
    if verb not in FLAGS:
        raise CommandRefused(f"Not an allowed command. Allowed: {', '.join(sorted(FLAGS))}.")
    positional, flags = _split_flags(verb, words[len(verb.split()):])

    namespace = flags.get("-n")
    if verb in NODE_VERBS:
        if namespace or len(positional) != 1 or not NAME.match(positional[0]):
            raise CommandRefused(f"Use: {verb} <node>")
        target = f"node/{positional[0]}"
    else:
        if not namespace or not NAME.match(namespace):
            raise CommandRefused("Give the namespace with -n.")
        if namespace in protected:
            raise CommandRefused(f"Namespace {namespace} is protected from changes.")

        if verb == "apply":
            if positional or flags.get("-f") != "-" or not manifest:
                raise CommandRefused("Use: apply -f - -n <namespace>, with the manifest.")
            target, manifest = _check_manifest(manifest, namespace)
        elif verb == "create job":
            source = flags.get("--from", "")
            if len(positional) != 1 or not NAME.match(positional[0]) \
                    or not source.startswith("cronjob/") or not NAME.match(source[8:]):
                raise CommandRefused("Use: create job <name> --from=cronjob/<name> -n <ns>")
            target = f"job/{positional[0]}"
        else:
            allowed = {
                "scale": {"deployment", "statefulset"},
                "delete": {"job"},
                "label": WORKLOADS | {"pod", "service"},
                "annotate": WORKLOADS | {"pod", "service"},
            }.get(verb, WORKLOADS)
            kind, name, rest = _resource(positional, allowed)
            target = f"{kind}/{name}"
            if verb in ("set image", "set env", "label", "annotate"):
                changes = [w for w in rest if "=" in w or w.endswith("-")]
                if not rest or changes != rest or not all(VALUE.match(w) for w in rest):
                    raise CommandRefused(f"{verb} needs key=value pairs.")
            elif rest:
                raise CommandRefused(f"{verb} takes one resource.")
            if verb == "scale" and not flags.get("--replicas", "").isdigit():
                raise CommandRefused("scale needs --replicas=<number>.")

    if manifest and verb != "apply":
        raise CommandRefused("A manifest is only used with apply.")
    return {"verb": verb, "argv": words, "namespace": namespace or "(node)",
            "target": target, "manifest": manifest}


def _kubectl(argv: list[str], stdin: str | None = None, ok: tuple[int, ...] = (0,)) -> str:
    binary = shutil.which("kubectl")
    if not binary:
        raise CommandRefused("kubectl is not installed where InfraMind runs.")
    cluster = active_cluster()
    context = [] if cluster == IN_CLUSTER else [f"--context={cluster}"]
    env = {k: v for k, v in os.environ.items() if not PRIVATE_ENV.search(k)}
    try:
        done = subprocess.run(
            [binary, *argv, *context, "--request-timeout=30s"],
            input=stdin or "",
            capture_output=True,
            text=True,
            timeout=TIMEOUT_SECONDS,
            env=env,
        )
    except subprocess.TimeoutExpired:
        raise CommandRefused("kubectl did not finish in time. Check the cluster.")
    if done.returncode not in ok:
        raise CommandRefused(done.stderr.strip()[:OUTPUT_LIMIT] or "kubectl failed.")
    return done.stdout.strip()[:OUTPUT_LIMIT]


def run_command(parsed: dict, dry_run: bool) -> str:
    verb, argv, manifest = parsed["verb"], list(parsed["argv"]), parsed["manifest"]
    if verb == "drain":
        argv.append("--timeout=90s")
    if not dry_run:
        return _kubectl(argv, manifest)
    if verb in NO_DRY_RUN:
        # kubectl cannot dry-run these; at least check that the target exists.
        return _kubectl(["get", parsed["target"], "-n", parsed["namespace"], "-o", "name"])

    preview = _kubectl([*argv, "--dry-run=server"], manifest)
    if verb == "apply":
        try:
            # Exit status 1 means there are differences.
            diff = _kubectl(["diff", "-f", "-", "-n", parsed["namespace"]], manifest, ok=(0, 1))
        except CommandRefused:
            diff = ""
        preview = f"{preview}\n\n{diff}".strip()
    return preview

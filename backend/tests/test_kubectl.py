"""The kubectl guard: what is accepted and what is refused."""

import pytest

from app.tools.kubernetes.kubectl import CommandRefused, parse_command

PROTECTED = {"kube-system"}
DEPLOYMENT = """
apiVersion: apps/v1
kind: Deployment
metadata: {name: web}
spec: {template: {spec: {containers: [{name: web, image: nginx}]}}}
"""


@pytest.mark.parametrize(
    "command",
    [
        "kubectl scale deploy/web --replicas=3 -n shop",
        "rollout undo deployment web -n shop --to-revision 2",
        "rollout restart sts/db -n shop",
        "set resources deployment/web -n shop --limits=cpu=500m,memory=256Mi",
        "set env deployment/web -n shop MODE=fast OLD-",
        "create job nightly-now --from=cronjob/nightly -n shop",
        "delete job nightly-now -n shop",
        "drain worker-1 --ignore-daemonsets",
    ],
)
def test_allowed(command):
    assert parse_command(command, None, PROTECTED)["target"]


@pytest.mark.parametrize(
    "command",
    [
        "get secrets -n shop",
        "exec -n shop web -- sh",
        "delete namespace shop",
        "delete deployment web -n shop",
        "delete job --all -n shop",
        "delete job a b -n shop",
        "scale deploy/web --replicas=1",
        "scale deploy/web --replicas=1 -n kube-system",
        "scale deploy/web --replicas=1 -n shop -n kube-system",
        "scale deploy/web --replicas=1 --namespace=kube-system",
        "rollout restart deploy/web -n shop --kubeconfig=/tmp/x",
        "rollout restart deploy/web -n shop --context other",
        "rollout restart deploy/web -n shop --as=admin",
        "rollout restart deploy/web -n shop; rm -rf /",
        "rollout restart deploy/web -n shop && id",
        "apply -f https://example.com/x.yaml -n shop",
        "apply -f /etc/passwd -n shop",
        "drain worker-1 --force",
        "set env deploy/web --from=secret/x -n shop",
        "bash -c id",
        "",
    ],
)
def test_refused(command):
    with pytest.raises(CommandRefused):
        parse_command(command, None, PROTECTED)


def test_manifest_rules():
    apply = "apply -f - -n shop"
    assert parse_command(apply, DEPLOYMENT, PROTECTED)["target"] == "Deployment/web"
    for bad in [
        "apiVersion: v1\nkind: Secret\nmetadata: {name: s}",
        DEPLOYMENT.replace("apps/v1", "example.com/v1"),
        "kind: ClusterRoleBinding\nmetadata: {name: r}",
        "kind: List\nitems: []",
        DEPLOYMENT.replace("{name: web}", "{name: web, namespace: kube-system}", 1),
        DEPLOYMENT.replace("{containers:", "{hostNetwork: true, containers:"),
        DEPLOYMENT + "---\nkind: Namespace\nmetadata: {name: x}",
        "not: [valid",
    ]:
        with pytest.raises(CommandRefused):
            parse_command(apply, bad, PROTECTED)

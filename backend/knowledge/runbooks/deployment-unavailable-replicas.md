---
title: Deployment Unavailable Replicas
doc_type: runbook
category: workloads
tags: [deployment, rollout, unavailable-replicas, readiness, progressdeadlineexceeded]
resources: [Deployment, ReplicaSet, Pod]
last_verified: 2026-12-07
---

# Deployment Unavailable Replicas

## Symptoms

A Deployment with unavailable replicas has fewer ready, available pods than its desired replica count. In `kubectl get deployments`, READY shows something like `1/3`, and AVAILABLE is lower than the desired number. During a rollout, UP-TO-DATE may stay below the desired count for a long time, and the rollout never finishes. After the progress deadline, ten minutes by default, the Deployment's `Progressing` condition turns `False` with the reason `ProgressDeadlineExceeded`. The `Available` condition may be `False` with `MinimumReplicasUnavailable`. Old and new ReplicaSets both have pods, because Kubernetes keeps old pods while new ones fail to become ready. Users may see reduced capacity, mixed old and new behavior, or a full outage if no replica is available.

## How to confirm

Unavailable replicas are confirmed by finding which pods are not ready and why. Use these read-only commands:

```bash
kubectl get deployment <deployment> -n <namespace>
kubectl describe deployment <deployment> -n <namespace>
kubectl get rs -n <namespace> -l <label-key>=<label-value>
kubectl get pods -n <namespace> -l <label-key>=<label-value>
kubectl describe pod <pod> -n <namespace>
kubectl get events -n <namespace> --sort-by=.lastTimestamp
```

In `describe deployment`, read the `Conditions` and the `NewReplicaSet` and `OldReplicaSets` lines to see whether a rollout is in progress. Then look at the pods of the new ReplicaSet. If they are `Running` but `READY 0/1`, the readiness probe is failing; `describe pod` shows `Readiness probe failed`. If they are `Pending`, `CrashLoopBackOff` or `ImagePullBackOff`, follow that runbook. If the ReplicaSet has fewer pods than desired, check events for `FailedCreate`, which often means a ResourceQuota or admission policy blocked the pods.

## Common causes

Deployments lose available replicas for a few common reasons, listed with the evidence for each, most likely first:

- **New version fails readiness checks.** New pods are Running but not Ready, with `Readiness probe failed` events.
- **New pods crash or cannot pull the image.** `CrashLoopBackOff`, `ErrImagePull` or `ImagePullBackOff` on the new ReplicaSet's pods.
- **Pods cannot be scheduled.** New pods stay `Pending` with `FailedScheduling` events.
- **Quota or policy blocks pod creation.** `FailedCreate` events such as `exceeded quota` or an admission webhook denial.
- **Nodes lost.** Replicas disappeared after nodes went NotReady and replacements cannot be placed.
- **Dependency outage.** All pods, old and new, fail readiness because a database or downstream service is down.

## Resolution

Unavailable replicas are resolved by fixing what keeps the new pods from becoming ready. These are cluster or code changes and require operator action by someone with the right permissions.

- **Bad new version:** roll back to the previous working revision, then fix the image or configuration before rolling out again.
- **Readiness probe:** correct the probe's path, port or timing, or fix the endpoint in the app (see the probe failures runbook).
- **Crash or image pull:** follow the CrashLoopBackOff or ImagePullBackOff runbooks.
- **Scheduling:** add capacity or fix scheduling rules (see the pod pending runbook).
- **Quota or policy:** raise the ResourceQuota or adjust the pod spec to meet the policy.
- **Dependency:** restore the dependency; the pods become ready by themselves.

After the fix, check that READY equals the desired count and the `Progressing` condition shows `NewReplicaSetAvailable`.

## Prevention

Unavailable replicas during rollouts can be prevented with safe rollout settings. Keep `maxUnavailable` at 0 or low for critical services, so old pods are only removed when new ones are ready. Give every serving container an accurate readiness probe that checks the app can really handle traffic. Set `minReadySeconds`, so a pod must stay ready for a while before it counts as available. Set a sensible `progressDeadlineSeconds` and alert on `ProgressDeadlineExceeded`. Test new images in a staging environment with the same probes and configuration. Run at least two replicas with pod anti-affinity, and protect them with a PodDisruptionBudget. Keep enough spare capacity and quota for the extra pods a rolling update creates.

## How InfraMind helps

InfraMind AI finds Deployments with unavailable replicas using its read-only tools. `deployments_tool` returns desired, ready, available, updated and unavailable replica counts for each Deployment, marks it `Degraded` when fewer replicas are available than desired, and includes the `Progressing` and `Available` conditions with their reason and message, such as `ProgressDeadlineExceeded`. It also lists container images, which helps spot a new tag that broke the rollout. `pods_tool` shows the state of each pod, including not-ready containers and waiting reasons. `events_tool` with `event_type` set to `Warning` shows `Unhealthy`, `FailedScheduling` and `FailedCreate` events. `cluster_health_tool` shows whether node loss is the cause. Rollbacks and other changes must be made by an operator.

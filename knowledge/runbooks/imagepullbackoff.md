---
title: ImagePullBackOff and ErrImagePull
doc_type: runbook
category: workloads
tags: [imagepullbackoff, errimagepull, images, registry, pods]
resources: [Pod, Deployment, Secret, ServiceAccount]
last_verified: 2026-12-07
---

# ImagePullBackOff and ErrImagePull

## Symptoms

ImagePullBackOff and ErrImagePull are pod states that mean the kubelet could not download a container image, so the container never starts. `ErrImagePull` appears right after a failed pull. After repeated failures Kubernetes waits longer between attempts and shows `ImagePullBackOff`. In `kubectl get pods` the pod has READY `0/1`, a STATUS of one of these two values, and usually zero restarts, because the container never ran. Events show `Failed to pull image`, `Error: ErrImagePull` and `Back-off pulling image`. A related state, `InvalidImageName`, means the image reference itself is badly formed. During a rollout, new pods stay stuck while old pods keep running, so the Deployment shows unavailable or not-updated replicas and the rollout does not finish.

## How to confirm

ImagePullBackOff is confirmed by reading the exact pull error in the pod's events. Use these read-only commands:

```bash
kubectl get pods -n <namespace>
kubectl describe pod <pod> -n <namespace>
kubectl get events -n <namespace> --field-selector involvedObject.name=<pod>
kubectl get pod <pod> -n <namespace> -o jsonpath='{.spec.containers[*].image}'
kubectl get pod <pod> -n <namespace> -o jsonpath='{.spec.imagePullSecrets}'
```

In the `Events` section of `describe`, the message after `Failed to pull image` explains the failure. `not found` or `manifest unknown` means the image name or tag does not exist. `unauthorized`, `denied` or `authentication required` means the registry needs credentials that were missing or wrong. `toomanyrequests` means a registry rate limit. `i/o timeout`, `no such host` or `connection refused` point to network or DNS problems between the node and the registry. `no match for platform in manifest` means the image was not built for the node's CPU architecture. Compare the image reference with what the registry actually has.

## Common causes

ImagePullBackOff has a few common causes, listed with the evidence for each, most likely first:

- **Typo in the image name or tag, or the tag was never pushed.** Events show `not found` or `manifest unknown`.
- **Private registry without valid credentials.** Events show `unauthorized` or `denied`, and the pod or its ServiceAccount has no `imagePullSecrets`, or the referenced Secret is in another namespace or has expired credentials.
- **Registry rate limiting.** Events show `toomanyrequests`, often on public registries when many nodes pull at once.
- **Network or DNS problem from the node.** Events show `i/o timeout`, `no such host` or TLS errors, often on only some nodes.
- **Wrong architecture.** Events show `no match for platform in manifest`.
- **Registry outage.** Many pods using the same registry fail at the same time.

## Resolution

ImagePullBackOff is resolved by making the image reference pullable from the node. These are cluster, registry or network changes and require operator action by someone with the right permissions.

- **Wrong name or tag:** correct the image in the Deployment, or push the missing tag to the registry.
- **Credentials:** create a pull Secret of type `kubernetes.io/dockerconfigjson` in the pod's namespace and add it to `imagePullSecrets` on the pod spec or its ServiceAccount, or renew expired credentials.
- **Rate limit:** authenticate to the registry, use a mirror or pull-through cache, or use a private copy of the image.
- **Network or DNS:** fix node egress, proxy, firewall or DNS settings so the nodes can reach the registry, and trust the registry's certificate if it uses a private CA.
- **Architecture:** build and push a multi-architecture image, or schedule the pod on matching nodes.

Kubernetes retries the pull automatically, so pods recover after the cause is fixed. Check that STATUS moves to `Running`.

## Prevention

ImagePullBackOff can be prevented with consistent image handling. Use immutable, versioned tags or image digests instead of `latest`, and have the CI pipeline check that an image exists before the deployment manifest references it. Keep registry credentials in a managed Secret that is renewed before it expires, and attach it to the namespace's default ServiceAccount so every pod gets it. For public images, use a mirror or pull-through cache to avoid rate limits and outages. Build images for every CPU architecture present in the cluster. Set `imagePullPolicy: IfNotPresent` for versioned tags, so nodes that already have the image do not pull it again. Monitor Warning events for `Failed` image pulls, so a bad reference is caught before it blocks a rollout.

## How InfraMind helps

InfraMind AI finds image pull failures with its read-only tools. `pods_tool` shows containers waiting with the reason `ImagePullBackOff`, `ErrImagePull` or `InvalidImageName`, together with their namespace and node. `events_tool` with `event_type` set to `Warning` returns `Failed` and `BackOff` events whose messages contain the registry's error text, such as `not found` or `unauthorized`, which points to the cause. `deployments_tool` lists the container images each Deployment uses and shows unavailable or not-updated replicas, so a bad tag introduced by a rollout is easy to spot. If only pods on certain nodes fail, `nodes_tool` helps compare those nodes' operating system and architecture. InfraMind cannot change images or Secrets, so fixes must be applied by an operator.

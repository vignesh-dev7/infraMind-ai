---
title: RBAC Forbidden Errors
doc_type: runbook
category: security
tags: [rbac, forbidden, 403, serviceaccount, permissions, authorization]
resources: [ServiceAccount, Role, ClusterRole, RoleBinding, ClusterRoleBinding]
last_verified: 2026-12-07
---

# RBAC Forbidden Errors

## Symptoms

RBAC forbidden errors are HTTP 403 responses from the Kubernetes API server when a user or ServiceAccount asks for something it is not allowed to do. The message has a fixed shape: `pods is forbidden: User "system:serviceaccount:<namespace>:<serviceaccount>" cannot list resource "pods" in API group "" in the namespace "<namespace>"`. For cluster-scoped resources it ends with `at the cluster scope`. In `kubectl` the error appears directly. Inside an application, it shows up in logs, and the app may return 500 errors, show empty lists or stop working. Operators, controllers and monitoring tools often fail this way after being installed in a new namespace. A 403 is different from a 401 `Unauthorized` error, which means the credentials themselves were rejected or expired.

## How to confirm

RBAC forbidden errors are confirmed by checking what the identity is allowed to do and which bindings give it permissions. Use these read-only commands:

```bash
kubectl auth can-i list pods -n <namespace>
kubectl auth can-i list nodes
kubectl auth can-i --list -n <namespace>
kubectl auth can-i list pods -n <namespace> --as=system:serviceaccount:<namespace>:<serviceaccount>
kubectl get rolebindings -n <namespace> -o wide
kubectl get clusterrolebindings -o wide
kubectl describe role <role> -n <namespace>
kubectl describe clusterrole <clusterrole>
```

Read the user, verb, resource, API group and namespace from the error message, then repeat that check with `kubectl auth can-i`. A `no` answer confirms RBAC denies it. The `--as` option checks a ServiceAccount, but only works if your own identity is allowed to impersonate. In the binding lists, look for the ServiceAccount under SUBJECTS, then read the Role or ClusterRole to see whether it includes that verb, resource and API group. Note that a RoleBinding only grants access inside its own namespace, even when it references a ClusterRole.

## Common causes

RBAC forbidden errors have a few common causes, listed with the evidence for each, most likely first:

- **No binding for the ServiceAccount.** The ServiceAccount does not appear as a subject in any binding.
- **Binding in the wrong namespace.** A RoleBinding exists, but in a different namespace from the one being accessed.
- **Role missing a verb, resource or API group.** The role allows `get` but not `list` or `watch`, or lists `deployments` without the `apps` API group.
- **Cluster-scoped resource with only a namespaced Role.** Nodes, namespaces and PersistentVolumes need a ClusterRole and a ClusterRoleBinding.
- **Wrong ServiceAccount in use.** The pod runs as `default` instead of the intended ServiceAccount.
- **Subresource not granted.** `pods/log` or the `metrics.k8s.io` group was not included.

## Resolution

RBAC forbidden errors are resolved by granting the smallest permission that the identity actually needs. These are security changes and require operator action by someone allowed to manage RBAC.

- **No binding:** create a RoleBinding, or a ClusterRoleBinding for cluster-wide access, that links the ServiceAccount to a suitable role.
- **Wrong namespace:** add a binding in the namespace being accessed.
- **Missing rule:** add the exact verb, resource and API group to the role, such as `list` and `watch` on `deployments` in `apps`.
- **Cluster-scoped resources:** use a ClusterRole with a ClusterRoleBinding for nodes and namespaces.
- **Wrong ServiceAccount:** set `serviceAccountName` in the pod spec.
- **Subresources:** add `pods/log` or the `metrics.k8s.io` resources.

For a read-only tool such as InfraMind, the built-in `view` ClusterRole plus read access to nodes and `metrics.k8s.io` is usually enough. Never grant `cluster-admin` just to make an error go away.

## Prevention

RBAC errors can be prevented by defining permissions together with the workload that needs them. Ship each application's ServiceAccount, Role and RoleBinding in the same chart or manifest as its Deployment. Follow least privilege: list exact verbs and resources instead of wildcards, and use namespaced Roles unless cluster-wide access is really needed. Test permissions after installation with `kubectl auth can-i` and the `--as` option. Give each application its own ServiceAccount instead of sharing `default`. Review ClusterRoleBindings regularly, and remove unused ones. Keep a short document of which roles each team and tool needs, so new namespaces get the right bindings from the start.

## How InfraMind helps

InfraMind AI runs with its own Kubernetes identity, so RBAC limits apply to its tools as well. If that identity cannot list pods, nodes, events or metrics in a namespace, the related tool fails, and InfraMind should report an `authorization_denied` error instead of claiming there are no resources. `cluster_health_tool` and `nodes_tool` need cluster-wide read access to nodes. `pods_tool`, `deployments_tool` and `events_tool` need list access in each namespace being checked. The metrics tools need read access to `metrics.k8s.io`. InfraMind cannot change roles or bindings. It can only report what it was denied, and an operator must decide whether to grant the access.

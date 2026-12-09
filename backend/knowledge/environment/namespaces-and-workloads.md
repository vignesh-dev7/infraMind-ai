---
title: Namespaces and Workloads
doc_type: environment
category: workloads
tags: [namespaces, workloads, deployments, daemonsets, statefulsets, classification]
resources: [Namespace, Deployment, DaemonSet, StatefulSet, Pod]
last_verified: 2026-12-07
---

# Namespaces and Workloads

## Namespace summary and classification label

This cluster has 15 namespaces, and none of them carries the InfraMind classification label `inframind.ai/workload-type`. InfraMind uses that label to decide whether a namespace is a `system` or `application` workload when it gives resource advice. Without it, InfraMind treats only `kube-system`, `kube-public` and `kube-node-lease` as system namespaces, by name, and marks every other namespace as `unknown`, which means its recommendations ask for manual review. The namespaces are `default`, `kube-system`, `kube-public`, `kube-node-lease`, `istio-system`, `zid`, `northbound`, `southbound`, `cpe-controller`, `queue-worker`, `datastore`, `database`, `monitoring`, `network-optimizer` and `topology`. Istio sidecar injection is enabled on `istio-system`, `northbound`, `southbound`, `cpe-controller`, `queue-worker`, `network-optimizer` and `topology`, and disabled on `database`, `datastore` and `monitoring`. Adding the classification label is a namespace change that requires an operator with the right permissions. TODO: confirm with team which namespaces should be labeled `system` and which `application`.

## System and platform namespaces

The system and platform namespaces in this cluster hold Kubernetes, K3s and Istio components. `kube-system` is a system namespace with Deployments `coredns`, `local-path-provisioner` and `metrics-server`, and DaemonSets `svclb-istio-ingressgateway-71bd7c36` (the K3s load balancer for the Istio gateway) and `kernel-tuner`. `kube-public` and `kube-node-lease` are standard system namespaces with no workloads. `default` has no workloads; it only holds the built-in `kubernetes` Service. `istio-system` runs the Istio service mesh: the `istiod` Deployment (control plane), the `kiali` Deployment (mesh dashboard), and the `istio-ingressgateway` and `istio-egressgateway` DaemonSets. InfraMind would classify `kube-system`, `kube-public` and `kube-node-lease` as system automatically. `istio-system` behaves like a system namespace but would be `unknown` until it is labeled.

## Identity and data namespaces

The identity and data namespaces run databases, caches and the login service used by the applications. `zid` appears to provide identity: it runs the `zid` StatefulSet (Keycloak, image `amzhub/zid2:0.0.14`), the `zid-operator` Deployment (Keycloak Operator), the `postgres-operator` Deployment, and the `postgres-cluster` StatefulSet (PostgreSQL 14 through Zalando Spilo). `datastore` runs Redis: the `redis-operator` Deployment, the `rfr-redis` StatefulSet (Redis server) and the `rfs-redis` Deployment (Redis sentinel), all managed by the `redis` RedisFailover resource. These namespaces hold shared data services for the platform, so they behave like application infrastructure rather than Kubernetes system components. Both would be `unknown` to InfraMind until labeled. TODO: confirm with team whether `zid` and `datastore` should be labeled `system` or `application`, because resource changes to them affect every service that depends on them.

## Application namespaces: northbound

The `northbound` namespace is the largest application namespace and appears to host the zMan management APIs and backend services. Its Deployments are `certificate-service-0.4.5`, `db-backup-and-restore-manager-zman-1.6.3`, `web-ssh-1.8.0`, `management-service-zman-1.3`, `firmware-manager-zman-1.5` and `ec-event-receiver-zman-1.3`. Its DaemonSets are `edge-controller-provisioner-0.5.36`, `ztc-data-server-2.3.15-i`, `ztc-manager-2.3.9-i`, `vnc-client-zmanvnc-1.8.4-i`, `amz-taskengine-2.3.11-i`, `provisioning-server-2.3.11-i`, `debug-dump-zman-1.3.4` and `tenant-service-zman-2.3.4`. That makes 14 workloads, each with one pod, and each pod has two containers: the application and the Istio sidecar. Most services expose port 8080 through a ClusterIP Service, and `web-ssh` uses port 8888. Workload names include the version, so the name changes with each release. Running services as DaemonSets means exactly one copy per node, which is one copy in this single-node cluster.

## Application namespaces: workers and controllers

The worker and controller namespaces run background processing and device-facing services. `queue-worker` appears to hold the queue processors, all DaemonSets: `client-register-processor-2.3.15-i`, `client-update-processor-2.3.7-i`, `task-event-processor-2.3.8-i`, `ztc-event-processor-2.3.3-i`, `ztc-profile-processor-2.3.7-i`, `ztc-certificate-processor-2.3.6-i`, `ztc-fw-update-processor-2.3.8-i` and `ztc-settings-processor-2.3.11-i`. `southbound` runs the `edge-controller-manager-zman-1.6.5` DaemonSet, which appears to face managed devices. `cpe-controller` runs the `edge-controller-proxy-0.1.1` DaemonSet. All of these pods have Istio sidecars. They are application namespaces by purpose, but InfraMind would classify them as `unknown` until they carry the label `inframind.ai/workload-type=application`. TODO: confirm with team the exact role of `southbound` and `cpe-controller`.

## Empty namespaces

Four namespaces in this cluster had no pods, Deployments, StatefulSets or DaemonSets at writing time: `database`, `monitoring`, `network-optimizer` and `topology`. They are labeled and configured, for example `monitoring` has the label `role=monitoring` and Istio injection disabled, so they appear to be prepared for components that are not installed in this environment. Empty namespaces are not a problem in themselves. They do mean that a question such as "what runs in monitoring?" should be answered with live data from `pods_tool` or `deployments_tool`, not from this document, because workloads may have been installed since it was written. TODO: confirm with team which components are expected in `database`, `monitoring`, `network-optimizer` and `topology`, and whether their absence here is intended.

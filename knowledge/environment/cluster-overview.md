---
title: Cluster Overview
doc_type: environment
category: platform
tags: [cluster, k3s, nodes, version, metrics-server, istio, addons]
resources: [Node, Namespace, APIService, StorageClass, CustomResourceDefinition]
last_verified: 2026-12-07
---

# Cluster Overview

## Distribution and Kubernetes version

This cluster runs K3s, the lightweight Kubernetes distribution from Rancher, on a single machine. The Kubernetes server version is `v1.25.6+k3s1`, and the `kubectl` client on the node is the same version. The node's provider ID starts with `k3s://`, and its `node.kubernetes.io/instance-type` label is `k3s`, which confirms the distribution. The active kubeconfig context on the node is named `default`. At the time of writing, on 2026-12-07, the cluster had been running for about 46 hours, so it was created or rebuilt recently. Kubernetes 1.25 is an older release, so some newer `kubectl` flags and API versions are not available here, and a much newer `kubectl` client may print version-skew warnings. TODO: confirm with team whether this is a development, test or production environment, and whether a Kubernetes upgrade is planned.

## Nodes, roles and operating system

This cluster has exactly one node, named `zetta-desktop`, and it holds every role. Its roles are `control-plane` and `master`, and it also runs all application workloads, because it has no taints. The node was `Ready` at writing time. It runs Ubuntu 22.04.5 LTS with Linux kernel `6.8.0-149-generic` on the `amd64` architecture, and the container runtime is `containerd 1.6.15-k3s1`. When the snapshot was taken, the node used about 660 millicores of CPU (8 percent) and about 10011 MiB of memory (41 percent). Because there is only one node, there is no failover: if this node goes NotReady, every workload in the cluster is affected, and pods cannot be moved anywhere else. PodDisruptionBudgets exist for Istio, PostgreSQL and Redis, but with one node they only protect against voluntary disruptions, not node failure.

## Metrics Server and observability

Metrics Server is installed and working in this cluster. It runs as the `metrics-server` Deployment in `kube-system` with image `rancher/mirrored-metrics-server:v0.6.2`, one of one replicas ready. The `v1beta1.metrics.k8s.io` APIService reports `AVAILABLE True`, and both `kubectl top nodes` and `kubectl top pods -A` returned data at writing time. This means InfraMind's metrics tools, such as `node_metrics_tool`, `pod_metrics_tool` and `namespace_metrics_tool`, can read current CPU and memory usage here. Metrics Server only holds current values. There is a `monitoring` namespace, but it had no pods or workloads at writing time, so no Prometheus or other history backend was observed. Kiali, the Istio service mesh dashboard, runs in `istio-system`. TODO: confirm with team whether a metrics history or log backend is planned for the `monitoring` namespace.

## Installed add-ons and operators

This cluster runs several add-ons and operators, visible from its namespaces and custom resource definitions. K3s's built-in components are present: CoreDNS, the `local-path-provisioner`, the Klipper service load balancer (`svclb-*` DaemonSet) and the K3s `addons` and Helm chart CRDs. Istio 1.17.0 provides the service mesh, with `istiod`, ingress and egress gateways, and sidecar injection enabled in most application namespaces. The Zalando Postgres Operator (`v1.10.1`) manages a PostgreSQL 14 cluster named `postgres-cluster` in the `zid` namespace. The Spotahome Redis Operator (`v1.3.0-rc1`) manages a Redis failover named `redis` in `datastore`, with one Redis server and one sentinel. The Keycloak Operator (`22.0.5`) manages a Keycloak instance named `zid`. A `kernel-tuner` DaemonSet also runs in `kube-system`. No IngressClass is defined, so external traffic enters through the Istio ingress gateway.

## Storage and networking

This cluster stores persistent data on the node's local disk. The only StorageClass is `local-path`, which is the default, uses the K3s local-path provisioner, deletes volumes when their claims are deleted, binds volumes with `WaitForFirstConsumer`, and does not allow volume expansion. Three PersistentVolumeClaims of 1 GiB each were bound at writing time: the PostgreSQL data volume in `zid`, and `certificateserviceinfo-claim` and `novncinfo-claim` in `northbound`. Because volumes live on the single node, data is lost if that node's disk is lost. For networking, the `istio-ingressgateway` Service is of type `LoadBalancer`, served by K3s's Klipper load balancer, and exposes ports 80, 7443, 15021, 31400 and 15443. All other Services are `ClusterIP`. TODO: confirm with team how data in the `local-path` volumes is backed up; a `db-backup-and-restore-manager` workload exists in `northbound`.

## What this cluster appears to run

This cluster appears to host the zMan device management platform and its supporting services. Most application workloads use images from the `amzhub` repository and have names that match zMan components, such as `ztc-manager`, `ztc-data-server`, `amz-taskengine`, `provisioning-server`, `client-register-processor` and `tenant-service`. The `zid` namespace runs Keycloak (image `amzhub/zid2`) and its PostgreSQL database, which together appear to provide identity and login. Redis in `datastore` appears to back the processing queues. In total, 40 pods were running across 8 namespaces at writing time, and none was in a failed or pending state. The namespaces-and-workloads document lists each namespace and its workloads, and the known-issues document lists the Warning events seen when this snapshot was taken.

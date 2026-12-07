#!/usr/bin/env bash
# Read-only cluster snapshot for the InfraMind knowledge base (environment docs).
# Runs ONLY: kubectl get / version / api-resources / config current-context / auth can-i / top.
# It never reads Secrets, pod env values, logs or kubeconfig contents, and masks IP addresses
# and dotted hostnames in the output.
#
# Usage:  bash collect-cluster-info.sh [output-file]
# Then send back the output file (default: inframind-cluster-snapshot.txt).

set -u
OUT="${1:-inframind-cluster-snapshot.txt}"

mask() {
  sed -E \
    -e 's/([0-9]{1,3}\.){3}[0-9]{1,3}(\/[0-9]{1,2})?/<ip>/g' \
    -e 's/\b([0-9a-fA-F]{1,4}:){2,7}[0-9a-fA-F]{0,4}\b/<ip>/g' \
    -e 's/\b[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)*\.(com|net|org|io|local|internal|lan|corp|cloud|dev|in|co)\b/<host>/g'
}

run() {
  echo
  echo "===== \$ $* ====="
  "$@" 2>&1 | mask
}

{
  echo "InfraMind cluster snapshot"
  echo "collected_at: $(date -u +%Y-%m-%dT%H:%M:%SZ)"

  # --- cluster-overview.md ---
  run kubectl version
  run kubectl config current-context
  run kubectl get nodes -o custom-columns='NAME:.metadata.name,STATUS:.status.conditions[?(@.type=="Ready")].status,VERSION:.status.nodeInfo.kubeletVersion,OS:.status.nodeInfo.osImage,ARCH:.status.nodeInfo.architecture,KERNEL:.status.nodeInfo.kernelVersion,RUNTIME:.status.nodeInfo.containerRuntimeVersion'
  run kubectl get nodes -L node-role.kubernetes.io/control-plane,node-role.kubernetes.io/master,kubernetes.io/os,kubernetes.io/arch,node.kubernetes.io/instance-type
  run kubectl get nodes -o custom-columns='NAME:.metadata.name,PROVIDER:.spec.providerID,TAINTS:.spec.taints[*].key'
  run kubectl get apiservices v1beta1.metrics.k8s.io
  run kubectl get deployments -A -l k8s-app=metrics-server
  run kubectl top nodes
  run kubectl api-resources --verbs=list -o name
  run kubectl get storageclass
  run kubectl get ingressclass

  # --- namespaces-and-workloads.md ---
  run kubectl get namespaces --show-labels
  run kubectl get namespaces -L inframind.ai/workload-type
  run kubectl get deployments -A -o wide
  run kubectl get statefulsets -A -o wide
  run kubectl get daemonsets -A -o wide
  run kubectl get services -A
  run kubectl get pvc -A

  # --- known-issues.md ---
  run kubectl get events -A --field-selector type=Warning --sort-by=.lastTimestamp
  run kubectl get pods -A --field-selector=status.phase!=Running,status.phase!=Succeeded -o wide
  run kubectl get pods -A -o custom-columns='NAMESPACE:.metadata.namespace,NAME:.metadata.name,PHASE:.status.phase,READY:.status.containerStatuses[*].ready,RESTARTS:.status.containerStatuses[*].restartCount,REASON:.status.containerStatuses[*].state.waiting.reason'
  run kubectl top pods -A

  # --- what InfraMind's ServiceAccount/user can read ---
  run kubectl auth can-i --list
} > "$OUT"

echo "Saved to $OUT ($(wc -l < "$OUT") lines). Review it, then share it."

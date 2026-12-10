#!/usr/bin/env bash
# Run on a machine with ADMIN kubectl access to the cluster, AFTER applying
# inframind-readonly-rbac.yaml. Writes a kubeconfig that uses only the
# read-only inframind-reader ServiceAccount, with a token that expires.
#
# Usage: bash make-readonly-kubeconfig.sh [duration] [output-file]
#   duration    token lifetime, default 24h
#   output-file default inframind-readonly.kubeconfig
set -euo pipefail

DURATION="${1:-24h}"
OUT="${2:-inframind-readonly.kubeconfig}"
NS=inframind-readonly
SA=inframind-reader

CLUSTER=$(kubectl config view --minify -o jsonpath='{.contexts[0].context.cluster}')
SERVER=$(kubectl config view --minify -o jsonpath='{.clusters[0].cluster.server}')
CA=$(kubectl config view --minify --raw -o jsonpath='{.clusters[0].cluster.certificate-authority-data}')
if [ -z "$CA" ]; then
  CA_FILE=$(kubectl config view --minify -o jsonpath='{.clusters[0].cluster.certificate-authority}')
  CA=$(base64 -w0 < "$CA_FILE")
fi
TOKEN=$(kubectl create token "$SA" -n "$NS" --duration="$DURATION")

cat > "$OUT" <<EOF
apiVersion: v1
kind: Config
clusters:
- name: ${CLUSTER}
  cluster:
    server: ${SERVER}
    certificate-authority-data: ${CA}
users:
- name: ${SA}-${CLUSTER}
  user:
    token: ${TOKEN}
contexts:
- name: ${CLUSTER}
  context:
    cluster: ${CLUSTER}
    user: ${SA}-${CLUSTER}
current-context: ${CLUSTER}
EOF
chmod 600 "$OUT"

echo "Wrote $OUT (token valid for $DURATION)."
echo "Check it is read-only:"
KUBECONFIG="$OUT" kubectl auth can-i list pods -A
KUBECONFIG="$OUT" kubectl auth can-i delete pods -A || true

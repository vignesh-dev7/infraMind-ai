#!/usr/bin/env bash
# Copy the server files into the separate deploy repository. Edit them here,
# in InfraMind, then run this again and commit in the deploy repository.
#
# Usage: bash deploy/aws/export-repo.sh <folder>
set -euo pipefail

DEST="$(realpath -m "${1:?usage: export-repo.sh <folder>}")"
cd "$(dirname "$0")/../.."

mkdir -p "$DEST"
cp deploy/aws/compose.yaml deploy/aws/server-setup.sh deploy/aws/server.env.example \
  backend/knowledge-tools/inframind-readonly-rbac.yaml \
  backend/knowledge-tools/make-readonly-kubeconfig.sh "$DEST/"
cp deploy/aws/deploy-repo-README.md "$DEST/README.md"
sed -i 's#^\# Guide: docs/AWS_DEPLOYMENT.md#\# Guide: README.md#' "$DEST/compose.yaml"
printf '%s\n' server.env release.env .env kubeconfig >"$DEST/.gitignore"
echo "Exported to $DEST"

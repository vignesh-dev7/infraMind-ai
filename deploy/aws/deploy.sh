#!/usr/bin/env bash
# Run on your machine: copy the setup files to the server and run them there.
#
# Usage: bash deploy/aws/deploy.sh USER@SERVER
# Needs push-images.sh to have run, and deploy/aws/server.env filled in.
set -euo pipefail

SERVER="${1:?usage: deploy.sh USER@SERVER}"
cd "$(dirname "$0")/../.."

for file in deploy/aws/server.env deploy/aws/release.env; do
  [ -f "$file" ] || { echo "Missing $file (see docs/AWS_DEPLOYMENT.md)" >&2; exit 1; }
done

ssh "$SERVER" 'mkdir -p -m 700 inframind'
scp -p deploy/aws/compose.yaml deploy/aws/server-setup.sh \
  deploy/aws/server.env deploy/aws/release.env \
  backend/knowledge-tools/inframind-readonly-rbac.yaml \
  backend/knowledge-tools/make-readonly-kubeconfig.sh \
  "$SERVER:inframind/"
# -t lets sudo ask for its password.
ssh -t "$SERVER" 'chmod 600 inframind/server.env && cd inframind && sudo bash server-setup.sh'

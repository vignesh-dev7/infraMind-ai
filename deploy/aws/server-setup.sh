#!/usr/bin/env bash
# Run on the server (by hand from the deploy repo, or by deploy.sh): install what is missing, create the
# read-only cluster access, pull the images from ECR and start InfraMind.
# Safe to run again: it updates the images and renews the cluster token.
set -euo pipefail
cd "$(dirname "$0")"

[ "$(id -u)" -eq 0 ] || { echo "Run with sudo: sudo bash server-setup.sh" >&2; exit 1; }

[ -f server.env ] || { echo "Missing server.env: cp server.env.example server.env and fill it in" >&2; exit 1; }
set -a
. ./server.env
# Written by push-images.sh and sent by deploy.sh; absent in a plain clone.
[ ! -f release.env ] || . ./release.env
set +a
TAG="${TAG:-latest}"
: "${AWS_REGION:?set AWS_REGION in server.env}"
: "${GEMINI_API_KEY:?set GEMINI_API_KEY in server.env}"
# Empty keys would hide an EC2 instance role.
[ -n "${AWS_ACCESS_KEY_ID:-}" ] || unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY

echo "== Tools"
# An existing Docker is never replaced or upgraded: that could stop the
# containers already running on this server.
if ! command -v docker >/dev/null 2>&1; then
  apt-get update
  apt-get install -y docker.io docker-compose-v2
fi
version=$(docker version --format '{{.Server.Version}}' 2>/dev/null) || {
  echo "Docker is installed but not running: sudo systemctl start docker" >&2
  exit 1
}
min=20.10.10 # older versions cannot run current Debian-based images reliably
if [ "$(printf '%s\n' "$min" "$version" | sort -V | head -n1)" != "$min" ]; then
  echo "Docker $version is too old (InfraMind needs $min or later). Nothing was changed." >&2
  exit 1
fi
if ! docker compose version >/dev/null 2>&1; then
  # Add only the Compose plugin, from wherever this Docker came from.
  apt-get update
  if apt-cache policy docker-compose-plugin | grep -q 'Candidate: [0-9]'; then
    plugin=docker-compose-plugin
  elif dpkg -s docker.io >/dev/null 2>&1; then
    plugin=docker-compose-v2
  else
    echo "Docker has no Compose v2 plugin and apt offers none. Install it, then run again." >&2
    exit 1
  fi
  apt-get install -y --no-install-recommends --no-upgrade "$plugin"
fi
if ! command -v aws >/dev/null 2>&1; then
  apt-get update
  apt-get install -y curl unzip
  tmp=$(mktemp -d)
  curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-$(uname -m).zip" -o "$tmp/awscli.zip"
  unzip -q "$tmp/awscli.zip" -d "$tmp"
  "$tmp/aws/install"
  rm -rf "$tmp"
fi

if [ -z "${REGISTRY:-}" ]; then
  account=$(aws sts get-caller-identity --query Account --output text)
  REGISTRY="${account}.dkr.ecr.${AWS_REGION}.amazonaws.com"
fi

echo "== Cluster access (read-only)"
K3S_CONFIG="${K3S_CONFIG:-/etc/rancher/k3s/k3s.yaml}"
if [ -f "$K3S_CONFIG" ]; then
  export KUBECONFIG="$K3S_CONFIG"
elif [ -z "${KUBECONFIG:-}" ] && [ -n "${SUDO_USER:-}" ]; then
  export KUBECONFIG="$(getent passwd "$SUDO_USER" | cut -d: -f6)/.kube/config"
fi
kubectl apply -f inframind-readonly-rbac.yaml
bash make-readonly-kubeconfig.sh 720h kubeconfig
# A container cannot reach the host through 127.0.0.1.
ip="${SERVER_IP:-$(hostname -I | awk '{print $1}')}"
sed -i -E "s#(server: https://)(127\.0\.0\.1|localhost):#\1${ip}:#" kubeconfig
chown 1000 kubeconfig # the user inside the backend container

echo "== Settings"
# Only what the app needs: the AWS keys never enter a container.
(
  umask 077
  cat >.env <<SETTINGS
REGISTRY=${REGISTRY}
TAG=${TAG}
GEMINI_API_KEY=${GEMINI_API_KEY}
LLM_PROVIDER=${LLM_PROVIDER:-gemini}
LLM_MODEL=${LLM_MODEL:-gemini-3.5-flash-lite}
ACTIONS_ENABLED=false
KUBECTL_ENABLED=false
KNOWLEDGE_UPLOAD_ENABLED=false
SETTINGS
)

echo "== Start"
aws ecr get-login-password --region "$AWS_REGION" |
  docker login --username AWS --password-stdin "$REGISTRY"
docker compose pull
docker compose up -d
# The backend reads the kubeconfig once, so restart it with the new token.
docker compose up -d --force-recreate backend
docker compose up -d
docker compose ps -a
echo
echo "Done. From your machine: ssh -L 3000:localhost:3000 <user>@<server>"
echo "then open http://localhost:3000"

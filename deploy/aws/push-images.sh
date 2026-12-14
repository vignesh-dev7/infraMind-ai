#!/usr/bin/env bash
# Build the InfraMind images and push them to AWS ECR.
# Needs Docker and the AWS CLI. Keys and region come from deploy/aws/push.env
# (see push.env.example), or from an AWS CLI that is already signed in.
#
# Usage: bash deploy/aws/push-images.sh [tag]
#   tag   default: the current Git commit
set -euo pipefail

cd "$(dirname "$0")/../.."
if [ -f deploy/aws/push.env ]; then
  set -a
  . deploy/aws/push.env
  set +a
fi
REGION="${AWS_REGION:?set AWS_REGION in deploy/aws/push.env}"
TAG="${1:-$(git rev-parse --short HEAD)}"
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REGISTRY="${ACCOUNT}.dkr.ecr.${REGION}.amazonaws.com"

for name in inframind-backend inframind-frontend inframind-qdrant; do
  aws ecr describe-repositories --region "$REGION" --repository-names "$name" >/dev/null 2>&1 ||
    aws ecr create-repository --region "$REGION" --repository-name "$name" >/dev/null
done

aws ecr get-login-password --region "$REGION" |
  docker login --username AWS --password-stdin "$REGISTRY"

docker build -t "$REGISTRY/inframind-backend:$TAG" backend
docker build -t "$REGISTRY/inframind-frontend:$TAG" frontend
docker pull qdrant/qdrant:v1.15.4
docker tag qdrant/qdrant:v1.15.4 "$REGISTRY/inframind-qdrant:v1.15.4"

docker push "$REGISTRY/inframind-backend:$TAG"
docker push "$REGISTRY/inframind-frontend:$TAG"
docker push "$REGISTRY/inframind-qdrant:v1.15.4"
# "latest" is what a server runs when it has no TAG set.
for name in inframind-backend inframind-frontend; do
  docker tag "$REGISTRY/$name:$TAG" "$REGISTRY/$name:latest"
  docker push "$REGISTRY/$name:latest"
done

# deploy.sh sends this to the server, so nothing has to be typed there.
printf 'REGISTRY=%s\nTAG=%s\n' "$REGISTRY" "$TAG" >deploy/aws/release.env
echo
echo "Pushed $TAG. Next: bash deploy/aws/deploy.sh USER@SERVER"

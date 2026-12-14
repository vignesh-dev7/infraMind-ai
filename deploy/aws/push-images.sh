#!/usr/bin/env bash
# Build the InfraMind images and push them to AWS ECR.
# Needs the AWS CLI signed in with permission to push to ECR, and Docker.
#
# Usage: bash deploy/aws/push-images.sh <region> [tag]
#   tag   default: the current Git commit
set -euo pipefail

REGION="${1:?usage: push-images.sh <region> [tag]}"
cd "$(dirname "$0")/../.."
TAG="${2:-$(git rev-parse --short HEAD)}"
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

echo
echo "Pushed. Put these two lines in .env on the server:"
echo "REGISTRY=$REGISTRY"
echo "TAG=$TAG"

# InfraMind on a server with images from AWS ECR

The server needs Docker with Compose v2, the AWS CLI with permission to pull
from ECR (an instance role with `AmazonEC2ContainerRegistryReadOnly` on EC2),
and access to the Kubernetes API.

InfraMind has no login. Keep port 3000 on localhost.

## 1. Build and push (your machine)

```bash
bash deploy/aws/push-images.sh <region>
```

## 2. Copy the files (your machine)

```bash
ssh USER@SERVER mkdir -p inframind
scp deploy/aws/compose.yaml deploy/aws/.env.example \
    backend/knowledge-tools/inframind-readonly-rbac.yaml \
    backend/knowledge-tools/make-readonly-kubeconfig.sh USER@SERVER:inframind/
```

## 3. Set up once (server, in `~/inframind`)

```bash
cp .env.example .env && chmod 600 .env
nano .env    # REGISTRY, TAG, GEMINI_API_KEY
```

Create a read-only kubeconfig. On a K3s server:

```bash
sudo k3s kubectl apply -f inframind-readonly-rbac.yaml
sudo env KUBECONFIG=/etc/rancher/k3s/k3s.yaml bash make-readonly-kubeconfig.sh 720h kubeconfig
sudo sed -i "s#https://127.0.0.1:6443#https://$(hostname -I | awk '{print $1}'):6443#" kubeconfig
sudo chown 1000 kubeconfig
```

The container cannot use `127.0.0.1`, hence the address change. The token
expires (30 days here, or less if the cluster limits it): run the script again,
then `docker compose restart backend`.

## 4. Run (server)

```bash
aws ecr get-login-password --region <region> |
  docker login --username AWS --password-stdin <account-id>.dkr.ecr.<region>.amazonaws.com
docker compose pull
docker compose up -d
docker compose ps
```

From your machine, `ssh -L 3000:localhost:3000 USER@SERVER`, then open
`http://localhost:3000`.

## Update

Push again, change `TAG` in the server's `.env`, log in to ECR again, then
`docker compose pull && docker compose up -d`. Data is kept in Docker volumes.

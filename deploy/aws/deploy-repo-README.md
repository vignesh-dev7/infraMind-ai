# InfraMind deploy

Runs InfraMind on a server with Docker Compose, using images from AWS ECR.
No source code and no secrets are stored here.

These files are generated from the InfraMind repository
(`deploy/aws/export-repo.sh`): change them there, not here.

## Before you start

- The images are in ECR (`deploy/aws/push-images.sh` in the InfraMind repository).
- The server runs Ubuntu with a Kubernetes cluster (K3s is detected) and has
  `sudo` and internet access.
- An IAM user with `AmazonEC2ContainerRegistryReadOnly`, or an EC2 role with it.

## First time

```bash
git clone <this repository's URL> inframind
cd inframind
cp server.env.example server.env && chmod 600 server.env
nano server.env     # AWS pull keys, AWS_REGION, GEMINI_API_KEY
sudo bash server-setup.sh
```

## Update or renew the cluster token

```bash
cd inframind
git pull
sudo bash server-setup.sh
```

The cluster token lasts 30 days at most.

## Open it

From your machine, `ssh -L 3000:localhost:3000 USER@SERVER`, then browse to
`http://localhost:3000`. InfraMind has no login: keep it on localhost.

## Cautions

- Never commit `server.env`, `.env` or `kubeconfig` (they are git-ignored).
- Installing Docker on a live K3s server changes network rules. Do it at a quiet
  time and check `sudo k3s kubectl get pods -A` afterwards.
- Questions and cluster data used to answer them are sent to Google Gemini.

# InfraMind AI – Deploy with AWS ECR

Build on your machine, store the images in AWS ECR, run them on your server with
Docker Compose. You fill in two files on your machine; nothing is edited on the
server.

```text
your machine ── push-images.sh ──► AWS ECR
      │                               │
      └── deploy.sh ──► server ◄──────┘ pull
                          ├─ Docker: frontend, backend, Qdrant
                          └─ Kubernetes (read-only access)
```

## What you need

| Where | What |
|---|---|
| Your machine | Docker, AWS CLI, SSH access to the server |
| AWS | An account (ECR is part of it) |
| Server | Ubuntu, a Kubernetes cluster (K3s is detected), `sudo`, internet access |

Docker, Compose and the AWS CLI are installed on the server by the setup script
if they are missing.

## 1. Create two AWS users (once, in the web console)

IAM → Users → Create user:

| User | Policy | Its keys go in |
|---|---|---|
| `inframind-push` | `AmazonEC2ContainerRegistryFullAccess` | `deploy/aws/push.env` |
| `inframind-pull` | `AmazonEC2ContainerRegistryReadOnly` | `deploy/aws/server.env` |

For each: Security credentials → Create access key → Command Line Interface.
On an EC2 server you can attach a role with the read-only policy instead of the
second user, and leave the keys in `server.env` empty.

## 2. Fill in the two files (once, on your machine)

```bash
cp deploy/aws/push.env.example deploy/aws/push.env
cp deploy/aws/server.env.example deploy/aws/server.env
chmod 600 deploy/aws/push.env deploy/aws/server.env
```

| File | Values |
|---|---|
| `push.env` | Push user's keys, `AWS_REGION` |
| `server.env` | Pull user's keys, `AWS_REGION`, `GEMINI_API_KEY` |

Both are git-ignored. Never commit them or paste them into a chat.
`aws configure` is not needed: the scripts read the keys from these files.

## 3. Push the images

```bash
bash deploy/aws/push-images.sh
```

This creates the three ECR repositories if needed, pushes the images and writes
`deploy/aws/release.env` (registry and tag).

## 4. Deploy

```bash
bash deploy/aws/deploy.sh USER@SERVER
```

The script copies the files to `~/inframind` on the server and runs
`server-setup.sh` there, which:

1. installs Docker only if there is none, adds the Compose plugin and the AWS CLI
   if missing, and never replaces an existing Docker (it stops if that Docker is
   older than 20.10.10);
2. creates a read-only Kubernetes service account and its kubeconfig;
3. writes the app settings (AWS keys are not passed to the containers);
4. pulls the images and starts InfraMind.

SSH and `sudo` may ask for your password.

## 5. Open it

```bash
ssh -L 3000:localhost:3000 USER@SERVER
```

Then browse to `http://localhost:3000`.

## Alternative: the server pulls from GitHub

A separate repository holds only the server files. Create or refresh it with:

```bash
bash deploy/aws/export-repo.sh ../inframind-deploy
```

Commit and push it, then on the server clone it and follow its `README.md`.
Use this instead of step 4; `server.env` is then filled in on the server.

## Later

| Task | Do this |
|---|---|
| New version | Commit, then steps 3 and 4 |
| Renew the cluster token (every 30 days, or sooner if your cluster limits it) | Step 4, or on the server: `sudo bash ~/inframind/server-setup.sh` |
| Change a setting | Edit `server.env`, then step 4 |
| Status and logs (server, in `~/inframind`) | `sudo docker compose ps -a`, `sudo docker compose logs -f backend` |
| Stop (data is kept) | `sudo docker compose down` |
| Remove with data | `sudo docker compose down -v` |

## If something fails

| Symptom | Likely cause |
|---|---|
| `no basic auth credentials` or `AccessDenied` | Wrong keys, region or policy |
| `ingest` not `Exited (0)` | Check `GEMINI_API_KEY`: `sudo docker compose logs ingest` |
| Cluster panels "unavailable" | Container cannot reach the API: set `SERVER_IP` in `server.env`; check the firewall allows port 6443 |
| Metrics panels "unavailable" | metrics-server is not installed |
| Images fail with `exec format error` | ARM server: the images are built for your machine's processor |

## Cautions

- InfraMind has no login. Port 3000 is bound to the server's localhost; keep it
  that way.
- Actions, `kubectl` commands and upload are off.
- Questions and cluster data used to answer them are sent to Google Gemini.
- Installing Docker on a live K3s server changes network rules. Do it at a quiet
  time and check `sudo k3s kubectl get pods -A` afterwards.
- `server.env` stays on the server with the pull keys, readable only by its owner.

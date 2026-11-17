# InfraMind AI – Kubernetes Operations Copilot

InfraMind AI is an AI-powered Kubernetes operations and troubleshooting platform. It is designed to interact with Kubernetes clusters, retrieve infrastructure information, diagnose issues, and execute controlled operations through natural-language instructions.

The architecture is designed to support different Kubernetes environments, including local clusters, self-managed Kubernetes, and managed cloud platforms such as AWS EKS, Azure AKS, and Google GKE.

## 1. Technology Stack

- **Backend:** Python, FastAPI
- **ASGI Server:** Uvicorn
- **Kubernetes Integration:** Kubernetes Python Client
- **AI Agent Framework:** LangGraph
- **LLM Integration:** LangChain, OpenAI
- **Data Validation:** Pydantic
- **Local Kubernetes:** Minikube
- **Containerization:** Docker

## 2. Project Structure

```text
infraMind-ai/
├── app/
│   ├── __init__.py
│   ├── main.py
│   ├── api/
│   │   ├── __init__.py
│   │   └── chat.py
│   ├── agents/
│   │   ├── __init__.py
│   │   ├── graph.py
│   │   └── state.py
│   ├── llm/
│   │   ├── __init__.py
│   │   └── provider.py
│   └── tools/
│       ├── __init__.py
│       └── kubernetes/
│           ├── __init__.py
│           ├── cluster.py
│           ├── nodes.py
│           ├── namespaces.py
│           ├── pods.py
│           └── events.py
├── venv/
├── .env
├── requirements.txt
└── README.md
```

## 3. Prerequisites

Install the following dependencies:

- Python 3
- Docker
- kubectl
- Minikube
- Git

## 4. Environment Setup

Clone the repository and navigate to the project directory:

```bash
git clone <repository-url>
cd infraMind-ai
```

Create a Python virtual environment:

```bash
python3 -m venv venv
```

Activate the virtual environment:

```bash
source venv/bin/activate
```

Upgrade pip:

```bash
python -m pip install --upgrade pip
```

Install project dependencies:

```bash
python -m pip install -r requirements.txt
```

## 5. Start Kubernetes Cluster

InfraMind currently uses Minikube for local Kubernetes development.

Start Docker and verify its availability:

```bash
docker --version
docker ps
```

Start Minikube:

```bash
minikube start --driver=docker --cpus=2 --memory=3072 --disk-size=20g
```

Verify Kubernetes connectivity:

```bash
kubectl config current-context
kubectl get nodes
kubectl get pods -A
```

Expected Kubernetes context:

```text
minikube
```

## 6. Start InfraMind Backend

Navigate to the project directory:

```bash
cd infraMind-ai
```

Activate the virtual environment:

```bash
source venv/bin/activate
```

Start the FastAPI application:

```bash
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Backend base URL:

```text
http://127.0.0.1:8000
```

Swagger API documentation:

```text
http://127.0.0.1:8000/docs
```

Alternative ReDoc documentation:

```text
http://127.0.0.1:8000/redoc
```

To stop the backend, press `CTRL + C`.

## 7. Available API Endpoints

The following Kubernetes APIs have been implemented so far.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Backend application status |
| GET | `/api/v1/health` | Application health check |
| GET | `/api/v1/cluster/health` | Kubernetes cluster health |
| GET | `/api/v1/nodes` | Retrieve Kubernetes node information |
| GET | `/api/v1/namespaces` | List Kubernetes namespaces |
| GET | `/api/v1/pods` | List pods across all namespaces |
| GET | `/api/v1/pods?namespace=kube-system` | List pods in a specific namespace |

### API Details

**1. Cluster Health**

```http
GET /api/v1/cluster/health
```

Returns:
- Kubernetes version
- Total nodes
- Ready nodes
- Unhealthy nodes
- Node readiness information

**2. Nodes**

```http
GET /api/v1/nodes
```

Returns:
- Node name and status
- Kubernetes version
- Operating system and architecture
- CPU and memory capacity
- Allocatable resources

**3. Namespaces**

```http
GET /api/v1/namespaces
```

Returns:
- Total namespaces
- Namespace names
- Namespace status
- Creation timestamp
- Namespace labels

**4. Pods**

```http
GET /api/v1/pods
```

Returns pods from all namespaces.

To retrieve pods from a specific namespace:

```http
GET /api/v1/pods?namespace=kube-system
```

Returns:
- Pod name and namespace
- Pod status
- Node assignment
- Pod IP
- Container status
- Container restart count
- Creation timestamp

## 8. Kubernetes Connectivity

During local development, InfraMind uses the Kubernetes kubeconfig file.

```python
from kubernetes import config

config.load_kube_config()
```

For deployment inside a Kubernetes cluster, the application will support in-cluster authentication using a Kubernetes ServiceAccount.

```python
config.load_incluster_config()
```

The connection layer will be extended to support local, self-managed, and managed cloud Kubernetes environments.

## 9. Development Roadmap

- [x] FastAPI backend initialization
- [x] Minikube cluster setup
- [x] Kubernetes Python client integration
- [x] Cluster health API
- [x] Nodes API
- [x] Namespaces API
- [x] Pods API
- [ ] Deployments API
- [ ] Kubernetes Events API
- [ ] Pod Logs API
- [ ] Centralized Kubernetes connection provider
- [ ] OpenAI LLM integration
- [ ] LangGraph agent orchestration
- [ ] Kubernetes tool calling
- [ ] AI-powered troubleshooting
- [ ] Controlled Kubernetes remediation
- [ ] Prometheus metrics integration
- [ ] RAG-based documentation search
- [ ] React-based AI dashboard
- [ ] Docker image and Kubernetes deployment
- [ ] zMan integration

## 10. Security Considerations

- Use dedicated Kubernetes ServiceAccounts.
- Apply least-privilege RBAC permissions.
- Never expose Kubernetes credentials to the LLM.
- Require authorization and confirmation for destructive operations.
- Keep API keys and environment-specific credentials in environment variables.
- Do not commit `.env`, kubeconfig files, or secrets to Git.

---

**Project:** InfraMind AI  
**Category:** AI / Generative AI / Kubernetes / DevOps  
**Current Stage:** Kubernetes API Integration  
**Backend Version:** 0.1.0
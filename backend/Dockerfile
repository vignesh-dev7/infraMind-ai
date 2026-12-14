FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    DATABASE_URL=sqlite:////data/inframind.sqlite KNOWLEDGE_UPLOAD_DIR=/data/knowledge-uploads
WORKDIR /app

# kubectl for the guarded commands (KUBECTL_ENABLED). Keep it within one minor
# version of your clusters; the version is set in install_kubectl.py.
COPY install_kubectl.py /tmp/
RUN python /tmp/install_kubectl.py && rm /tmp/install_kubectl.py && kubectl version --client

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY knowledge ./knowledge

# Run as a non-root user. UID 1000 can read a kubeconfig owned by the usual host user.
RUN useradd --uid 1000 --create-home inframind \
    && mkdir /data && chown inframind /data
USER inframind

EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health', timeout=3)"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

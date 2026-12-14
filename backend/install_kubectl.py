"""Download a pinned, checksum-verified kubectl. Used only by the Dockerfile."""

import hashlib
import os
import subprocess
import urllib.request

# To update, change the version and both checksums:
#   curl -L https://dl.k8s.io/release/<version>/bin/linux/<arch>/kubectl.sha256
VERSION = "v1.37.4"
CHECKSUMS = {
    "amd64": "dbb78632a3ce9f64c5dbe98bf4200d3063ef67f806745cdf95caf0e1497f4ca8",
    "arm64": "266da77a984d697e61062c7e37ddfee81b95804913ea7e564a9188a04784d871",
}
TARGET = "/usr/local/bin/kubectl"

arch = subprocess.check_output(["dpkg", "--print-architecture"], text=True).strip()
url = f"https://dl.k8s.io/release/{VERSION}/bin/linux/{arch}/kubectl"
data = urllib.request.urlopen(url, timeout=300).read()
if hashlib.sha256(data).hexdigest() != CHECKSUMS[arch]:
    raise SystemExit("kubectl checksum does not match")
with open(TARGET, "wb") as file:
    file.write(data)
os.chmod(TARGET, 0o755)

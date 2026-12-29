"""CI contract: only immutable registry images on the deployment path."""
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
compose = (root / "docker-compose.yml").read_text()
workflow = (root / ".github/workflows/portainer-images.yml").read_text()
service_block = compose.split("\nservices:\n", 1)[1].split("\nnetworks:", 1)[0]
services = re.findall(r"^  ([a-z][a-z-]+):$", service_block, re.M)
expected = {"backend", "website", "customer-portal", "admin-portal", "service-portal",
            "postgres", "minio", "nginx", "certbot"}
images = set(re.findall(r"ghcr\.io/1dailyfactschannel-cyber/poscore-([a-z-]+):", compose))
matrix = set(re.findall(r"^\s+- image: ([a-z-]+)$", workflow, re.M))
assert images == matrix == expected, (images, matrix)
assert len(services) == 15 and len(set(services)) == 15, services
assert not re.search(r"^\s+build:", compose, re.M)
assert not re.search(r"pull_policy: build", compose)
assert compose.count("${IMAGE_TAG:?Set successful CI commit SHA}") == len(expected)
assert "service_completed_successfully" in compose
assert "linux/amd64" in workflow and "github.sha" in workflow
assert "packages: write" in workflow and "docker compose pull" in workflow
assert len(re.findall(r"^    ports:", compose, re.M)) == 1
print("Pull-only Portainer manifest: 15 services, 9 CI-built images, 3 upstream images")

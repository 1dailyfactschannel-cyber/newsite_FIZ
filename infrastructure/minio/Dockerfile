# The upstream Community container registry no longer reliably serves releases.
# Build the archived AGPL source at explicit release tags, not an unofficial mirror.
FROM golang:1.25-bookworm AS build
ENV CGO_ENABLED=0 GOBIN=/out GOFLAGS=-p=2 GOMAXPROCS=2
RUN go install github.com/minio/minio@RELEASE.2025-09-07T16-13-09Z \
 && go install github.com/minio/mc@RELEASE.2025-08-13T08-35-41Z
FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --system --uid 10001 --create-home minio \
 && mkdir -p /data && chown minio /data
COPY --from=build /out/minio /out/mc /usr/local/bin/
COPY policy.json /opt/poscore/policy.json
COPY start.sh /usr/local/bin/poscore-minio
RUN chmod 755 /usr/local/bin/poscore-minio
USER minio
ENV HOME=/home/minio
WORKDIR /home/minio
ENTRYPOINT ["/usr/local/bin/poscore-minio"]

#!/bin/sh
set -eu
: "${MINIO_ROOT_USER:?Required}" "${MINIO_ROOT_PASSWORD:?Required}" "${S3_ACCESS_KEY:?Required}" "${S3_SECRET_KEY:?Required}"
[ "$MINIO_ROOT_USER" != "$S3_ACCESS_KEY" ] || exit 1
rm -f /tmp/poscore-ready
minio server /data --console-address :9001 &
pid=$!
trap 'kill -TERM "$pid" 2>/dev/null || true; wait "$pid" || true; exit 0' TERM INT
i=0
until mc alias set local http://127.0.0.1:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null 2>&1 && mc ready local >/dev/null 2>&1; do
  i=$((i+1))
  if [ "$i" -ge 60 ] || ! kill -0 "$pid" 2>/dev/null; then kill "$pid" 2>/dev/null || true; exit 1; fi
  sleep 2
done
# Exit and restart if provisioning fails; never advertise readiness prematurely.
if ! (mc mb --ignore-existing local/poscore-files &&
  mc admin user add local "$S3_ACCESS_KEY" "$S3_SECRET_KEY" &&
  mc admin policy create local poscore-files /opt/poscore/policy.json &&
  (mc admin policy detach local poscore-files --user "$S3_ACCESS_KEY" >/dev/null 2>&1 || true) &&
  mc admin policy attach local poscore-files --user "$S3_ACCESS_KEY"); then
  kill "$pid" || true
  wait "$pid" || true
  exit 1
fi
touch /tmp/poscore-ready
wait "$pid"

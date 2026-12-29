#!/bin/sh
set -eu
: "${PUBLIC_HOST:?Required}" "${ACME_EMAIL:?Required}"
case "$PUBLIC_HOST" in *[!A-Za-z0-9.-]*) exit 1;; esac
case "${TLS_MODE:-ip}" in
  ip) set -- --ip-address "$PUBLIC_HOST" --preferred-profile shortlived ;;
  domain) set -- -d "$PUBLIC_HOST" ;;
  *) echo "Invalid TLS_MODE"; exit 1 ;;
esac
while :; do
  if [ ! -s /etc/letsencrypt/live/poscore/fullchain.pem ]; then
    if ! certbot certonly --webroot -w /var/www/acme --cert-name poscore --non-interactive --agree-tos -m "$ACME_EMAIL" "$@"; then
      sleep 3600
      continue
    fi
  else
    certbot renew --non-interactive || true
  fi
  sleep 21600
done

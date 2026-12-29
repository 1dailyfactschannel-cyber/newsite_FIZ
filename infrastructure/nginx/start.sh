#!/bin/sh
set -eu
case "${PUBLIC_HOST:-}" in ""|*[!A-Za-z0-9.-]*) echo "Invalid PUBLIC_HOST"; exit 1;; esac
conf=/etc/nginx/conf.d/default.conf
cert=/etc/letsencrypt/live/poscore/fullchain.pem
key=/etc/letsencrypt/live/poscore/privkey.pem
install_tls() {
  sed "s/__PUBLIC_HOST__/$PUBLIC_HOST/g" /opt/poscore/tls.conf > "$conf"
}
cp /opt/poscore/http.conf "$conf"
if [ -s "$cert" ] && [ -s "$key" ]; then
  install_tls
  nginx -t || cp /opt/poscore/http.conf "$conf"
fi
nginx -g "daemon off;" &
pid=$!
(
  last=""
  while kill -0 "$pid" 2>/dev/null; do
    if [ -s "$cert" ] && [ -s "$key" ]; then
      current=$(sha256sum "$cert" "$key")
      if [ "$current" != "$last" ]; then
        cp "$conf" /tmp/poscore-nginx.previous
        install_tls
        if nginx -t && nginx -s reload; then
          last="$current"
        else
          cp /tmp/poscore-nginx.previous "$conf"
        fi
      fi
    fi
    sleep 30
  done
) &
watcher=$!
trap 'kill -TERM "$watcher" 2>/dev/null || true; kill -QUIT "$pid" 2>/dev/null || true; wait "$pid" || true; exit 0' TERM INT
wait "$pid"

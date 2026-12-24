#!/bin/sh
set -eu

wrangler() {
  node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js "$@"
}

CI=true wrangler d1 migrations apply DB \
  --config dist/server/wrangler.json --local --persist-to /data

exec node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js dev \
  --config dist/server/wrangler.json --local --persist-to /data \
  --ip 0.0.0.0 --port 8787 --inspector-port 0

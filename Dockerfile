FROM node:24-bookworm-slim AS app
WORKDIR /app

RUN mkdir /data && chown node:node /app /data
COPY --chown=node:node . .
USER node

RUN npm ci --include=dev --include=optional \
    && npm run build \
    && cp -R drizzle dist/server/migrations \
    && npm cache clean --force

ENV NODE_ENV=production \
    SITES_RUNTIME_ROOT=/tmp/poscore-runtime

CMD ["sh", "/app/deploy/portainer/start.sh"]

FROM caddy:2.10-alpine AS gateway
COPY deploy/portainer/Caddyfile /etc/caddy/Caddyfile

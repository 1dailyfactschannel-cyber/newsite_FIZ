# Backend only: NestJS, migration and asynchronous jobs.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build:core
FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY infrastructure/backend-deps/package.json infrastructure/backend-deps/package-lock.json infrastructure/backend-deps/.npmrc ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY --from=build --chown=node:node /app/dist/runtime ./dist/runtime
COPY --chown=node:node scripts/container-start.mjs ./scripts/container-start.mjs
COPY --chown=node:node drizzle ./drizzle
USER node
EXPOSE 3000
CMD ["node", "scripts/container-start.mjs", "core-api"]

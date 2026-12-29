FROM node:22-bookworm-slim AS build
WORKDIR /app
ARG PORTAL
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN case "$PORTAL" in customer-portal|admin-portal|service-portal) npm run "build:$PORTAL";; *) exit 1;; esac \
 && mv "dist/$PORTAL" /portal-build
FROM nginx:1.28-alpine
ARG PORTAL_PATH
COPY --from=build /portal-build /usr/share/nginx/html/${PORTAL_PATH}
COPY infrastructure/portal-nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 3000

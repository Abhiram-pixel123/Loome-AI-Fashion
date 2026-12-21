# LOOME web app served by nginx, which also load-balances /api and /files across the API servers.
#   docker build -t loome-web ./client
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_HIDE_DEMO_BANNER=false
ENV VITE_HIDE_DEMO_BANNER=$VITE_HIDE_DEMO_BANNER
RUN npx vite build

FROM nginx:1.29-alpine
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
# API_UPSTREAM: host:port of the API service (Docker/Kubernetes DNS name). Resolved again every 10 s,
# so API servers can be added or removed without restarting nginx.
ENV API_UPSTREAM=api:4000 DNS_RESOLVER=127.0.0.11
EXPOSE 80

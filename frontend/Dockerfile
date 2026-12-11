# Kontekst builda = KORZEŃ repo (docker build -f frontend/Dockerfile .), żeby `npm ci` miało
# lockfile workspace'u (package-lock.json w korzeniu). Wcześniej `npm install` bez lockfile'a
# dociągało przy każdym buildzie najnowsze zależności — 2026-11-18 świeży Rollup wywalił build
# bez żadnej zmiany w kodzie.
#
# Builder na glibc, nie alpine: natywny parser Rollupa >= 4.6x na musl (mały stos wątków) pada
# z "Code is nested too deeply" na @tanstack/react-query. Obraz wynikowy i tak jest nginx-alpine.
FROM node:25-slim AS builder
WORKDIR /app

# npm ci w workspace'ach wymaga package.json każdego workspace'u z lockfile'a.
COPY package.json package-lock.json ./
COPY frontend/package.json ./frontend/package.json
COPY server/package.json ./server/package.json
RUN npm ci --workspace=ksefast-frontend

COPY frontend/tsconfig.json frontend/tsconfig.app.json frontend/tsconfig.node.json frontend/vite.config.ts frontend/index.html ./frontend/
COPY frontend/public ./frontend/public
COPY frontend/src ./frontend/src
RUN npm run build --workspace=ksefast-frontend

FROM nginx:1.30-alpine@sha256:f0727776f9401cbf050049551a438f4a5343b007220b14c9432af54a0bb9a849 AS runtime
# nginx.conf jest szablonem: entrypoint obrazu podstawia BACKEND_HOST/BACKEND_PORT i zapisuje
# wynik jako /etc/nginx/conf.d/default.conf. Filtr ogranicza envsubst do tych dwóch zmiennych,
# żeby nie ruszać zmiennych nginx ($host, $remote_addr, ...).
ENV BACKEND_HOST=backend \
    BACKEND_PORT=3001 \
    NGINX_ENVSUBST_FILTER=^BACKEND_
COPY frontend/nginx.conf /etc/nginx/templates/default.conf.template
COPY frontend/nginx-security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=builder /app/frontend/dist /usr/share/nginx/html

EXPOSE 80

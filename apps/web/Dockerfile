FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ARG VITE_API_BASE_URL=https://api-test.muuga.casa
ARG VITE_MAP_STYLE_DARK_URL=https://tiles.openfreemap.org/styles/dark
ARG VITE_MAP_STYLE_LIGHT_URL=https://tiles.openfreemap.org/styles/positron
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_MAP_STYLE_DARK_URL=$VITE_MAP_STYLE_DARK_URL
ENV VITE_MAP_STYLE_LIGHT_URL=$VITE_MAP_STYLE_LIGHT_URL
ENV VITE_ALLOW_DEV_JWT=false

RUN npm run build

FROM nginx/nginx-unprivileged:1.30-alpine AS runtime
USER 0
ARG CACHE_BUST=dev
RUN : "${CACHE_BUST}" && apk upgrade -U --no-cache \
  && rm -rf /usr/share/nginx/html/* \
  && chown -R 101:101 /usr/share/nginx/html

COPY --chown=101:101 nginx.conf /etc/nginx/conf.d/default.conf
COPY --chmod=755 --chown=101:101 scripts/40-connect-runtime-config.sh /docker-entrypoint.d/40-connect-runtime-config.sh
COPY --from=build --chown=101:101 /app/dist /usr/share/nginx/html

USER 101:101
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]

CMD ["nginx", "-g", "daemon off;"]

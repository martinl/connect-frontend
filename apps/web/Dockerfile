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

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
USER 101
EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]

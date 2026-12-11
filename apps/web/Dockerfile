FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json .npmrc tsconfig.base.json tsconfig.json nx.json ./
COPY libs/shared ./libs/shared
COPY apps/web ./apps/web

RUN npm ci
RUN npx nx build web --skip-sync

FROM nginx:1.29-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist/apps/web /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

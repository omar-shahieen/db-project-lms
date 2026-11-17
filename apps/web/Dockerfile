FROM node:22.14-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json .npmrc tsconfig.base.json tsconfig.json nx.json ./
COPY libs/shared ./libs/shared
COPY apps/web ./apps/web

RUN npm ci
RUN npx nx build web

FROM nginx:1.28-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist/apps/web /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

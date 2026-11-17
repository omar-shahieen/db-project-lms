FROM node:22.14-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json .npmrc tsconfig.base.json tsconfig.json nx.json ./
COPY libs/shared ./libs/shared
COPY apps/api ./apps/api

RUN npm ci
RUN npx nx build api

FROM node:22.14-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist

EXPOSE 3000
CMD ["node", "dist/apps/api/src/main.js"]

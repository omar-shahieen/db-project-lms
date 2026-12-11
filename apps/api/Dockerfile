FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json .npmrc tsconfig.base.json tsconfig.json nx.json ./
COPY libs/shared ./libs/shared
COPY apps/api ./apps/api

RUN npm ci
RUN npx nx build api --skip-sync

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json .npmrc ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist
RUN mkdir -p /app/node_modules/@library-lms && ln -s /app/dist/libs/shared/libs/shared/src /app/node_modules/@library-lms/shared

EXPOSE 3000
CMD ["node", "dist/apps/api/apps/api/src/main.js"]

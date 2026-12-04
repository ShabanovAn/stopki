# Образ API и воркера (один кодбейс, разные команды запуска).
FROM node:24-alpine AS build

RUN apk add --no-cache openssl libc6-compat
RUN npm install -g pnpm@12.23.0

WORKDIR /repo

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN pnpm install --frozen-lockfile

COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api

RUN pnpm --filter @stopki/shared build && pnpm --filter @stopki/api build && pnpm --filter @stopki/api db:generate

ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "apps/api/dist/main.js"]

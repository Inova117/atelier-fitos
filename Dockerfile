# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS builder
WORKDIR /app

COPY package.json package-lock.json tsconfig.json tsconfig.server.json vitest.config.ts ./
RUN npm ci

COPY packages ./packages
COPY server ./server
COPY web ./web
COPY sdk ./sdk

RUN npm run typecheck && npm run build

FROM node:22-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=8787 \
    HOST=0.0.0.0 \
    ATELIER_DB_PATH=/app/data/atelier-fitos.db

# Non-root security user
RUN groupadd --system atelier && useradd --system --gid atelier --create-home atelier

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
RUN mkdir -p /app/data && chown -R atelier:atelier /app

USER atelier
EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8787/api/health').then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/server/server/src/index.js"]

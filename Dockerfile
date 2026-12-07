# Multi-stage production build for Railway / Render / Fly.io
FROM node:22-slim AS base
WORKDIR /app

# Copy workspace manifests first for layer caching
COPY package.json package-lock.json tsconfig.base.json ./
COPY shared/package.json shared/tsconfig.json ./shared/
COPY server/package.json server/tsconfig.json ./server/
COPY client/package.json client/tsconfig.json ./client/

RUN npm ci --workspaces --include-workspace-root

# Copy source code
COPY shared ./shared
COPY server ./server
COPY client ./client

# Build shared, client (Vite bundle), and server
RUN npm run build

# Prune dev dependencies for lean production image
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
ENV HOST=0.0.0.0
ENV TRUST_PROXY=true

COPY package.json package-lock.json ./
COPY shared/package.json ./shared/
COPY server/package.json ./server/
COPY client/package.json ./client/

RUN npm ci --omit=dev --workspaces --include-workspace-root

COPY --from=base /app/shared/dist ./shared/dist
COPY --from=base /app/server/dist ./server/dist
COPY --from=base /app/server/data ./server/data
COPY --from=base /app/client/dist ./client/dist

# Ensure non-root writable directory for SQLite snapshot storage
RUN mkdir -p /app/data && chown -R node:node /app
USER node

ENV SQLITE_PATH=/app/data/yilbasi.sqlite

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3001) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "--no-warnings", "server/dist/index.js"]

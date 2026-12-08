# ---------- 1. 构建前端 ----------
FROM node:26-bookworm-slim AS web-build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY tsconfig.json vite.config.ts ./
COPY web ./web
COPY public ./public
RUN npm run build

# ---------- 2. 运行镜像 ----------
FROM node:26-bookworm-slim AS runtime

ENV NODE_ENV=production \
    PORT=8686 \
    DATA_DIR=/data

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY server ./server
COPY --from=web-build /app/dist ./dist

EXPOSE 8686
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:8686/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/index.js"]

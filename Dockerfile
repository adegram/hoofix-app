# One image: API, website and the app in a browser.
FROM node:24-alpine AS web
WORKDIR /build
COPY website/package*.json website/
COPY mobile/package*.json mobile/
RUN (cd website && npm ci) && (cd mobile && npm ci)
COPY website website
COPY mobile mobile
ARG PUBLIC_SITE_URL=http://localhost:8080
ARG PUBLIC_COMPANY=
ARG PUBLIC_SUPPORT_EMAIL=
ARG PUBLIC_APP_STORE_URL=
ARG PUBLIC_PLAY_URL=
ARG PUBLIC_FEE_PERCENT=10
RUN (cd website && npm run build) && (cd mobile && EXPO_WEB_BASE=/app CI=1 npm run build:web)

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server/src src
COPY server/demo-photos demo-photos
COPY --from=web /build/website/dist /app/website/dist
COPY --from=web /build/mobile/dist /app/mobile/dist
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:${PORT:-8080}/api/health || exit 1
CMD ["node", "src/index.ts"]

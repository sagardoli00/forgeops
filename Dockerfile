# =========================
# Stage 1: Dependencies
# =========================
FROM node:22-alpine AS deps

WORKDIR /app

COPY package*.json ./

RUN npm ci --omit=dev


# =========================
# Stage 2: Runtime
# =========================
FROM node:22-alpine AS runtime

WORKDIR /app

RUN addgroup -S forgeops && adduser -S forgeops -G forgeops

COPY --from=deps /app/node_modules ./node_modules
COPY package*.json ./
COPY . .

RUN chown -R forgeops:forgeops /app

ARG RELEASE_SHA=unknown
ENV FORGEOPS_RELEASE_SHA=${RELEASE_SHA}

USER forgeops

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

EXPOSE 3000

CMD ["node", "index.js"]
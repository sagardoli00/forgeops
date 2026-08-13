FROM node:22-alpine
WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

RUN addgroup -S forgeops && adduser -S forgeops -G forgeops

COPY . .
RUN chown -R forgeops:forgeops /app

USER forgeops

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
CMD wget --no-verbose --tries=1 --spider http://localhost:3000/health || exit 1

EXPOSE 3000
CMD ["npm", "start"]
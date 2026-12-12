# VCL backend — Node 20 on Cloud Run
FROM node:20-slim

WORKDIR /app

# Install dependencies first (layer caching)
COPY server/package.json server/package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund

# Application code
COPY server/src ./src

ENV NODE_ENV=production
# Cloud Run injects PORT; the app listens on it.
EXPOSE 8080

# Run as non-root
USER node

CMD ["node", "src/index.js"]

# One image for every role of the platform (WT_MODE=gateway | user | local). Build context: see deploy/deploy.ps1,
# which stages this repo together with the Wandtafel fork (./wandtafel).
FROM node:24-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app
# The Copilot runtime uses the operating system's trust store (Node bundles its own, the runtime doesn't).
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund \
 && npm cache clean --force \
 && rm -rf /root/.npm /tmp/*
COPY server.js ./
COPY modes/ ./modes/
COPY lib/ ./lib/
COPY public/ ./public/
COPY wandtafel/ ./wandtafel/

USER 10001:10001
EXPOSE 8080 8443
CMD ["node", "server.js"]

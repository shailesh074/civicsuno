# syntax=docker/dockerfile:1
# CivicSuno — production image for the Next.js app.
# Builds and starts WITHOUT any API key: if GEMINI_API_KEY is empty the app uses its
# clearly labelled rule-based engine, and complaints are kept in the browser.

ARG NODE_IMAGE=node:24-bookworm-slim

# ---- 1. Install all dependencies (exactly as locked) ------------------------------------
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---- 2. Build the app, then drop dev-only packages ---------------------------------------
FROM ${NODE_IMAGE} AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Optional public value baked into the browser bundle at build time. Empty = built-in default
# (the official Namma Bengaluru / Sahaaya 2.0 app link).
ARG NEXT_PUBLIC_OFFICIAL_APP_URL=""
ENV NEXT_PUBLIC_OFFICIAL_APP_URL=${NEXT_PUBLIC_OFFICIAL_APP_URL}
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The app ships no static assets today; make sure the folder exists for the runtime stage.
RUN mkdir -p public
# next/font downloads the Inter / Noto Sans fonts here, so the build needs internet access.
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

# ---- 3. Small runtime image ---------------------------------------------------------------
FROM ${NODE_IMAGE} AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /app/package.json /app/next.config.ts ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/.next ./.next
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node_modules/.bin/next", "start", "-H", "0.0.0.0", "-p", "3000"]

# syntax=docker/dockerfile:1
# Production image for ai-museum-system (Next.js 16).
# Data is a file-backed JSON DB at /app/data/db.json — mount a persistent
# volume at /app/data on the host (Railway/Render) so it survives restarts.

FROM node:22-alpine AS builder
WORKDIR /app
# Install deps with the lockfile for reproducible builds.
COPY package.json package-lock.json ./
RUN npm ci
# Build the app (needs devDeps: typescript, tailwind, eslint-config-next).
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# Bring over the fully built app (node_modules incl. devDeps is acceptable here;
# next start only needs prod runtime, but copying whole /app keeps it simple).
COPY --from=builder /app ./
# Persistent data dir. Mount a Railway Volume at /app/data via the Railway
# dashboard — NOT a Dockerfile VOLUME instruction (Railway rejects that).
RUN mkdir -p /app/data
# Host injects PORT; start script honors it (falls back to 3003 locally).
CMD ["npm", "run", "start"]

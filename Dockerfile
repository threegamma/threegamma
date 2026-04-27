# syntax=docker/dockerfile:1
# Multi-stage Dockerfile for Fifth Door services (api + background-jobs).
#
# Both services share the same builder + runtime base (Node + Bun + Deno
# + s6-overlay). They differ only in which s6 service tree to launch and
# which port to document. Pass the variants via --build-arg; on Render this
# happens automatically because every service envVar is translated into a
# build ARG (https://render.com/docs/docker#image-builds).
#
# Local builds:
#   API:  docker build -f Dockerfile .
#   Jobs: docker build -f Dockerfile \
#           --build-arg S6_SERVICE_DIR=docker/s6-services-jobs \
#           --build-arg SERVICE_PORT=10000 .

# =============================================================================
# Stage 1: Build
# =============================================================================
FROM oven/bun:1 AS builder

WORKDIR /app

# Copy every workspace's package.json in a single glob so this never has to be
# updated when packages are added/removed. Requires BuildKit's COPY --parents
# (dockerfile syntax 1.20+, available via `docker/dockerfile:1`), which
# preserves the packages/<name>/ directory structure. bun install
# --frozen-lockfile needs every workspace manifest present (otherwise the
# lockfile is considered stale).
COPY package.json bun.lock ./
COPY --parents packages/*/package.json ./

# Install dependencies (--ignore-scripts because source code isn't copied yet).
# Storybook is a dev-only workspace; we exclude it from install via --filter so
# its heavy devDependencies (Storybook + Vite plugins) stay out of the image,
# while its package.json is still on disk above so the lockfile resolves.
RUN bun install --frozen-lockfile --ignore-scripts --filter='!@fifth-door/storybook'

# Copy source code
COPY . .

# Run postinstall scripts now that source code is available
RUN bun install --frozen-lockfile --filter='!@fifth-door/storybook'

# =============================================================================
# Stage 2: Production
# =============================================================================
FROM node:20-slim AS production

# Install required packages
RUN apt-get update && apt-get install -y \
    curl \
    unzip \
    xz-utils \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Install Deno
RUN curl -fsSL https://deno.land/install.sh | sh
ENV DENO_INSTALL="/root/.deno"
ENV PATH="$DENO_INSTALL/bin:$PATH"

# Install s6-overlay
ARG S6_OVERLAY_VERSION=3.1.6.2
ADD https://github.com/just-containers/s6-overlay/releases/download/v${S6_OVERLAY_VERSION}/s6-overlay-noarch.tar.xz /tmp
ADD https://github.com/just-containers/s6-overlay/releases/download/v${S6_OVERLAY_VERSION}/s6-overlay-x86_64.tar.xz /tmp
RUN tar -C / -Jxpf /tmp/s6-overlay-noarch.tar.xz && \
    tar -C / -Jxpf /tmp/s6-overlay-x86_64.tar.xz && \
    rm /tmp/s6-overlay-*.tar.xz

# Install Bun (for running package scripts)
RUN curl -fsSL https://bun.sh/install | bash
ENV BUN_INSTALL="/root/.bun"
ENV PATH="$BUN_INSTALL/bin:$PATH"

WORKDIR /app

# Copy from builder
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/bun.lock ./bun.lock

# Per-service config. S6_SERVICE_DIR selects which s6 service tree to launch:
#   docker/s6-services        -> api + deno sidecar (default)
#   docker/s6-services-jobs   -> background-jobs server + deno sidecar
ARG S6_SERVICE_DIR=docker/s6-services
COPY ${S6_SERVICE_DIR}/ /etc/s6-overlay/s6-rc.d/

# Create directories for game bundles and sockets
RUN mkdir -p /tmp/loom-games

# Environment variables (NODE_ENV set by docker-compose or orchestrator)
ENV DENO_SIDECAR=true

# Documentation only; actual port binding is driven by the PORT env var Render
# (or docker-compose) injects at runtime.
ARG SERVICE_PORT=4444
EXPOSE ${SERVICE_PORT}

# s6-overlay entrypoint
ENTRYPOINT ["/init"]

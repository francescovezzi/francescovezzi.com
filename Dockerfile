FROM lycheeverse/lychee:0.24.2 AS lychee
FROM ghcr.io/gitleaks/gitleaks:v8.30.1 AS gitleaks

FROM ghcr.io/pnpm/pnpm:12 AS base

# node
COPY .node-version /tmp/.node-version
RUN pnpm runtime set node "$(cat /tmp/.node-version)" -g \
    && rm /tmp/.node-version

# Reads the Playwright version from package.json (single source of truth)
FROM base AS playwright-version
COPY package.json /tmp/package.json
RUN node -p "require('/tmp/package.json').devDependencies['@playwright/test']" > /tmp/playwright-version

FROM base
# Playwright browsers. This layer only rebuilds when the version itself changes.
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
COPY --from=playwright-version /tmp/playwright-version /tmp/playwright-version
RUN pnpm dlx playwright@"$(cat /tmp/playwright-version)" install --with-deps chromium webkit \
    && chmod -R a+rX /ms-playwright \
    && rm -rf /var/lib/apt/lists/* /tmp/playwright-version

# Lychee
COPY --from=lychee /usr/local/bin/lychee /usr/local/bin/lychee
RUN lychee --version

# Gitleaks (a static binary, like the one the official image builds with CGO_ENABLED=0)
COPY --from=gitleaks /usr/bin/gitleaks /usr/local/bin/gitleaks
RUN gitleaks version

# Useful for LLM agents.
RUN apt-get update \
    && apt-get install -y --no-install-recommends git jq gh \
    && rm -rf /var/lib/apt/lists/* \
    && git --version \
    && jq --version \
    && gh --version

# dev user
ARG UID=1000
ARG GID=1000
RUN groupadd -g $GID dev && useradd -m -u $UID -g $GID dev \
    && mkdir -p /app/node_modules /home/dev/.claude \
    && chown -R dev:dev /app /home/dev /pnpm

# env variables
ENV PATH="/home/dev/.local/bin:${PATH}"
ENV PNPM_CONFIG_STORE_DIR=/app/node_modules/.pnpm-store
ENV ASTRO_TELEMETRY_DISABLED=1
ENV WRANGLER_SEND_METRICS=false

USER dev

# install claude
RUN curl -fsSL https://claude.ai/install.sh | bash \
     && claude --version

WORKDIR /app
EXPOSE 4321

# A fresh container can't have a running dev server, so any lock is a leftover
CMD ["sh", "-c", "rm -f .astro/dev.json && exec pnpm dev --host 0.0.0.0"]

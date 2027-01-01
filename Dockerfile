# `docker compose` builds the `app` stage. scripts/check.sh also uses `dev`, `build` and `browser`.
ARG NODE_IMAGE=node:26.15.1-slim
# Keep in step with @playwright/test in package.json.
ARG PLAYWRIGHT_IMAGE=mcr.microsoft.com/playwright:v1.66.1-noble

FROM ${NODE_IMAGE} AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
# The optional secret is a proxy's certificate. Only cloud agent sessions need it.
RUN --mount=type=secret,id=ca \
    if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
    npm ci --no-audit --no-fund

FROM base AS prod-deps
COPY package.json package-lock.json ./
RUN --mount=type=secret,id=ca \
    if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi; \
    npm ci --no-audit --no-fund --omit=dev

FROM deps AS dev
ENV OPENSPEC_TELEMETRY=0 DO_NOT_TRACK=1
COPY . .

FROM dev AS build
RUN npm run build

# The browser tests, with the same Node as the app.
FROM ${PLAYWRIGHT_IMAGE} AS browser
COPY --from=base /usr/local/bin/node /usr/local/bin/node
COPY --from=build /app /app
WORKDIR /app
ENV CI=1
CMD ["node", "node_modules/@playwright/test/cli.js", "test"]

FROM base AS app
ENV NODE_ENV=production
COPY --from=prod-deps /app/node_modules ./node_modules
COPY package.json ./
COPY src/server ./src/server
COPY src/shared ./src/shared
COPY --from=build /app/dist ./dist
RUN mkdir /data && chown node:node /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --start-interval=1s \
    CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT || 3000}/api/health`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "src/server/main.ts"]

# One image, three programs: the web page, the live line, and the one that changes the database.
FROM node:24.21.0-slim AS parts
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@11.24.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/live/package.json apps/live/
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/
COPY packages/emails/package.json packages/emails/
COPY packages/server/package.json packages/server/
COPY packages/ui/package.json packages/ui/

FROM parts AS web
RUN pnpm install --frozen-lockfile --filter @kakite/web...
COPY tsconfig.base.json ./
COPY packages packages
COPY apps/web apps/web
COPY scripts/big-files.mjs scripts/licences.mjs scripts/
RUN pnpm --filter @kakite/web build

FROM parts AS live
RUN pnpm install --frozen-lockfile --filter @kakite/live...
COPY tsconfig.base.json ./
COPY packages/core packages/core
COPY packages/server packages/server
COPY apps/live apps/live
RUN pnpm --filter @kakite/live build

FROM node:24.21.0-alpine
ARG APP_COMMIT=unknown
# ffmpeg makes the films of the signer small. The other two make the locked copies of the database, and the first has to be as new as our Postgres.
RUN apk add --no-cache ffmpeg postgresql16-client age
# HOSTNAME=:: listens on IPv4 and IPv6. The server's own health check uses localhost, which is IPv6 here.
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=:: PORT=3000 APP_COMMIT=$APP_COMMIT
COPY --from=live --chown=node:node /repo/apps/live/dist /live
WORKDIR /repo
COPY --from=web --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=web --chown=node:node /repo/apps/web/.next/static apps/web/.next/static
COPY --from=web --chown=node:node /repo/apps/web/public apps/web/public
USER node
EXPOSE 3000
# The web page. The live line is `node /live/apps/live/src/main.mjs`. Before either, `node /live/packages/server/src/db/migrate.mjs` changes the database.
CMD ["node", "--max-old-space-size=384", "apps/web/server.js"]

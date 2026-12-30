# The landing page, by itself. Built from this folder only.
FROM node:24.21.0-slim AS built
WORKDIR /landing
RUN npm install --global pnpm@11.24.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY build.ts ./
COPY src src
RUN pnpm build

FROM node:24.21.0-alpine
ARG APP_COMMIT=unknown
ENV NODE_ENV=production PORT=3000 APP_COMMIT=$APP_COMMIT
WORKDIR /landing
COPY --from=built --chown=node:node /landing/dist dist
COPY --chown=node:node public public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=4s --start-period=20s --retries=3 CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "--max-old-space-size=160", "dist/main.mjs"]

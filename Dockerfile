# --- build the Vue app ---
FROM node:22-alpine AS web
WORKDIR /web
RUN npm install -g pnpm
COPY web/package.json web/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY web/ ./
RUN pnpm build
# Regenerate the hook's planner lib fresh so prod never runs a stale planner.
RUN npx esbuild src/planner/planner.ts --bundle --format=cjs --platform=neutral --target=es2017 --outfile=/web/planner.lib.js

# --- runtime: PocketBase serves the API + the built SPA ---
FROM alpine:3.20 AS run
ARG PB_VERSION=0.40.6
ARG TARGETARCH=amd64
RUN apk add --no-cache ca-certificates unzip wget tzdata
WORKDIR /pb
RUN wget -q "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip" -O pb.zip \
 && unzip pb.zip && rm -f pb.zip CHANGELOG.md LICENSE.md
COPY server/pb_migrations ./pb_migrations
COPY server/pb_hooks ./pb_hooks
COPY --from=web /web/planner.lib.js ./pb_hooks/planner.lib.js
COPY --from=web /web/dist ./pb_public
ENV TZ=Asia/Dhaka
EXPOSE 8090
# Migrations apply automatically on start; pb_data is a mounted volume.
CMD ["./pocketbase", "serve", "--http=0.0.0.0:8090"]

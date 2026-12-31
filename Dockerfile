# Railway / istalgan Docker host uchun: agent + Remotion (headless Chrome) render
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim AS remotion
WORKDIR /remotion
COPY remotion/reels/package.json remotion/reels/package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

FROM node:24-bookworm-slim
# Remotion headless Chrome uchun tizim kutubxonalari
RUN apt-get update && apt-get install -y --no-install-recommends \
      libnss3 libdbus-1-3 libatk1.0-0 libgbm1 libasound2 libxrandr2 libxkbcommon0 libxfixes3 \
      libxcomposite1 libxdamage1 libatk-bridge2.0-0 libpango-1.0-0 libcairo2 libcups2 ca-certificates \
    && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    DATA_DIR=/data \
    VIDEO_INPUT_DIR=/data/inbox \
    REMOTION_PROJECT_DIR=/app/remotion/reels
WORKDIR /app
# ffmpeg-static / ffprobe-static binarlari npm ci paytida linux uchun yuklanadi
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json topics.json ./
COPY remotion/reels ./remotion/reels
COPY --from=remotion /remotion/node_modules ./remotion/reels/node_modules
# Chrome Headless Shell ni build paytida yuklab qo'yamiz (birinchi render tez boshlansin)
RUN cd remotion/reels && npx remotion browser ensure
# /data — Railway Volume sifatida ulanadi (SQLite baza, loglar, videolar). Docker VOLUME Railway'da taqiqlangan.
CMD ["node", "dist/index.js"]

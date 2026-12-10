# Same pipeline in a container, for running on a NAS later.
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates ffmpeg fonts-noto-core fonts-noto-color-emoji \
    libnss3 libdbus-1-3 libatk1.0-0 libatk-bridge2.0-0 libgbm1 libasound2 libxrandr2 \
    libxkbcommon0 libxfixes3 libxcomposite1 libxdamage1 libpango-1.0-0 libcairo2 libcups2 \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx remotion browser ensure && npx playwright install --only-shell chromium
ENV OUTPUT_DIR=/data/output STATE_DIR=/data/state
VOLUME /data
# Makes SHORTS_PER_DAY shorts (default 3). Each waits for review before anything is posted.
CMD ["npm", "run", "daily"]

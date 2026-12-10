# Same pipeline in a container, for running on a NAS later.
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl python3 python3-pip ffmpeg fonts-noto-core fonts-noto-color-emoji \
    libnss3 libdbus-1-3 libatk1.0-0 libatk-bridge2.0-0 libgbm1 libasound2 libxrandr2 \
    libxkbcommon0 libxfixes3 libxcomposite1 libxdamage1 libpango-1.0-0 libcairo2 libcups2 \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx remotion browser ensure && npx playwright install --only-shell chromium
RUN pip3 install --break-system-packages -q -r tools/requirements.txt \
  && mkdir -p /root/.cache/kokoro && cd /root/.cache/kokoro \
  && for f in kokoro-v1.0.onnx voices-v1.0.bin; do curl -sSfL -o $f https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f; done
ENV OUTPUT_DIR=/data/output STATE_DIR=/data/state PLANS_DIR=/data/plans
VOLUME /data
# Makes today's shorts from the plans in /data/plans/<date>/ (pull the daily-plans branch there first).
CMD ["npm", "run", "daily"]

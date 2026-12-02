FROM node:20-bookworm-slim

ENV NODE_ENV=production
WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends sqlite3 ca-certificates tini python3 python3-venv python3-reportlab python3-qrcode \
  && rm -rf /var/lib/apt/lists/*

RUN python3 -m venv --system-site-packages /opt/scr-pdf \
  && /opt/scr-pdf/bin/pip install --no-cache-dir reportlab==4.4.9
ENV PATH="/opt/scr-pdf/bin:$PATH"

COPY package.json ./
RUN npm install --omit=dev --ignore-scripts

COPY server.js ./server.js
COPY public ./public
COPY scripts ./scripts

RUN mkdir -p /app/data \
  && chown -R node:node /app

USER node
EXPOSE 4173

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["node", "server.js"]

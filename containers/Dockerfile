FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 coreutils git bash ripgrep \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/smallcode
ENV HOME=/tmp/home TMPDIR=/tmp PYTHONDONTWRITEBYTECODE=1
COPY containers/worker.js containers/

COPY containers/local-http.cjs containers/
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
ENV NODE_OPTIONS=--require=/opt/smallcode/containers/local-http.cjs
COPY bin/ bin/
COPY src/ src/
COPY agents/ agents/
COPY skills/ skills/
COPY bench/harness.js bench/dating.js bench/write-dating.js bench/repair-dating.js bench/
USER 1000:1000
ENTRYPOINT ["timeout","-k","5s","810s","node","containers/worker.js"]

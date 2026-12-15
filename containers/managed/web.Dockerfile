FROM smallcode-core:local
USER root
RUN apt-get update && apt-get install -y --no-install-recommends chromium=156.0.8078.149-1~deb12u1 && rm -rf /var/lib/apt/lists/*
RUN npm install --no-audit --no-fund --save-exact hono@5.0.3 playwright-core@1.66.0 wrangler@4.173.1
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
ENV WRANGLER_SEND_METRICS=false CI=1
COPY web.cjs ./
USER 1000:1000
ENTRYPOINT ["timeout","-k","1s","48s","node","web.cjs"]

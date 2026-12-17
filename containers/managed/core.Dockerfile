FROM node:22-bookworm-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070
RUN apt-get update && apt-get install -y --no-install-recommends python3=3.11.2-1+b1 python3-flask=2.2.2-3 python3-pytest=7.2.1-2 sqlite3=3.40.1-2+deb12u2 && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/managed
RUN npm install --ignore-scripts --no-audit --no-fund --save-exact hono@5.0.3
RUN apt-get update && apt-get install -y --no-install-recommends ruby ruby-minitest ruby-sinatra ruby-rack-test bats=1.8.2-1 && rm -rf /var/lib/apt/lists/*
RUN ln -s /usr/bin/python3 /usr/local/bin/python
ENV npm_config_fetch_retries=0 PIP_NO_INDEX=1
ENV HOME=/tmp/home PYTHONDONTWRITEBYTECODE=1 PYTEST_DISABLE_PLUGIN_AUTOLOAD=1
COPY runner.cjs inspect_source.py public_checks.py conftest.py ./
USER 1000:1000
ENTRYPOINT ["timeout","-k","1s","48s","node","runner.cjs"]

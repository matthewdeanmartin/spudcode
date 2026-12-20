FROM node:22-bookworm-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070
RUN apt-get update && apt-get install -y --no-install-recommends python3=3.11.2-1+b1 python3-flask=2.2.2-3 python3-pytest=7.2.1-2 sqlite3=3.40.1-2+deb12u2 && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/managed
RUN npm install --ignore-scripts --no-audit --no-fund --save-exact hono@5.0.3
RUN apt-get update && apt-get install -y --no-install-recommends ruby ruby-minitest ruby-sinatra ruby-rack-test bats=1.8.2-1 && rm -rf /var/lib/apt/lists/*
RUN ln -s /usr/bin/python3 /usr/local/bin/python
ENV npm_config_fetch_retries=0 PIP_NO_INDEX=1
ENV HOME=/tmp/home PYTHONDONTWRITEBYTECODE=1 PYTEST_DISABLE_PLUGIN_AUTOLOAD=1
COPY runner.cjs inspect_source.py public_checks.py conftest.py ./
ADD --checksum=sha256:08033320e979df3b20dba567c62f69c45e01df708b0f9c83912d7abd3e0801cd https://files.pythonhosted.org/packages/c3/56/edf942f7fdac5888094d9ffa303f12096f1a93eb46570bcf5f14c0c70880/ruff-0.11.12-py3-none-manylinux_2_17_x86_64.manylinux2014_x86_64.whl /tmp/ruff.whl
RUN python3 -m zipfile -e /tmp/ruff.whl /tmp/ruff && install -m 755 /tmp/ruff/*.data/scripts/ruff /usr/local/bin/ruff && rm -rf /tmp/ruff /tmp/ruff.whl
RUN apt-get update && apt-get install -y --no-install-recommends shellcheck=0.9.0-1 rubocop=1.39.0+dfsg-1 && rm -rf /var/lib/apt/lists/* && echo '{}' > /opt/managed/rubocop.yml
USER 1000:1000
ENTRYPOINT ["timeout","-k","1s","48s","node","runner.cjs"]

#!/bin/sh
set -eu
cd "$(dirname "$0")"
node=node
if [ -f portable.json ] && [ -x ./node ]; then node=./node; fi
if ! "$node" -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>22||major===22&&minor>=13?0:1)"; then
  echo 'Install Node.js 22.13 or newer with npm from https://nodejs.org/ and try again.'
  exit 1
fi
if [ -f portable.json ]; then exec "$node" scripts/portable.cjs; fi
exec "$node" scripts/start.cjs

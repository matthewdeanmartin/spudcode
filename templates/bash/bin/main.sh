#!/usr/bin/env bash
set -eu
source "$(dirname "$0")/../lib/app.sh"
greet "${1:-world}"

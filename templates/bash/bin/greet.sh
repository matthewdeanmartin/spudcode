#!/usr/bin/env bash
set -eu
source "$(dirname "$0")/../lib/greet.sh"
greet "${1:-world}"

#!/usr/bin/env sh
# Open the upstream GUI so credentials never appear in process arguments.
set -eu
if ! command -v veracrypt >/dev/null 2>&1; then
  echo 'Install official VeraCrypt first.' >&2
  exit 1
fi
exec veracrypt

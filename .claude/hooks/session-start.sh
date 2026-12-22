#!/bin/bash
# Installs dependencies when a Claude Code web session starts, so the first
# `npm run check:merge` does not pay for it. The container is cached after this
# hook, so later sessions skip it unless package.json has moved on since.
set -euo pipefail

# Local (CLI) sessions manage their own environment.
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0

cd "$CLAUDE_PROJECT_DIR"
npm ls --depth=0 >/dev/null 2>&1 || npm ci --no-audit --no-fund

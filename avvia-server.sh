#!/bin/sh
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null || { echo "Manca Node.js: scaricalo da https://nodejs.org e riprova."; exit 1; }
[ -d node_modules ] || npm install --omit=dev --no-fund --no-audit
exec node server/server.js

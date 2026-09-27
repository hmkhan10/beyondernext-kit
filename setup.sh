#!/usr/bin/env bash
# Bootstraps a fresh clone of the kit.
# Run it from apps/kit:  ./setup.sh
set -euo pipefail

cd "$(dirname "$0")"

# --- sanity checks -----------------------------------------------------
if ! command -v node >/dev/null 2>&1; then
  echo "node not found. Install Node 20+: https://nodejs.org" >&2
  exit 1
fi

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "Node 20+ required, you're on $(node -v). Next 15 will not build on this." >&2
  exit 1
fi

# --- env file ----------------------------------------------------------
# Never overwrite an existing .env.local. People keep real keys in there.
if [ -f .env.local ]; then
  echo ".env.local already exists — leaving it alone."
else
  cp .env.example .env.local
  echo "Created .env.local from .env.example."
  echo "Fill in at least the Supabase block before you run dev."
fi

# --- deps --------------------------------------------------------------
# The kit normally ships inside the monorepo. Install from the workspace
# root when there is one, so a nested apps/kit/node_modules never appears
# and the site workspace is installed alongside it. A copy of apps/kit on
# its own falls back to a plain install in the current directory.
if [ -f ../package.json ] && grep -q '"workspaces"' ../package.json; then
  echo "Installing workspaces from $(cd .. && pwd) …"
  (cd .. && npm install)
else
  npm install
fi

echo ""
echo "Done. Next steps:"
echo "  1. Edit .env.local (Supabase is the only hard requirement)"
echo "  2. npm run dev"
echo "  3. Open http://localhost:3000"

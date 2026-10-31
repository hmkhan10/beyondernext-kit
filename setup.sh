#!/usr/bin/env bash
# Bootstraps a fresh clone of the kit.
# Run it from the kit directory. In a delivered clone the kit is the repository
# root, so plain ./setup.sh works.
set -euo pipefail

cd "$(dirname "$0")"

# --- sanity checks -----------------------------------------------------
if ! command -v node >/dev/null 2>&1; then
  echo "node not found. Install Node 22+: https://nodejs.org" >&2
  exit 1
fi

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "Node 22+ required, you are on $(node -v)." >&2
  echo "@supabase/supabase-js already drops Node 20 and Next 16 requires 22." >&2
  exit 1
fi

# --- data stack --------------------------------------------------------
# The kit ships two client data layers, SWR and TanStack Query, so the README
# can show either. A clone only ever needs one. Pass --data=nextjs (SWR) or
# --data=tanstack and the unused library's files, provider, dependency entry
# and doc lines are removed before install runs, so the tree you end up with
# contains only the stack you picked.
#
#   ./setup.sh --data=tanstack
#   npm run setup -- --data=tanstack
DATA_STACK=""
for arg in "$@"; do
  case "$arg" in
    --data=*) DATA_STACK="${arg#--data=}" ;;
    *)
      echo "Unknown argument: $arg" >&2
      echo "Usage: ./setup.sh [--data=nextjs|--data=tanstack]" >&2
      exit 1
      ;;
  esac
done

if [ -n "$DATA_STACK" ]; then
  node scripts/select-data-stack.mjs "--data=$DATA_STACK"
  printf '\n'
fi

# --- env file ----------------------------------------------------------
# Never overwrite an existing .env.local. People keep real keys in there.
if [ -f .env.local ]; then
  echo ".env.local already exists, leaving it alone."
else
  cp .env.example .env.local
  echo "Created .env.local from .env.example."
fi

# A copy that still carries the shipped placeholders is worse than no file at
# all: the app boots, then fails on the first auth or data call. Say so now.
if grep -qE "YOUR-PROJECT\.supabase\.co|YOUR_ANON_KEY|YOUR_SERVICE_ROLE_KEY" .env.local; then
  printf '\n' >&2
  echo "WARNING: .env.local still has placeholder credentials." >&2
  echo "  Fill the Supabase block before 'npm run dev':" >&2
  echo "    NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY," >&2
  echo "    SUPABASE_SERVICE_ROLE_KEY" >&2
  echo "  Until then the app renders a red setup banner and auth calls fail." >&2
  printf '\n' >&2
fi

# Billing and email are optional, but a half-filled Stripe block is worse than
# an empty one: checkout starts and then fails in the browser. Say which block
# is incomplete instead.
if grep -qE "sk_test_\.\.\.|price_\.\.\." .env.local; then
  printf '\n' >&2
  echo "NOTE: Stripe is not configured yet (STRIPE_SECRET_KEY / STRIPE_PRICE_*)." >&2
  echo "  The Billing page shows 'Billing is not configured yet' until they are set." >&2
  echo "  Point a webhook at /api/webhooks/payment and set STRIPE_WEBHOOK_SECRET." >&2
  printf '\n' >&2
fi

if ! grep -qE "^RESEND_API_KEY=.+" .env.local; then
  printf '\n' >&2
  echo "NOTE: RESEND_API_KEY is empty, so queued email is never delivered." >&2
  echo "  Welcome mails and receipts stay in the email_outbox table until it is set." >&2
  printf '\n' >&2
fi

# --- deps --------------------------------------------------------------
# Two layouts have to work. Inside the authoring monorepo the kit sits under a
# workspace root, and installing from that root is what keeps a nested
# `node_modules` from appearing on top of the tree npm already resolved. In a
# delivered clone the kit is the whole repository, no parent manifest matches,
# and the install falls through to this directory: `npm ci` when a lockfile is
# here, otherwise `npm install`. Walk every parent directory rather than
# checking one level up, because npm/pnpm/turbo roots are not always the
# immediate parent. Prefer npm ci over npm install: ci reproduces the lockfile,
# install rewrites it, and two machines ended up with two trees.
ws=""
d="$(pwd)"
while [ "$d" != "/" ]; do
  if [ -f "$d/package.json" ] && grep -q '"workspaces"' "$d/package.json"; then
    ws="$d"
    break
  fi
  d="$(dirname "$d")"
done

if [ -n "$ws" ]; then
  echo "Installing workspaces from $ws"
  if [ -f "$ws/package-lock.json" ]; then
    (cd "$ws" && npm ci)
  else
    (cd "$ws" && npm install)
  fi
elif [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi

echo ""
echo "Done. Next steps:"
echo "  1. Edit .env.local (Supabase is the only hard requirement)"
echo "  2. npm run dev"
echo "  3. Open http://localhost:3000"

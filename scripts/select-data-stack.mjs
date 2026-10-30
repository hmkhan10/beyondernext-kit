#!/usr/bin/env node
/**
 * Turns a fresh clone of the kit into one data-fetching flavor.
 *
 *   node scripts/select-data-stack.mjs --data=nextjs
 *   node scripts/select-data-stack.mjs --data=tanstack
 *
 * The repo ships both client-fetch libraries so the README can show either.
 * A buyer only ever wants one, so this script deletes the other: its hook
 * file, its provider, its dependency entry, and the doc lines that describe
 * it. Nothing is left half-wired.
 *
 * The two hook files export the same `useDashboardStats` name and the same
 * return shape, which is what makes this a delete-and-rename job instead of a
 * rewrite of every component import.
 *
 * Runs from the kit directory, edits files in place, and never touches
 * .env.local or the database.
 */

import { readFileSync, writeFileSync, existsSync, rmSync, renameSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rel = (p) => join(KIT, p);

const SWR_HOOK = 'src/lib/hooks/use-dashboard-stats.ts';
const TANSTACK_HOOK = 'src/lib/hooks/use-dashboard-stats-tanstack.ts';
const QUERY_PROVIDER = 'src/components/providers/ReactQueryProvider.tsx';
const PROVIDERS = 'src/components/providers/AppProviders.tsx';
const STATS_PANEL = 'src/components/dashboard/stats-panel.tsx';
const PKG = 'package.json';
const README = 'README.md';
const RULES = '.cursorrules';

const HOOKS = {
  swr: 'src/lib/hooks/use-dashboard-stats.ts',
  tanstack: 'src/lib/hooks/use-dashboard-stats-tanstack.ts',
};

/** Exact strings this script depends on. If one moves, fail loudly. */
const PROVIDER_IMPORT =
  "import { ReactQueryProvider } from '@/components/providers/ReactQueryProvider';\n";
const PROVIDER_WRAP =
  '          {/* TanStack Query cache, for the hooks in\n' +
  '              src/lib/hooks/use-dashboard-stats-tanstack.ts. SWR stays the\n' +
  '              default in the dashboard panel; users can pick either per page. */}\n' +
  '          <ReactQueryProvider>{children}</ReactQueryProvider>';
const README_FETCH_START = '## Data fetching\n';
const RULES_FETCH_LINE = '- Client data fetching:';

const DOCS = {
  nextjs: {
    readme:
      '## Data fetching\n\n' +
      'Client-side fetching uses SWR. `useDashboardStats()` in\n' +
      '`src/lib/hooks/use-dashboard-stats.ts` reads `/api/dashboard/stats` with\n' +
      '`revalidateOnFocus: false` and `dedupingInterval: 5000`, through the shared\n' +
      '`src/lib/fetcher.ts`.\n\n' +
      'Server components should keep using Supabase directly, no client library needed.\n\n',
    rules:
      '- Client data fetching: SWR with `revalidateOnFocus: false` and `dedupingInterval: 5000`, through `src/lib/fetcher.ts`. TanStack Query is not installed in this flavor.\n',
    panelComment: 'Reads the cached stats endpoint with SWR,',
  },
  tanstack: {
    readme:
      '## Data fetching\n\n' +
      'Client-side fetching uses TanStack Query. `QueryClientProvider` is mounted in\n' +
      '`src/components/providers/ReactQueryProvider.tsx` and wrapped once by\n' +
      '`AppProviders`, with the client created lazily per session so no cache state\n' +
      'leaks between users during server rendering.\n\n' +
      'Use `useDashboardStats()` for the dashboard counts and `useApiQuery(key, url)`\n' +
      'for any other route. Defaults match the rest of the kit: no refetch on window\n' +
      'focus, 5s staleTime, one retry, all through `src/lib/fetcher.ts`.\n\n' +
      'Server components should keep using Supabase directly, no client library needed.\n\n',
    rules:
      '- Client data fetching: TanStack Query through `useApiQuery` and the typed hooks in `src/lib/hooks/`, with `refetchOnWindowFocus: false`, `staleTime: 5000` and one retry. SWR is not installed in this flavor.\n',
    panelComment: 'Reads the cached stats endpoint with TanStack Query,',
  },
};

function parseArgs(argv) {
  const flag = argv.find((a) => a.startsWith('--data='));
  if (!flag) {
    throw new Error(
      'usage: node scripts/select-data-stack.mjs --data=nextjs | --data=tanstack',
    );
  }
  const raw = flag.slice('--data='.length).trim().toLowerCase();
  const alias = { swr: 'nextjs', next: 'nextjs', nextjs: 'nextjs', tanstack: 'tanstack', query: 'tanstack' };
  const flavor = alias[raw];
  if (!flavor) {
    throw new Error(`unknown --data=${raw}, expected nextjs or tanstack`);
  }
  return flavor;
}

function read(path) {
  return readFileSync(rel(path), 'utf8');
}

/** Queue a single exact replacement, verified against the in-memory copy. */
function edit(ops, path, from, to) {
  ops.push({ path, kind: 'replace', from, to });
}

function removeFile(ops, path) {
  ops.push({ path, kind: 'rm' });
}

function rename(ops, from, to) {
  ops.push({ path: from, kind: 'rename', to });
}

function buildOps(flavor) {
  const ops = [];
  const docs = DOCS[flavor];

  if (flavor === 'nextjs') {
    removeFile(ops, TANSTACK_HOOK);
    removeFile(ops, QUERY_PROVIDER);
    edit(ops, PROVIDERS, PROVIDER_IMPORT, '');
    edit(ops, PROVIDERS, `${PROVIDER_WRAP}\n`, '          {children}\n');
    edit(ops, PKG, /"@tanstack\/react-query": "[^"]*",\n/, '');
  } else {
    removeFile(ops, SWR_HOOK);
    rename(ops, TANSTACK_HOOK, SWR_HOOK);
    edit(ops, PKG, /"swr": "[^"]*",\n/, '');
    edit(
      ops,
      STATS_PANEL,
      ' * Account counts for the dashboard. Reads the cached stats endpoint with SWR,',
      ` * Account counts for the dashboard. ${docs.panelComment}`,
    );
  }

  // Docs describe a library that no longer exists unless they are rewritten.
  ops.push({ path: README, kind: 'docs' });
  ops.push({ path: RULES, kind: 'docs' });

  return ops;
}

/**
 * Replaces a section (README) or a line (.cursorrules) whose body varies with
 * what the previous run left behind, so the script stays idempotent.
 */
function applySectionRewrite(contents, path, docs) {
  if (path === README) {
    const start = contents.indexOf(README_FETCH_START);
    if (start === -1) return contents;
    const end = contents.indexOf('\n## ', start + README_FETCH_START.length);
    const tail = end === -1 ? contents.length : end + 1;
    return `${contents.slice(0, start)}${docs.readme}${contents.slice(tail)}`;
  }
  const lines = contents.split('\n');
  const idx = lines.findIndex((l) => l.startsWith(RULES_FETCH_LINE));
  if (idx === -1) return contents;
  // The current rule wraps over two lines; consume any continuation.
  let last = idx;
  while (last + 1 < lines.length && lines[last + 1].startsWith('  ')) last += 1;
  lines.splice(idx, last - idx + 1, docs.rules.trimEnd());
  return lines.join('\n');
}

function apply(ops, flavor) {
  const docs = DOCS[flavor];
  const files = new Map();
  const load = (path) => {
    if (!files.has(path)) files.set(path, read(path));
    return files.get(path);
  };

  for (const op of ops) {
    if (op.kind === 'rm' || op.kind === 'rename') continue;
    let contents = load(op.path);

    if (op.path === README || op.path === RULES) {
      files.set(op.path, applySectionRewrite(contents, op.path, docs));
      continue;
    }

    if (op.from instanceof RegExp) {
      if (!op.from.test(contents)) continue; // dependency already absent
      contents = contents.replace(op.from, op.to);
    } else {
      if (!contents.includes(op.from)) {
        throw new Error(
          `${op.path}: expected text not found, the file has changed since this script was written:\n  ${op.from.slice(0, 70)}...`,
        );
      }
      contents = contents.replace(op.from, op.to);
    }
    files.set(op.path, contents);
  }

  for (const [path, contents] of files) writeFileSync(rel(path), contents);

  for (const op of ops) {
    if (op.kind === 'rm' && existsSync(rel(op.path))) rmSync(rel(op.path));
    if (op.kind === 'rename' && existsSync(rel(op.path))) {
      renameSync(rel(op.path), rel(op.to));
    }
  }
}

function validate(ops) {
  // The TanStack flavor deletes the SWR hook and renames its own file over
  // that path, so a pre-existing target is only a problem when this run does
  // not also delete it.
  const removed = new Set(ops.filter((o) => o.kind === 'rm').map((o) => o.path));

  for (const op of ops) {
    if ((op.kind === 'rm' || op.kind === 'rename') && !existsSync(rel(op.path))) {
      continue; // already pruned by an earlier run
    }
    if (op.kind === 'rename' && existsSync(rel(op.to)) && !removed.has(op.to)) {
      throw new Error(`${op.to} exists while ${op.path} also exists, clone looks mixed`);
    }
  }
}

const flavor = parseArgs(process.argv.slice(2));
const ops = buildOps(flavor);
validate(ops);
apply(ops, flavor);

const removed = flavor === 'nextjs' ? 'TanStack Query' : 'SWR';
const kept = flavor === 'nextjs' ? 'SWR' : 'TanStack Query';
console.log(`Data stack set to ${flavor}: keeping ${kept}, removed ${removed}.`);
console.log('Reinstall dependencies before the first run: npm install');

#!/usr/bin/env node
/**
 * Guards supabase/schema.sql against src/lib/supabase/types.ts drift.
 *
 * `npm run db:types` regenerates types from a live project, but it needs the
 * Supabase CLI and a reachable project, so it cannot run everywhere. This
 * check compares the two files directly: every table and every column that
 * exists in the schema must exist in the generated types, and vice versa.
 * That catches the failure that actually breaks builds, which is a column or
 * table added to one side and forgotten on the other.
 *
 * Run with: node scripts/check-db-types.mjs
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const schemaPath = join(root, 'supabase', 'schema.sql');
const typesPath = join(root, 'src', 'lib', 'supabase', 'types.ts');

const schema = readFileSync(schemaPath, 'utf8');
const types = readFileSync(typesPath, 'utf8');

/** Tables declared in the schema, with their columns, in file order. */
function parseSchema(sql) {
  const tables = new Map();
  const tableRe = /create table if not exists public\.(\w+)\s*\(([\s\S]*?)\n\);/g;

  let match;
  while ((match = tableRe.exec(sql)) !== null) {
    const [, name, body] = match;
    const columns = [];

    for (const rawLine of body.split('\n')) {
      const line = rawLine.trim();
      if (!line || line.startsWith('--')) continue;
      // Constraints are indented like columns, so anything starting with a
      // keyword is not a column.
      if (/^(primary|foreign|unique|check|constraint)\b/i.test(line)) continue;

      const column = line.match(/^([a-z_][a-z0-9_]*)\s+[a-z]/);
      if (column) columns.push(column[1]);
    }

    tables.set(name, columns);
  }

  return tables;
}

/** Tables and columns declared in the generated Row interfaces. */
function parseTypes(source) {
  const tables = new Map();
  const tablesBlock = source.match(/Tables:\s*\{([\s\S]*?)\n    \};/);

  if (!tablesBlock) return tables;

  const tableRe = /^ {6}(\w+): \{[\s\S]*?Row: \{([\s\S]*?)^ {8}\};/gm;
  let match;

  while ((match = tableRe.exec(tablesBlock[1])) !== null) {
    const [, name, body] = match;
    const columns = [];

    for (const line of body.split('\n')) {
      const column = line.match(/^\s{10}(\w+)[?]?:/);
      if (column) columns.push(column[1]);
    }

    tables.set(name, columns);
  }

  return tables;
}

const schemaTables = parseSchema(schema);
const typeTables = parseTypes(types);
const problems = [];

if (schemaTables.size === 0) {
  problems.push('No tables found in supabase/schema.sql.');
}

if (typeTables.size === 0) {
  problems.push('No tables found in src/lib/supabase/types.ts.');
}

for (const [table, columns] of schemaTables) {
  if (!typeTables.has(table)) {
    problems.push(`Table "${table}" is in schema.sql but not in types.ts.`);
    continue;
  }

  const typed = new Set(typeTables.get(table));

  for (const column of columns) {
    if (!typed.has(column)) {
      problems.push(`Column "${table}.${column}" is in schema.sql but not in types.ts.`);
    }
  }
}

for (const [table, columns] of typeTables) {
  if (!schemaTables.has(table)) {
    problems.push(`Table "${table}" is in types.ts but not in schema.sql.`);
    continue;
  }

  const declared = new Set(schemaTables.get(table));

  for (const column of columns) {
    if (!declared.has(column)) {
      problems.push(`Column "${table}.${column}" is in types.ts but not in schema.sql.`);
    }
  }
}

if (problems.length > 0) {
  console.error('Database types are out of sync with the schema:\n');
  for (const problem of problems) console.error(`  - ${problem}`);
  console.error('\nRun `npm run db:types` against a project that has the schema applied.');
  process.exit(1);
}

console.log(
  `Database types match the schema: ${schemaTables.size} tables, ` +
    `${[...schemaTables.values()].reduce((total, columns) => total + columns.length, 0)} columns.`
);

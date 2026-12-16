/**
 * Forward-only SQL migration runner for database/migrations/*.sql.
 *
 * Usage (from backend/):
 *   npm run db:migrate -- --dry-run                 # list pending files, touch nothing
 *   npm run db:migrate                              # apply pending files in name order
 *   npm run db:migrate -- --baseline 009_x.sql      # mark files up to (and incl.) that name as applied, no execution
 *
 * Connection: MIGRATION_DATABASE_URL, else DATABASE_URL (see backend/.env.example).
 * Each file runs in its own transaction; the first error rolls that file back and stops the run.
 * Applied files are tracked in public.schema_migrations(filename, applied_at), the same table the
 * SQL files write to themselves. Files already recorded are skipped, so re-running is safe.
 *
 * The existing files wrap themselves in a top-level `BEGIN;` ... `COMMIT;`. Those two lines are removed
 * before execution so the runner's transaction owns commit/rollback (PL/pgSQL `BEGIN` blocks have no
 * trailing `;` on the same line and are untouched).
 *
 * Baseline schema: a brand-new database must first receive database/exports/kiyaku_db.sql via psql
 * (migrations start at 003 and assume those 23 tables). See docs/DEPLOY.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  assertAllowedMigrationTarget,
  buildClientConfig,
  describeTarget,
  resolveConnectionString,
} from './lib/db-connection.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_MIGRATIONS_DIR = path.resolve(__dirname, '../../database/migrations');

const ENSURE_TABLE_SQL = `CREATE TABLE IF NOT EXISTS public.schema_migrations (
  filename VARCHAR(255) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;
const RECORD_SQL = `INSERT INTO public.schema_migrations (filename) VALUES ($1) ON CONFLICT (filename) DO NOTHING`;

export function parseArgs(argv) {
  const args = { dryRun: false, baseline: null, dir: DEFAULT_MIGRATIONS_DIR };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') {
      args.dryRun = true;
    } else if (arg === '--baseline') {
      const value = argv[++i];
      if (!value || value.startsWith('--')) throw new Error('--baseline requires a migration file name');
      args.baseline = value;
    } else if (arg === '--dir') {
      if (!argv[i + 1]) throw new Error('--dir requires a path');
      args.dir = path.resolve(argv[++i]);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (args.dryRun && args.baseline) throw new Error('--dry-run and --baseline cannot be combined');
  return args;
}

/** Sorted *.sql file names (plain code-unit order, so zero-padded numeric prefixes sort correctly). */
export function listMigrationFiles(dir, fsImpl = fs) {
  return fsImpl
    .readdirSync(dir)
    .filter((name) => name.toLowerCase().endsWith('.sql'))
    .sort();
}

/** Remove the file's own top-level BEGIN;/COMMIT; lines (whole line, with semicolon). */
export function stripOuterTransaction(sql) {
  return sql
    .split(/\r?\n/)
    .filter((line) => !/^\s*(BEGIN|COMMIT)\s*;\s*(--.*)?$/i.test(line))
    .join('\n');
}

export class MigrationError extends Error {
  constructor(filename, cause) {
    super(`Migration ${filename} failed: ${cause.message}`);
    this.name = 'MigrationError';
    this.filename = filename;
    this.cause = cause;
  }
}

async function getAppliedReadOnly(client, log = console.log) {
  const { rows: tableRows } = await client.query(
    "SELECT to_regclass('public.schema_migrations') AS tbl"
  );
  if (!tableRows[0]?.tbl) {
    log('info     public.schema_migrations does not exist yet (all migrations are pending).');
    return new Set();
  }
  const { rows } = await client.query('SELECT filename FROM public.schema_migrations');
  return new Set(rows.map((r) => r.filename));
}

async function getAppliedOrCreate(client) {
  await client.query(ENSURE_TABLE_SQL);
  const { rows } = await client.query('SELECT filename FROM public.schema_migrations');
  return new Set(rows.map((r) => r.filename));
}

/**
 * Apply pending migrations.
 * @param {{ client: { query: Function }, dir?: string, dryRun?: boolean, log?: (m: string) => void, fsImpl?: typeof fs }} opts
 * @returns {Promise<{ pending: string[], applied: string[], skipped: string[] }>}
 */
export async function runMigrations({ client, dir = DEFAULT_MIGRATIONS_DIR, dryRun = false, log = console.log, fsImpl = fs }) {
  const files = listMigrationFiles(dir, fsImpl);
  const done = dryRun ? await getAppliedReadOnly(client, log) : await getAppliedOrCreate(client);
  const skipped = files.filter((f) => done.has(f));
  const pending = files.filter((f) => !done.has(f));

  skipped.forEach((f) => log(`skip     ${f} (already recorded)`));
  if (dryRun) {
    pending.forEach((f) => log(`pending  ${f}`));
    log(`Dry run: ${pending.length} file(s) would run, ${skipped.length} already applied. Nothing was executed.`);
    return { pending, applied: [], skipped };
  }

  const applied = [];
  for (const filename of pending) {
    const sql = stripOuterTransaction(fsImpl.readFileSync(path.join(dir, filename), 'utf8'));
    log(`apply    ${filename}`);
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query(RECORD_SQL, [filename]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw new MigrationError(filename, err);
    }
    applied.push(filename);
  }
  log(`Done: ${applied.length} applied, ${skipped.length} skipped.`);
  return { pending, applied, skipped };
}

/**
 * Record every file up to and including `upTo` as applied without executing it.
 */
export async function baselineMigrations({ client, upTo, dir = DEFAULT_MIGRATIONS_DIR, log = console.log, fsImpl = fs }) {
  const files = listMigrationFiles(dir, fsImpl);
  if (!files.includes(upTo)) {
    throw new Error(`--baseline file not found in ${dir}: ${upTo}`);
  }
  const targets = files.filter((f) => f <= upTo);
  await getAppliedOrCreate(client);
  try {
    await client.query('BEGIN');
    for (const filename of targets) {
      await client.query(RECORD_SQL, [filename]);
      log(`baseline ${filename}`);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  }
  log(`Baselined ${targets.length} file(s) without executing them.`);
  return targets;
}

export async function main(argv = process.argv.slice(2), env = process.env) {
  const args = parseArgs(argv);
  const connectionString = resolveConnectionString(env, { allowDatabaseUrlFallback: false });
  if (!connectionString) {
    throw new Error('MIGRATION_DATABASE_URL is required (fallback to DATABASE_URL is disabled for safety).');
  }
  const target = assertAllowedMigrationTarget(connectionString);
  const config = buildClientConfig(connectionString, env);
  const { default: pg } = await import('pg');
  const client = new pg.Client(config);
  console.log(`Target: ${describeTarget(config)} [project:${target.projectRef}]${args.dryRun ? ' (dry run)' : ''}`);
  await client.connect();
  try {
    if (args.baseline) {
      await baselineMigrations({ client, upTo: args.baseline, dir: args.dir });
    } else {
      await runMigrations({ client, dir: args.dir, dryRun: args.dryRun });
    }
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { default: dotenv } = await import('dotenv');
  dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });
  main().catch((err) => {
    console.error(`ERROR ${err.message}`);
    process.exit(1);
  });
}

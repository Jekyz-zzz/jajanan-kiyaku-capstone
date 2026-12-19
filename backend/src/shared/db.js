import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { env } from './env.js';
import { logger } from './logger.js';

const { Pool } = pg;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');
const defaultCaPath = path.resolve(backendRoot, 'certs/prod-ca-2021.crt');

function resolveCaCertificate(hostname, sslMode) {
  const configuredPath = env.DB_SSL_CA_PATH
    ? path.resolve(backendRoot, env.DB_SSL_CA_PATH)
    : null;
  const isSupabaseHost =
    typeof hostname === 'string' &&
    (hostname.endsWith('.supabase.co') || hostname.endsWith('.supabase.com'));
  const wantsSsl = Boolean(sslMode && sslMode !== 'disable') || isSupabaseHost;

  if (!configuredPath && !env.DB_SSL_CA_PEM && !wantsSsl) {
    return undefined;
  }

  if (env.DB_SSL_CA_PEM) {
    return { rejectUnauthorized: true, ca: env.DB_SSL_CA_PEM.replace(/\\n/g, '\n') };
  }

  const caPath = configuredPath ?? (fs.existsSync(defaultCaPath) ? defaultCaPath : null);
  if (caPath && fs.existsSync(caPath)) {
    return {
      rejectUnauthorized: true,
      ca: fs.readFileSync(caPath, 'utf8'),
    };
  }

  return wantsSsl ? { rejectUnauthorized: true } : undefined;
}

function buildPoolConfig() {
  if (env.DATABASE_URL) {
    const parsedUrl = new URL(env.DATABASE_URL);
    const sslMode = parsedUrl.searchParams.get('sslmode');
    const ssl = resolveCaCertificate(parsedUrl.hostname, sslMode);

    return {
      host: parsedUrl.hostname,
      port: parsedUrl.port ? Number(parsedUrl.port) : 5432,
      user: decodeURIComponent(parsedUrl.username),
      password: decodeURIComponent(parsedUrl.password),
      database: decodeURIComponent(parsedUrl.pathname.replace(/^\//, '')),
      ...(ssl ? { ssl } : {}),
    };
  }

  const ssl = resolveCaCertificate(env.PGHOST, process.env.PGSSLMODE);
  return {
    host: env.PGHOST,
    port: env.PGPORT,
    user: env.PGUSER,
    password: env.PGPASSWORD,
    database: env.PGDATABASE,
    ...(ssl ? { ssl } : {}),
  };
}

export const pool = new Pool({
  ...buildPoolConfig(),
  max: env.DB_POOL_MAX,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

pool.on('error', (err) => {
  logger.error({ err }, 'Unexpected PostgreSQL idle client error');
});

/**
 * Execute a parameterized SQL query against the PostgreSQL pool.
 * @param {string} text
 * @param {unknown[]} [params]
 */
export function query(text, params = []) {
  return pool.query(text, params);
}

/**
 * Verify database connectivity for readiness probe.
 */
export async function checkDbConnection() {
  await pool.query('SELECT 1');
}

/**
 * Fetch the currently open cash session, if any.
 */
export async function findOpenCashSession() {
  const { rows } = await pool.query(
    `SELECT id, opened_by AS "openedBy", opening_cash AS "openingCash",
            status, opened_at AS "openedAt"
     FROM cash_sessions
     WHERE status = 'open'
     ORDER BY opened_at DESC
     LIMIT 1`
  );
  return rows[0] ?? null;
}

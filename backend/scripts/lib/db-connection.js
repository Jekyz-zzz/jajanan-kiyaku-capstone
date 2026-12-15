/**
 * Shared connection helper for CLI scripts (migrate, seed-master).
 * Pure functions: no pool is created at import time and no .env is read here.
 */
import fs from 'node:fs';

function isSupabaseHost(hostname) {
  return hostname.endsWith('.supabase.co') || hostname.endsWith('.supabase.com');
}

/**
 * Pick the connection string. MIGRATION_DATABASE_URL (owner/migration role) wins over DATABASE_URL (runtime role).
 * @param {Record<string, string | undefined>} env
 */
export function resolveConnectionString(env) {
  return env.MIGRATION_DATABASE_URL?.trim() || env.DATABASE_URL?.trim() || null;
}

/**
 * Build a node-postgres client config. The URL is parsed manually so that a `?sslmode=` query
 * parameter cannot silently override the SSL options chosen here.
 * SSL is enabled for Supabase hosts, for sslmode != disable, or when DB_SSL=true.
 * CA comes from DB_SSL_CA_PEM (PEM text) or DB_SSL_CA_PATH (file); without a CA the system store is used.
 * @param {string} connectionString
 * @param {Record<string, string | undefined>} env
 * @param {{ readFile?: (p: string) => string }} [deps]
 */
export function buildClientConfig(connectionString, env, deps = {}) {
  const readFile = deps.readFile ?? ((p) => fs.readFileSync(p, 'utf8'));
  const url = new URL(connectionString);
  const sslMode = url.searchParams.get('sslmode');
  const wantsSsl =
    isSupabaseHost(url.hostname) ||
    (sslMode !== null && sslMode !== 'disable') ||
    env.DB_SSL === 'true';

  const config = {
    host: url.hostname,
    port: url.port ? Number(url.port) : 5432,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.replace(/^\//, '')),
  };

  if (wantsSsl && sslMode !== 'disable') {
    const rawPem = env.DB_SSL_CA_PEM?.trim();
    const ca = rawPem ? rawPem.replace(/\\n/g, '\n') : (env.DB_SSL_CA_PATH ? readFile(env.DB_SSL_CA_PATH) : undefined);
    config.ssl = ca ? { rejectUnauthorized: true, ca } : { rejectUnauthorized: true };
  }
  return config;
}

/** Host + database only (never user/password) for log lines. */
export function describeTarget(config) {
  return `${config.host}:${config.port}/${config.database}`;
}

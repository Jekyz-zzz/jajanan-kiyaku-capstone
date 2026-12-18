/**
 * Shared connection helper for CLI scripts (migrate, seed-master).
 * Pure functions: no pool is created at import time and no .env is read here.
 */
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_CA_PATH = path.resolve(__dirname, '../../certs/prod-ca-2021.crt');
export const ALLOWED_TESTING_PROJECT_REFS = Object.freeze(['tqbxzncfpikhkvbvuytj']);
export const BLOCKED_PRODUCTION_PROJECT_REFS = Object.freeze(['ewkbkekynityjhgsjubr']);

const ALLOWED_POSTGRES_PROTOCOLS = new Set(['postgres:', 'postgresql:']);
const SUPABASE_POOLER_HOST_RE = /^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/i;
const SUPABASE_DIRECT_HOST_RE = /^db\.([a-z0-9]{20})\.supabase\.co$/i;
const POOLER_USERNAME_RE = /^[a-z0-9_]+\.([a-z0-9]{20})$/i;

function normalizeHostname(hostname) {
  return String(hostname || '').replace(/^\[|\]$/g, '').toLowerCase();
}

function isSupabaseHost(hostname) {
  const host = normalizeHostname(hostname);
  return SUPABASE_POOLER_HOST_RE.test(host) || SUPABASE_DIRECT_HOST_RE.test(host);
}

/**
 * Pick the connection string.
 * By default requires MIGRATION_DATABASE_URL explicitly (no silent fallback to DATABASE_URL).
 * @param {Record<string, string | undefined>} env
 * @param {{ allowDatabaseUrlFallback?: boolean }} [opts]
 */
export function resolveConnectionString(env, { allowDatabaseUrlFallback = false } = {}) {
  const migrationUrl = env.MIGRATION_DATABASE_URL?.trim();
  if (migrationUrl) return migrationUrl;
  if (allowDatabaseUrlFallback) {
    return env.DATABASE_URL?.trim() || null;
  }
  return null;
}

/**
 * Extract Supabase project reference ONLY after strict hostname validation:
 * - Direct DB: `^db\.([a-z0-9]{20})\.supabase\.co$` (projectRef from hostname)
 * - Supavisor pooler: `^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$` (projectRef from `<role>.<projectRef>`)
 * Returns null for non-Supabase, IP literal, malformed, or ambiguous hosts.
 * @param {URL} url
 */
export function extractSupabaseProjectRef(url) {
  const host = normalizeHostname(url.hostname);
  if (!host || net.isIP(host) !== 0) {
    return null;
  }

  const directMatch = host.match(SUPABASE_DIRECT_HOST_RE);
  if (directMatch) {
    return directMatch[1].toLowerCase();
  }

  if (SUPABASE_POOLER_HOST_RE.test(host)) {
    const user = decodeURIComponent(url.username || '');
    const userMatch = user.match(POOLER_USERNAME_RE);
    if (!userMatch) {
      return null;
    }
    return userMatch[1].toLowerCase();
  }

  return null;
}

/**
 * Fail-closed validation of migration target before opening any socket.
 * Never prints or embeds the raw connection string or credentials in errors.
 * @param {string} connectionString
 * @param {{ allowedProjectRefs?: readonly string[], blockedProjectRefs?: readonly string[] }} [opts]
 * @returns {{ projectRef: string, host: string, database: string }}
 */
export function assertAllowedMigrationTarget(
  connectionString,
  {
    allowedProjectRefs = ALLOWED_TESTING_PROJECT_REFS,
    blockedProjectRefs = BLOCKED_PRODUCTION_PROJECT_REFS,
  } = {}
) {
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error('Invalid MIGRATION_DATABASE_URL format.');
  }

  if (!ALLOWED_POSTGRES_PROTOCOLS.has(url.protocol)) {
    throw new Error('Unsupported MIGRATION_DATABASE_URL protocol: expected postgres:// or postgresql://.');
  }

  if (!url.hostname || !url.username) {
    throw new Error('MIGRATION_DATABASE_URL must include hostname and username.');
  }

  const projectRef = extractSupabaseProjectRef(url);
  if (!projectRef) {
    throw new Error('Target Supabase hostname or project ref could not be strictly verified.');
  }

  if (blockedProjectRefs.includes(projectRef)) {
    throw new Error(`Refusing migration connection: production project (${projectRef}) is blocked.`);
  }

  if (!allowedProjectRefs.includes(projectRef)) {
    throw new Error(`Refusing migration connection: project (${projectRef}) is not in the allowed testing allowlist.`);
  }

  return {
    projectRef,
    host: url.hostname,
    database: decodeURIComponent(url.pathname.replace(/^\//, '')),
  };
}

/**
 * Build a node-postgres client config. The URL is parsed manually so that a `?sslmode=` query
 * parameter cannot silently override the SSL options chosen here.
 * SSL is enabled for Supabase hosts, for sslmode != disable, or when DB_SSL=true.
 * CA comes from DB_SSL_CA_PEM, DB_SSL_CA_PATH, or default `backend/certs/prod-ca-2021.crt`.
 * @param {string} connectionString
 * @param {Record<string, string | undefined>} env
 * @param {{ readFile?: (p: string) => string, existsSync?: (p: string) => boolean, defaultCaPath?: string }} [deps]
 */
export function buildClientConfig(connectionString, env, deps = {}) {
  const readFile = deps.readFile ?? ((p) => fs.readFileSync(p, 'utf8'));
  const existsSync = deps.existsSync ?? fs.existsSync;
  const defaultCaPath = deps.defaultCaPath ?? DEFAULT_CA_PATH;
  const url = new URL(connectionString);
  const sslMode = url.searchParams.get('sslmode');
  const supabase = isSupabaseHost(url.hostname);
  const wantsSsl = supabase || (sslMode !== null && sslMode !== 'disable') || env.DB_SSL === 'true';

  const config = {
    host: url.hostname,
    port: url.port ? Number(url.port) : 5432,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.replace(/^\//, '')),
  };

  if (wantsSsl && (supabase || sslMode !== 'disable')) {
    const rawPem = env.DB_SSL_CA_PEM?.trim();
    let ca;

    if (rawPem) {
      ca = rawPem.replace(/\\n/g, '\n');
      if (!ca.includes('BEGIN CERTIFICATE')) {
        throw new Error('Invalid DB_SSL_CA_PEM: expected PEM certificate block.');
      }
    } else if (env.DB_SSL_CA_PATH?.trim()) {
      const caPath = path.resolve(path.dirname(defaultCaPath), '..', env.DB_SSL_CA_PATH.trim());
      if (!existsSync(caPath)) {
        throw new Error('Configured DB_SSL_CA_PATH certificate file does not exist.');
      }
      ca = readFile(caPath);
      if (!ca || !ca.includes('BEGIN CERTIFICATE')) {
        throw new Error('Invalid certificate file at DB_SSL_CA_PATH.');
      }
    } else if (existsSync(defaultCaPath)) {
      ca = readFile(defaultCaPath);
      if (!ca || !ca.includes('BEGIN CERTIFICATE')) {
        throw new Error('Invalid default TLS CA certificate.');
      }
    } else if (supabase) {
      throw new Error(
        'TLS CA certificate is required for Supabase connections (set DB_SSL_CA_PATH, DB_SSL_CA_PEM, or provide certs/prod-ca-2021.crt).'
      );
    }

    config.ssl = ca ? { rejectUnauthorized: true, ca } : { rejectUnauthorized: true };
  }
  return config;
}

/** Host + database only (never user/password) for log lines. */
export function describeTarget(config) {
  return `${config.host}:${config.port}/${config.database}`;
}

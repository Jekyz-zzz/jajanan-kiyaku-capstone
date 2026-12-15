import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { baselineMigrations, listMigrationFiles, MigrationError, parseArgs, runMigrations, stripOuterTransaction } from '../migrate.js';
import { buildClientConfig, resolveConnectionString } from '../lib/db-connection.js';

/** Fake pg client: records statements, emulates schema_migrations, can fail on a marker. */
function createFakeClient({ recorded = [], failOn = null } = {}) {
  const recordedSet = new Set(recorded);
  const log = [];
  return {
    log,
    recorded: recordedSet,
    async query(sql, params) {
      log.push(sql.trim().split('\n')[0].slice(0, 60));
      if (/FROM public\.schema_migrations/.test(sql)) return { rows: [...recordedSet].map((filename) => ({ filename })) };
      if (/INSERT INTO public\.schema_migrations/.test(sql)) {
        recordedSet.add(params[0]);
        return { rows: [] };
      }
      if (failOn && sql.includes(failOn)) throw new Error('boom: relation does not exist');
      return { rows: [] };
    },
  };
}

let dir;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mig-'));
  fs.writeFileSync(path.join(dir, '010_b.sql'), 'BEGIN;\nSELECT 10;\nCOMMIT;\n');
  fs.writeFileSync(path.join(dir, '003_a.sql'), 'BEGIN;\nSELECT 3;\nCOMMIT;\n');
  fs.writeFileSync(path.join(dir, '004_c.sql'), 'SELECT 4;\n');
  fs.writeFileSync(path.join(dir, 'README.md'), 'ignore me');
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('migrate helpers', () => {
  it('sorts only .sql files by name', () => {
    expect(listMigrationFiles(dir)).toEqual(['003_a.sql', '004_c.sql', '010_b.sql']);
  });

  it('strips only whole-line BEGIN;/COMMIT; and keeps PL/pgSQL BEGIN', () => {
    const out = stripOuterTransaction('BEGIN;\nDO $$\nBEGIN\n  PERFORM 1;\nEND $$;\nCOMMIT;');
    expect(out).toContain('DO $$\nBEGIN\n  PERFORM 1;');
    expect(out).not.toMatch(/^BEGIN;$/m);
    expect(out).not.toMatch(/COMMIT;/);
  });

  it('parses CLI arguments', () => {
    expect(parseArgs(['--dry-run']).dryRun).toBe(true);
    expect(parseArgs(['--baseline', '009_x.sql']).baseline).toBe('009_x.sql');
    expect(() => parseArgs(['--baseline'])).toThrow(/requires/);
    expect(() => parseArgs(['--nope'])).toThrow(/Unknown/);
    expect(() => parseArgs(['--dry-run', '--baseline', 'a.sql'])).toThrow(/cannot be combined/);
  });
});

describe('runMigrations', () => {
  it('dry-run lists pending files and executes none', async () => {
    const client = createFakeClient({ recorded: ['003_a.sql'] });
    const out = [];
    const res = await runMigrations({ client, dir, dryRun: true, log: (m) => out.push(m) });
    expect(res.pending).toEqual(['004_c.sql', '010_b.sql']);
    expect(client.log.some((l) => /^BEGIN|^SELECT [0-9]/.test(l))).toBe(false);
    expect(out.join('\n')).toContain('pending  004_c.sql');
  });

  it('applies pending files in order, each in its own transaction, and records them', async () => {
    const client = createFakeClient({ recorded: ['003_a.sql'] });
    const res = await runMigrations({ client, dir, log: () => {} });
    expect(res.applied).toEqual(['004_c.sql', '010_b.sql']);
    expect(client.recorded.has('010_b.sql')).toBe(true);
    expect(client.log.filter((l) => l === 'BEGIN')).toHaveLength(2);
    expect(client.log.filter((l) => l === 'COMMIT')).toHaveLength(2);
  });

  it('is safe to re-run: everything recorded means nothing executes', async () => {
    const client = createFakeClient({ recorded: ['003_a.sql', '004_c.sql', '010_b.sql'] });
    const res = await runMigrations({ client, dir, log: () => {} });
    expect(res.applied).toEqual([]);
    expect(client.log).not.toContain('BEGIN');
  });

  it('stops at the first error, rolls back, names the file, and leaves later files untouched', async () => {
    const client = createFakeClient({ failOn: 'SELECT 4;' });
    const err = await runMigrations({ client, dir, log: () => {} }).catch((e) => e);
    expect(err).toBeInstanceOf(MigrationError);
    expect(err.message).toContain('004_c.sql');
    expect(err.message).toContain('boom');
    expect(client.log).toContain('ROLLBACK');
    expect(client.recorded.has('003_a.sql')).toBe(true);
    expect(client.recorded.has('004_c.sql')).toBe(false);
    expect(client.recorded.has('010_b.sql')).toBe(false);
  });
});

describe('baselineMigrations', () => {
  it('records files up to and including the named one without executing them', async () => {
    const client = createFakeClient();
    const res = await baselineMigrations({ client, upTo: '004_c.sql', dir, log: () => {} });
    expect(res).toEqual(['003_a.sql', '004_c.sql']);
    expect(client.log.some((l) => /^SELECT [0-9]/.test(l))).toBe(false);
    expect(client.recorded.has('010_b.sql')).toBe(false);
  });

  it('rejects an unknown file name', async () => {
    await expect(baselineMigrations({ client: createFakeClient(), upTo: 'nope.sql', dir, log: () => {} })).rejects.toThrow(/not found/);
  });
});

describe('db-connection', () => {
  it('prefers MIGRATION_DATABASE_URL over DATABASE_URL', () => {
    expect(resolveConnectionString({ MIGRATION_DATABASE_URL: 'a', DATABASE_URL: 'b' })).toBe('a');
    expect(resolveConnectionString({ DATABASE_URL: 'b' })).toBe('b');
    expect(resolveConnectionString({})).toBeNull();
  });

  it('enables verified SSL for Supabase hosts and ignores URL sslmode override', () => {
    const cfg = buildClientConfig('postgres://u%40x:p%23w@aws-1.pooler.supabase.com:5432/postgres?sslmode=require', {});
    expect(cfg).toMatchObject({ host: 'aws-1.pooler.supabase.com', port: 5432, user: 'u@x', password: 'p#w', database: 'postgres' });
    expect(cfg.ssl).toEqual({ rejectUnauthorized: true });
  });

  it('uses CA from DB_SSL_CA_PEM (normalizing escaped \\n) and leaves localhost without SSL', () => {
    const withCa = buildClientConfig('postgres://u:p@db.x.supabase.co:5432/postgres', {
      DB_SSL_CA_PEM: '-----BEGIN CERTIFICATE-----\\nABC\\n-----END CERTIFICATE-----',
    });
    expect(withCa.ssl).toEqual({
      rejectUnauthorized: true,
      ca: '-----BEGIN CERTIFICATE-----\nABC\n-----END CERTIFICATE-----',
    });
    expect(buildClientConfig('postgres://u:p@localhost:5432/kiyaku_db', {}).ssl).toBeUndefined();
  });
});

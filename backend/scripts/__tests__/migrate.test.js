import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  baselineMigrations,
  listMigrationFiles,
  main as migrateMain,
  MigrationError,
  parseArgs,
  runMigrations,
  stripOuterTransaction,
} from '../migrate.js';
import {
  assertAllowedMigrationTarget,
  buildClientConfig,
  resolveConnectionString,
} from '../lib/db-connection.js';

/** Fake pg client: records statements, emulates schema_migrations & to_regclass. */
function createFakeClient({ recorded = [], hasTable = true, failOn = null } = {}) {
  const recordedSet = new Set(recorded);
  const log = [];
  let tableExists = hasTable;
  return {
    log,
    recorded: recordedSet,
    async query(sql, params) {
      log.push(sql.trim().split('\n')[0].slice(0, 80));
      if (/to_regclass\('public\.schema_migrations'\)/.test(sql)) {
        return { rows: [{ tbl: tableExists ? 'schema_migrations' : null }] };
      }
      if (/CREATE TABLE IF NOT EXISTS public\.schema_migrations/.test(sql)) {
        tableExists = true;
        return { rows: [] };
      }
      if (/FROM public\.schema_migrations/.test(sql)) {
        if (!tableExists) throw new Error('relation "public.schema_migrations" does not exist');
        return { rows: [...recordedSet].map((filename) => ({ filename })) };
      }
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
  it('dry-run lists pending files without CREATE TABLE or any write SQL', async () => {
    const client = createFakeClient({ recorded: ['003_a.sql'], hasTable: true });
    const out = [];
    const res = await runMigrations({ client, dir, dryRun: true, log: (m) => out.push(m) });
    expect(res.pending).toEqual(['004_c.sql', '010_b.sql']);
    expect(res.applied).toEqual([]);
    expect(client.log.some((l) => /CREATE TABLE|INSERT|UPDATE|DELETE|^BEGIN|^COMMIT|^SELECT [0-9]/i.test(l))).toBe(false);
    expect(out.join('\n')).toContain('pending  004_c.sql');
  });

  it('dry-run handles missing schema_migrations safely without creating table or crashing', async () => {
    const client = createFakeClient({ hasTable: false });
    const out = [];
    const res = await runMigrations({ client, dir, dryRun: true, log: (m) => out.push(m) });
    expect(res.pending).toEqual(['003_a.sql', '004_c.sql', '010_b.sql']);
    expect(res.skipped).toEqual([]);
    expect(client.log.some((l) => /CREATE TABLE|INSERT|UPDATE|DELETE|^BEGIN|^COMMIT/i.test(l))).toBe(false);
    expect(out.join('\n')).toContain('schema_migrations does not exist yet');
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

describe('db-connection & target allowlist', () => {
  it('requires MIGRATION_DATABASE_URL explicitly and refuses silent DATABASE_URL fallback', async () => {
    expect(resolveConnectionString({ MIGRATION_DATABASE_URL: 'a', DATABASE_URL: 'b' })).toBe('a');
    expect(resolveConnectionString({ DATABASE_URL: 'b' })).toBeNull();
    expect(resolveConnectionString({})).toBeNull();

    await expect(
      migrateMain(['--dry-run'], { DATABASE_URL: 'postgres://u:secretpw@aws-1.pooler.supabase.com:5432/postgres' })
    ).rejects.toThrow(/MIGRATION_DATABASE_URL is required/);
  });

  it('allows verified testing project ref (pooler or direct) and blocks production/unknown/ambiguous targets without leaking credentials', async () => {
    const allowedPooler = assertAllowedMigrationTarget(
      'postgres://postgres.tqbxzncfpikhkvbvuytj:supersecret@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres'
    );
    expect(allowedPooler.projectRef).toBe('tqbxzncfpikhkvbvuytj');

    const allowedDirect = assertAllowedMigrationTarget(
      'postgres://postgres:supersecret@db.tqbxzncfpikhkvbvuytj.supabase.co:5432/postgres'
    );
    expect(allowedDirect.projectRef).toBe('tqbxzncfpikhkvbvuytj');

    const prodUrl = 'postgres://postgres.ewkbkekynityjhgsjubr:prodsecret123@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres';
    await expect(migrateMain(['--dry-run'], { MIGRATION_DATABASE_URL: prodUrl })).rejects.toThrow(/production project.*blocked/);
    try {
      assertAllowedMigrationTarget(prodUrl);
    } catch (err) {
      expect(err.message).not.toContain('prodsecret123');
      expect(err.message).not.toContain('postgres://');
    }

    const unknownUrl = 'postgres://postgres.abcdefghij1234567890:secret999@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres';
    expect(() => assertAllowedMigrationTarget(unknownUrl)).toThrow(/not in the allowed testing allowlist/);

    const ambiguousUrl = 'postgres://postgres:secret999@localhost:5432/postgres';
    expect(() => assertAllowedMigrationTarget(ambiguousUrl)).toThrow(/could not be strictly verified/);
  });

  it('rejects all adversarial non-Supabase, IP literal, spoofed-suffix, malformed, and unsupported protocol targets even with testing username', () => {
    const adversarialUrls = [
      'postgres://postgres.tqbxzncfpikhkvbvuytj:secret@evil.example.com:5432/postgres',
      'postgres://postgres.tqbxzncfpikhkvbvuytj:secret@127.0.0.1:5432/postgres',
      'postgres://postgres.tqbxzncfpikhkvbvuytj:secret@[::1]:5432/postgres',
      'postgres://postgres.tqbxzncfpikhkvbvuytj:secret@fake.supabase.co.evil.com:5432/postgres',
      'postgres://postgres.tqbxzncfpikhkvbvuytj:secret@db.tqbxzncfpikhkvbvuytj.supabase.co.evil.com:5432/postgres',
      'postgres://postgres.tqbxzncfpikhkvbvuytj:secret@notdb.tqbxzncfpikhkvbvuytj.supabase.co:5432/postgres',
      'postgres://postgres.tqbxzncfpikhkvbvuytj:secret@custom.pooler.supabase.com:5432/postgres',
      'postgres://postgres:secret@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres',
      'postgres://postgres.ewkbkekynityjhgsjubr:secret@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres',
      'postgres://postgres:secret@db.ewkbkekynityjhgsjubr.supabase.co:5432/postgres',
      'postgres://postgres:secret@db.abcdefghij1234567890.supabase.co:5432/postgres',
      'http://postgres.tqbxzncfpikhkvbvuytj:secret@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres',
      'not-a-valid-url',
    ];

    for (const url of adversarialUrls) {
      expect(() => assertAllowedMigrationTarget(url)).toThrow();
      try {
        assertAllowedMigrationTarget(url);
      } catch (err) {
        expect(err.message).not.toContain('secret');
        expect(err.message).not.toContain(url);
      }
    }
  });

  it('enables verified SSL using default CA for Supabase hosts and ignores URL sslmode override', () => {
    const cfg = buildClientConfig('postgres://u%40tqbxzncfpikhkvbvuytj:p%23w@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres?sslmode=disable', {});
    expect(cfg).toMatchObject({ host: 'aws-1-ap-northeast-1.pooler.supabase.com', port: 5432, database: 'postgres' });
    expect(cfg.ssl?.rejectUnauthorized).toBe(true);
    expect(cfg.ssl?.ca).toContain('BEGIN CERTIFICATE');
  });

  it('uses DB_SSL_CA_PEM (normalizing escaped \\n), DB_SSL_CA_PATH, and fails safely when CA is missing or invalid', () => {
    const withPem = buildClientConfig('postgres://u:p@db.tqbxzncfpikhkvbvuytj.supabase.co:5432/postgres', {
      DB_SSL_CA_PEM: '-----BEGIN CERTIFICATE-----\\nABC\\n-----END CERTIFICATE-----',
    });
    expect(withPem.ssl).toEqual({
      rejectUnauthorized: true,
      ca: '-----BEGIN CERTIFICATE-----\nABC\n-----END CERTIFICATE-----',
    });

    const withPath = buildClientConfig(
      'postgres://u:p@db.tqbxzncfpikhkvbvuytj.supabase.co:5432/postgres',
      { DB_SSL_CA_PATH: './certs/custom.crt' },
      {
        existsSync: () => true,
        readFile: () => '-----BEGIN CERTIFICATE-----\nCUSTOM\n-----END CERTIFICATE-----',
      }
    );
    expect(withPath.ssl?.rejectUnauthorized).toBe(true);
    expect(withPath.ssl?.ca).toContain('CUSTOM');

    expect(() =>
      buildClientConfig('postgres://u:p@db.tqbxzncfpikhkvbvuytj.supabase.co:5432/postgres', {
        DB_SSL_CA_PEM: 'not-a-pem',
      })
    ).toThrow(/Invalid DB_SSL_CA_PEM/);

    expect(() =>
      buildClientConfig(
        'postgres://u:p@db.tqbxzncfpikhkvbvuytj.supabase.co:5432/postgres',
        { DB_SSL_CA_PATH: './certs/missing.crt' },
        { existsSync: () => false }
      )
    ).toThrow(/does not exist/);

    expect(() =>
      buildClientConfig(
        'postgres://u:p@db.tqbxzncfpikhkvbvuytj.supabase.co:5432/postgres',
        {},
        { existsSync: () => false }
      )
    ).toThrow(/TLS CA certificate is required/);

    expect(buildClientConfig('postgres://u:p@localhost:5432/kiyaku_db', {}).ssl).toBeUndefined();
  });
});

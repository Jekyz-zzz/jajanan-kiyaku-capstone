import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const {
  parseArgs,
  readCatalog,
  applyInserts,
  assertOutletExists,
  resolveSeedConnectionString,
  assertAllowedSeedTarget,
  main,
} = await import('../seed-katalog.js');

const ROWS = [
  { sku: 'A1', nama: 'Ceker', jenis: 'TOPPING', kelompok: 'Seblak', harga: 2000, satuan: 'pcs', varian: null },
  { sku: 'A2', nama: 'Extra Cabe', jenis: 'TAMBAHAN', kelompok: 'Seblak', harga: null, satuan: 'pcs', varian: null },
];

function fakeClient() {
  const calls = [];
  let nextId = 100;
  return {
    calls,
    query: vi.fn(async (sql, params) => {
      calls.push({ sql, params });
      if (/FROM public\.sales_channels/.test(sql)) return { rows: [{ id: '7' }] };
      if (/INSERT INTO public\.products/.test(sql)) return { rows: [{ id: String(nextId++) }] };
      return { rows: [] };
    }),
  };
}

describe('seed-katalog parseArgs', () => {
  it('has no outlet by default', () => {
    expect(parseArgs([]).outletId).toBeNull();
    expect(parseArgs(['--apply']).outletId).toBeNull();
  });

  it('parses --outlet', () => {
    expect(parseArgs(['--apply', '--outlet', '3'])).toMatchObject({ apply: true, outletId: '3' });
  });

  it.each([[[ '--outlet' ]], [['--outlet', 'abc']], [['--outlet', '0']], [['--outlet', '-1']], [['--outlet', '1.5']]])(
    'rejects invalid outlet %j',
    (argv) => {
      expect(() => parseArgs(argv)).toThrow(/--outlet/);
    }
  );

  it('still rejects unknown arguments', () => {
    expect(() => parseArgs(['--nope'])).toThrow(/Unknown argument/);
  });

  it('defaults to dry-run without flags and accepts explicit --dry-run', () => {
    expect(parseArgs([])).toMatchObject({ apply: false, dryRun: true });
    expect(parseArgs(['--dry-run'])).toMatchObject({ apply: false, dryRun: true });
  });

  it('recognizes --apply statically and rejects --dry-run + --apply conflict', () => {
    expect(parseArgs(['--apply'])).toMatchObject({ apply: true, dryRun: false });
    expect(() => parseArgs(['--dry-run', '--apply'])).toThrow(/cannot be combined/);
  });
});

describe('seed-katalog applyInserts', () => {
  it('does not touch outlet_products without an outlet', async () => {
    const client = fakeClient();
    await applyInserts(client, ROWS);
    expect(client.calls.some((c) => /outlet_products/.test(c.sql))).toBe(false);
    expect(client.calls.at(-1).sql).toBe('COMMIT');
  });

  it('links each new product to the outlet, insert-only', async () => {
    const client = fakeClient();
    await applyInserts(client, ROWS, '3');
    const links = client.calls.filter((c) => /INSERT INTO public\.outlet_products/.test(c.sql));
    expect(links.map((c) => c.params)).toEqual([['3', '100'], ['3', '101']]);
    for (const l of links) expect(l.sql).toMatch(/ON CONFLICT \(outlet_id, product_id\) DO NOTHING/);
    expect(client.calls.some((c) => /UPDATE|DELETE/i.test(c.sql))).toBe(false);
  });

  it('rolls back when linking fails', async () => {
    const client = fakeClient();
    const base = client.query.getMockImplementation();
    client.query.mockImplementation(async (sql, params) => {
      if (/outlet_products/.test(sql)) throw new Error('fk violation');
      return base(sql, params);
    });
    await expect(applyInserts(client, ROWS, '999')).rejects.toThrow('fk violation');
    expect(client.calls.at(-1).sql).toBe('ROLLBACK');
  });

  it('skips product_prices for null price and inserts only OFFLINE channel for priced rows', async () => {
    const client = fakeClient();
    await applyInserts(client, ROWS);
    const priceCalls = client.calls.filter((c) => /INSERT INTO public\.product_prices/.test(c.sql));
    expect(priceCalls).toHaveLength(1);
    expect(priceCalls[0].params).toEqual(['100', '7', '2000.00']);
  });
});

describe('seed-katalog target validation (fail-closed)', () => {
  it('reads TEST_DATABASE_URL only and never falls back to DATABASE_URL', () => {
    expect(resolveSeedConnectionString({ DATABASE_URL: 'postgresql://postgres.ewkbkekynityjhgsjubr:pw@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres' })).toBeNull();
    expect(resolveSeedConnectionString({ MIGRATION_DATABASE_URL: 'postgresql://postgres.tqbxzncfpikhkvbvuytj:pw@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres' })).toBeNull();
    expect(
      resolveSeedConnectionString({
        TEST_DATABASE_URL: 'postgresql://kiyaku_app.tqbxzncfpikhkvbvuytj:pw@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres',
      })
    ).toContain('tqbxzncfpikhkvbvuytj');
  });

  it('accepts testing direct and Supavisor pooler Supabase hosts', () => {
    const direct = assertAllowedSeedTarget('postgresql://kiyaku_app:pw@db.tqbxzncfpikhkvbvuytj.supabase.co:5432/postgres');
    expect(direct.projectRef).toBe('tqbxzncfpikhkvbvuytj');

    const pooler = assertAllowedSeedTarget('postgresql://kiyaku_app.tqbxzncfpikhkvbvuytj:pw@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres');
    expect(pooler.projectRef).toBe('tqbxzncfpikhkvbvuytj');
  });

  it.each([
    ['production direct', 'postgresql://postgres:pw@db.ewkbkekynityjhgsjubr.supabase.co:5432/postgres'],
    ['production pooler', 'postgresql://postgres.ewkbkekynityjhgsjubr:pw@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres'],
    ['unknown project', 'postgresql://kiyaku_app.abcdefghijklmnopqrst:pw@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres'],
    ['evil hostname', 'postgresql://kiyaku_app.tqbxzncfpikhkvbvuytj:pw@evil.com:5432/postgres'],
    ['spoofed suffix', 'postgresql://kiyaku_app:pw@db.tqbxzncfpikhkvbvuytj.supabase.co.evil.com:5432/postgres'],
    ['IPv4 literal', 'postgresql://kiyaku_app.tqbxzncfpikhkvbvuytj:pw@127.0.0.1:5432/postgres'],
    ['IPv6 literal', 'postgresql://kiyaku_app.tqbxzncfpikhkvbvuytj:pw@[::1]:5432/postgres'],
    ['invalid protocol', 'http://kiyaku_app.tqbxzncfpikhkvbvuytj:pw@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres'],
    ['malformed URL', 'not-a-url'],
    ['empty string', ''],
  ])('rejects %s', (_label, url) => {
    expect(() => assertAllowedSeedTarget(url)).toThrow();
  });
});

describe('seed-katalog outlet validation & CSV prices', () => {
  it('validates active outlet, rejects missing, inactive, and DB errors', async () => {
    const activeClient = {
      query: vi.fn().mockResolvedValue({ rows: [{ name: 'Warung Jajanan Kiyaku', isActive: true }] }),
    };
    await expect(assertOutletExists(activeClient, '1')).resolves.toBe('Warung Jajanan Kiyaku');

    const missingClient = { query: vi.fn().mockResolvedValue({ rows: [] }) };
    await expect(assertOutletExists(missingClient, '99')).rejects.toThrow(/not found/);

    const inactiveClient = {
      query: vi.fn().mockResolvedValue({ rows: [{ name: 'Old Outlet', isActive: false }] }),
    };
    await expect(assertOutletExists(inactiveClient, '2')).rejects.toThrow(/inactive/);

    const errClient = { query: vi.fn().mockRejectedValue(new Error('db connection lost')) };
    await expect(assertOutletExists(errClient, '1')).rejects.toThrow('db connection lost');
  });

  it('parses numeric harga accurately and keeps empty harga as null (never 0 or NaN)', () => {
    const tmpFile = path.join(os.tmpdir(), `seed-katalog-test-${Date.now()}.csv`);
    fs.writeFileSync(
      tmpFile,
      [
        'id,nama,jenis,kelompok,harga,satuan,varian,catatan',
        'M01,Seblak,MENU,Seblak,0,mangkuk,,',
        'A01,Extra Cabe,TAMBAHAN,Seblak,,kali,,Harga diisi kasir',
        'T01,Ceker,TOPPING,Seblak,2000,buah,,',
      ].join('\n'),
      'utf8'
    );
    try {
      const parsed = readCatalog(tmpFile);
      expect(parsed[0].harga).toBe(0);
      expect(parsed[1].harga).toBeNull();
      expect(Number.isNaN(parsed[1].harga)).toBe(false);
      expect(parsed[2].harga).toBe(2000);
    } finally {
      fs.unlinkSync(tmpFile);
    }
  });
});

describe('seed-katalog main() dry-run safety', () => {
  it('never creates a pool when TEST_DATABASE_URL is missing or invalid', async () => {
    const createPool = vi.fn();
    await expect(
      main(['--dry-run'], { DATABASE_URL: 'postgresql://postgres:pw@db.ewkbkekynityjhgsjubr.supabase.co:5432/postgres' }, { createPool })
    ).rejects.toThrow(/TEST_DATABASE_URL is required/);
    expect(createPool).not.toHaveBeenCalled();

    await expect(
      main(['--dry-run'], { TEST_DATABASE_URL: 'postgresql://postgres:pw@db.ewkbkekynityjhgsjubr.supabase.co:5432/postgres' }, { createPool })
    ).rejects.toThrow(/production project/);
    expect(createPool).not.toHaveBeenCalled();
  });

  it('performs zero write queries in --dry-run and always closes pool on success and error', async () => {
    const logs = [];
    const queries = [];
    const release = vi.fn();
    const end = vi.fn().mockResolvedValue(undefined);
    const client = {
      query: vi.fn(async (sql) => {
        queries.push(sql);
        if (/information_schema\.columns/.test(sql)) return { rows: [{ column_name: 'item_type' }, { column_name: 'variant' }] };
        if (/FROM public\.products/.test(sql)) return { rows: [] };
        return { rows: [] };
      }),
      release,
    };
    const createPool = vi.fn(() => ({ connect: vi.fn().mockResolvedValue(client), end }));
    const env = {
      TEST_DATABASE_URL: 'postgresql://kiyaku_app.tqbxzncfpikhkvbvuytj:pw@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres',
    };

    const res = await main(['--dry-run'], env, { createPool, log: (m) => logs.push(m) });
    expect(res.mode).toBe('dry-run');
    expect(res.toInsertCount).toBe(80);
    expect(queries.some((q) => /\b(INSERT|UPDATE|DELETE|ALTER|DROP|CREATE)\b/i.test(q))).toBe(false);
    expect(logs.some((l) => l.includes('RINGKASAN_HARGA_BARU: 79 siap dengan harga OFFLINE, 1 tanpa harga'))).toBe(true);
    expect(release).toHaveBeenCalledTimes(1);
    expect(end).toHaveBeenCalledTimes(1);

    // Error path still closes pool & releases client
    const releaseErr = vi.fn();
    const endErr = vi.fn().mockResolvedValue(undefined);
    const errClient = {
      query: vi.fn().mockRejectedValue(new Error('query boom')),
      release: releaseErr,
    };
    const errPool = vi.fn(() => ({ connect: vi.fn().mockResolvedValue(errClient), end: endErr }));
    await expect(main(['--dry-run'], env, { createPool: errPool, log: () => {} })).rejects.toThrow('query boom');
    expect(releaseErr).toHaveBeenCalledTimes(1);
    expect(endErr).toHaveBeenCalledTimes(1);
  });
});

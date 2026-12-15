import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/shared/db.js', () => ({ pool: { connect: vi.fn(), end: vi.fn() } }));

const { parseArgs, applyInserts } = await import('../seed-katalog.js');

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
});

import { describe, expect, it } from 'vitest';
import { MASTER_DATA, seedMaster } from '../seed-master.js';

/** Fake client holding a set of existing natural keys per table. */
function createClient(existing = {}) {
  const statements = [];
  return {
    statements,
    async query(sql, params) {
      statements.push(sql.split('\n')[0]);
      const sel = sql.match(/SELECT 1 FROM public\.(\w+) WHERE (\w+) = \$1/);
      if (sel) return { rows: (existing[sel[1]] ?? []).includes(params[0]) ? [{}] : [] };
      return { rows: [] };
    },
  };
}

describe('seedMaster', () => {
  it('covers the seven master tables with the counts documented in seeds.md', () => {
    const counts = Object.fromEntries(MASTER_DATA.map((d) => [d.table, d.rows.length]));
    expect(counts).toEqual({
      roles: 2, sales_channels: 4, transaction_types: 8, payment_methods: 4,
      accounts: 3, expense_categories: 7, outlets: 4,
    });
  });

  it('dry-run reports but never inserts or opens a transaction', async () => {
    const client = createClient();
    const res = await seedMaster({ client, log: () => {} });
    expect(res.inserted.roles).toBe(2);
    expect(client.statements.some((s) => /^(INSERT|BEGIN|COMMIT)/.test(s))).toBe(false);
  });

  it('apply inserts only missing rows and is a no-op when everything exists', async () => {
    const client = createClient({ roles: ['ADMIN_PUSAT'], expense_categories: ['Bahan Baku'] });
    const res = await seedMaster({ client, apply: true, log: () => {} });
    expect(res.inserted.roles).toBe(1);
    expect(res.existing.roles).toBe(1);
    expect(res.inserted.expense_categories).toBe(6);
    expect(client.statements[0]).toBe('BEGIN');
    expect(client.statements.at(-1)).toBe('COMMIT');

    const full = Object.fromEntries(MASTER_DATA.map((d) => [d.table, d.rows.map((r) => r[d.columns.indexOf(d.key)])]));
    const second = createClient(full);
    const res2 = await seedMaster({ client: second, apply: true, log: () => {} });
    expect(Object.values(res2.inserted).every((n) => n === 0)).toBe(true);
    expect(second.statements.some((s) => s.startsWith('INSERT'))).toBe(false);
  });
});

/**
 * Idempotent seed for master/reference data: roles, sales_channels, transaction_types,
 * payment_methods, accounts, expense_categories, outlets.
 *
 * The values are copied verbatim from the COPY blocks of database/exports/kiyaku_db.sql
 * (documented in database/documentation/seeds.md). Nothing is invented. Users are NOT seeded.
 * Each row is inserted only if its natural key (code, or name for expense_categories) is absent;
 * existing rows are never updated. Ids are left to the identity sequences.
 * Not needed when the baseline was restored from kiyaku_db.sql (the dump already carries these rows).
 *
 * Usage (from backend/):
 *   npm run seed:master              # dry-run: show what would be inserted
 *   npm run seed:master -- --apply   # insert missing rows in one transaction
 * Connection: MIGRATION_DATABASE_URL, else DATABASE_URL.
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildClientConfig, describeTarget, resolveConnectionString } from './lib/db-connection.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const MASTER_DATA = [
  { table: 'roles', key: 'code', columns: ['code', 'name'], rows: [
    ['ADMIN_PUSAT', 'Admin Pusat'],
    ['KASIR', 'Kasir'],
  ] },
  { table: 'sales_channels', key: 'code', columns: ['code', 'name', 'is_online', 'is_active'], rows: [
    ['OFFLINE', 'Penjualan Offline', false, true],
    ['WHATSAPP', 'WhatsApp', true, true],
    ['GOFOOD', 'GoFood', true, true],
    ['GRABFOOD', 'GrabFood', true, true],
  ] },
  { table: 'transaction_types', key: 'code', columns: ['code', 'name', 'transaction_group', 'is_active'], rows: [
    ['SALE', 'Penjualan', 'SALE', true],
    ['INITIAL_CAPITAL', 'Modal Awal', 'CAPITAL', true],
    ['ADDITIONAL_CAPITAL', 'Tambahan Modal', 'CAPITAL', true],
    ['EXPENSE', 'Pengeluaran', 'EXPENSE', true],
    ['ACCOUNT_TRANSFER', 'Transfer Antar Akun', 'TRANSFER', true],
    ['SAVING', 'Tabungan', 'SAVING', true],
    ['INVESTMENT', 'Investasi', 'INVESTMENT', true],
    ['BALANCE_ADJUSTMENT', 'Penyesuaian Saldo', 'ADJUSTMENT', true],
  ] },
  { table: 'payment_methods', key: 'code', columns: ['code', 'name', 'is_active'], rows: [
    ['CASH', 'Tunai', true],
    ['BANK_TRANSFER', 'Transfer Bank', true],
    ['QRIS', 'QRIS', true],
    ['OTHER', 'Lainnya', true],
  ] },
  { table: 'accounts', key: 'code', columns: ['code', 'name', 'account_type', 'opening_balance', 'is_active'], rows: [
    ['CASH', 'Kas Tunai', 'CASH', 0, true],
    ['BANK', 'Rekening Bank', 'BANK', 0, true],
    ['QRIS', 'Saldo QRIS', 'QRIS', 0, true],
  ] },
  { table: 'expense_categories', key: 'name', columns: ['name', 'description', 'is_active'], rows: [
    ['Bahan Baku', 'Pembelian bahan baku produksi', true],
    ['Operasional', 'Biaya operasional usaha', true],
    ['Transportasi', 'Biaya transportasi dan pengiriman', true],
    ['Kemasan', 'Plastik, box, stiker, dan kemasan', true],
    ['Peralatan', 'Pembelian dan perawatan peralatan', true],
    ['Pemasaran', 'Promosi dan pemasaran', true],
    ['Lain-lain', 'Pengeluaran lainnya', true],
  ] },
  { table: 'outlets', key: 'code', columns: ['code', 'name', 'outlet_type', 'address', 'is_active'], rows: [
    ['PUSAT', 'Warung Jajanan Kiyaku', 'CENTRAL', null, true],
    ['CFD-IBRAHIM-ADJIE', 'CFD Jl. Ibrahim Adjie', 'BRANCH', null, true],
    ['CFD-KERKOF-1', 'CFD Kerkof 1', 'BRANCH', null, true],
    ['CFD-KERKOF-2', 'CFD Kerkof 2', 'BRANCH', null, true],
  ] },
];

/**
 * @param {{ client: { query: Function }, apply?: boolean, data?: typeof MASTER_DATA, log?: (m: string) => void }} opts
 * @returns {Promise<{ inserted: Record<string, number>, existing: Record<string, number> }>}
 */
export async function seedMaster({ client, apply = false, data = MASTER_DATA, log = console.log }) {
  const inserted = {};
  const existing = {};
  try {
    if (apply) await client.query('BEGIN');
    for (const { table, key, columns, rows } of data) {
      inserted[table] = 0;
      existing[table] = 0;
      const keyIdx = columns.indexOf(key);
      for (const row of rows) {
        const found = await client.query(`SELECT 1 FROM public.${table} WHERE ${key} = $1`, [row[keyIdx]]);
        if (found.rows.length > 0) {
          existing[table] += 1;
          continue;
        }
        inserted[table] += 1;
        if (apply) {
          const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');
          await client.query(`INSERT INTO public.${table} (${columns.join(', ')}) VALUES (${placeholders})`, row);
        }
      }
      log(`${table.padEnd(20)} ${apply ? 'inserted' : 'would insert'} ${inserted[table]}, already present ${existing[table]}`);
    }
    if (apply) await client.query('COMMIT');
  } catch (err) {
    if (apply) await client.query('ROLLBACK').catch(() => {});
    throw err;
  }
  if (!apply) log('Dry run only. Re-run with --apply to insert.');
  return { inserted, existing };
}

export async function main(argv = process.argv.slice(2), env = process.env) {
  const unknown = argv.filter((a) => a !== '--apply');
  if (unknown.length) throw new Error(`Unknown argument: ${unknown[0]}`);
  const connectionString = resolveConnectionString(env);
  if (!connectionString) throw new Error('Set MIGRATION_DATABASE_URL or DATABASE_URL (see backend/.env.example).');
  const config = buildClientConfig(connectionString, env);
  const { default: pg } = await import('pg');
  const client = new pg.Client(config);
  console.log(`Target: ${describeTarget(config)}`);
  await client.connect();
  try {
    await seedMaster({ client, apply: argv.includes('--apply') });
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

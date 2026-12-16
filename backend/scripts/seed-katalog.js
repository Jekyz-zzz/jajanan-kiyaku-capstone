/**
 * Seed menu katalog (database/seeds/katalog_kiyaku.csv) into products/categories/product_prices.
 *
 * Insert-only: existing products are NEVER updated. A CSV row counts as existing when
 *   - products.sku = CSV id, or
 *   - lower(name) + variant + item_type are equal.
 * Rows whose name exists with a different variant/item_type are reported as PERLU_DICEK and skipped.
 *
 * Usage (from backend/):
 *   npm run seed:katalog                 # dry-run: show the differences only
 *   npm run seed:katalog -- --dry-run    # explicit dry-run: show the differences only
 *   npm run seed:katalog -- --apply      # insert the BARU rows in one transaction
 *   npm run seed:katalog -- --file <path.csv>
 *   npm run seed:katalog -- --apply --outlet <id>
 *       also link the NEW products to that outlet in outlet_products (is_available = true).
 *       Insert-only: existing links are never changed. Without --outlet nothing is linked.
 *
 * Prereq: migration 011_menu_item_type_variant.sql applied.
 * Target: TEST_DATABASE_URL only (strict Supabase testing allowlist, no DATABASE_URL fallback).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';
import {
  assertAllowedMigrationTarget,
  buildClientConfig,
  describeTarget,
} from './lib/db-connection.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_CSV = path.resolve(__dirname, '../../database/seeds/katalog_kiyaku.csv');
const VALID_JENIS = new Set(['MENU', 'TOPPING', 'TAMBAHAN']);
const REQUIRED_COLUMNS = ['id', 'nama', 'jenis', 'kelompok', 'harga', 'satuan', 'varian', 'catatan'];

/**
 * Resolve seed target connection string from TEST_DATABASE_URL only.
 * Never falls back to DATABASE_URL or MIGRATION_DATABASE_URL.
 * @param {Record<string, string | undefined>} [env]
 */
export function resolveSeedConnectionString(env = process.env) {
  return env.TEST_DATABASE_URL?.trim() || null;
}

/**
 * Fail-closed target validation before creating any DB pool or socket.
 * Reuses strict Supabase hostname & testing project ref allowlist.
 * @param {string} connectionString
 */
export function assertAllowedSeedTarget(connectionString) {
  if (!connectionString || typeof connectionString !== 'string') {
    throw new Error('TEST_DATABASE_URL is required (fallback to DATABASE_URL is disabled for safety).');
  }
  return assertAllowedMigrationTarget(connectionString);
}

export function parseArgs(argv) {
  const args = { apply: false, dryRun: true, file: DEFAULT_CSV, outletId: null };
  let sawApply = false;
  let sawDryRun = false;

  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--apply') {
      sawApply = true;
      args.apply = true;
      args.dryRun = false;
    } else if (argv[i] === '--dry-run') {
      sawDryRun = true;
      args.apply = false;
      args.dryRun = true;
    } else if (argv[i] === '--file') {
      if (!argv[i + 1]) throw new Error('--file requires a path');
      args.file = path.resolve(argv[++i]);
    } else if (argv[i] === '--outlet') {
      const value = argv[++i];
      if (!/^[1-9]\d{0,17}$/.test(value ?? '')) throw new Error('--outlet requires a positive integer outlet id');
      args.outletId = value;
    } else {
      throw new Error(`Unknown argument: ${argv[i]}`);
    }
  }

  if (sawApply && sawDryRun) {
    throw new Error('--dry-run and --apply cannot be combined');
  }
  return args;
}

/** Minimal RFC 4180 CSV parser (quoted fields, escaped quotes, CRLF). */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

export function readCatalog(file) {
  const [header, ...body] = parseCsv(fs.readFileSync(file, 'utf8'));
  const columns = header.map((h) => h.trim().toLowerCase());
  const missing = REQUIRED_COLUMNS.filter((c) => !columns.includes(c));
  if (missing.length > 0) throw new Error(`CSV is missing columns: ${missing.join(', ')}`);

  const errors = [];
  const seenKeys = new Map();
  const rows = body.map((cells, idx) => {
    const raw = Object.fromEntries(columns.map((c, i) => [c, (cells[i] ?? '').trim()]));
    const line = idx + 2;
    const row = {
      line,
      sku: raw.id,
      nama: raw.nama,
      jenis: raw.jenis.toUpperCase(),
      kelompok: raw.kelompok,
      harga: raw.harga === '' ? null : Number(raw.harga),
      satuan: raw.satuan || 'pcs',
      varian: raw.varian || null,
    };
    if (!row.sku || !row.nama || !row.kelompok) errors.push(`line ${line}: id, nama, kelompok are required`);
    if (!VALID_JENIS.has(row.jenis)) errors.push(`line ${line}: invalid jenis "${raw.jenis}"`);
    if (row.harga !== null && (!Number.isFinite(row.harga) || row.harga < 0)) {
      errors.push(`line ${line}: invalid harga "${raw.harga}"`);
    }
    if (row.sku.length > 50 || row.nama.length > 150 || row.satuan.length > 30 || (row.varian ?? '').length > 150) {
      errors.push(`line ${line}: value exceeds column length`);
    }
    const key = matchKey(row.nama, row.varian, row.jenis);
    if (seenKeys.has(key)) errors.push(`line ${line}: duplicate of line ${seenKeys.get(key)} (nama+varian+jenis)`);
    seenKeys.set(key, line);
    return row;
  });

  if (errors.length > 0) throw new Error(`Invalid CSV:\n  ${errors.join('\n  ')}`);
  return rows;
}

function matchKey(nama, varian, jenis) {
  return [nama.trim().toLowerCase(), (varian ?? '').trim().toLowerCase(), jenis].join('|');
}

async function loadExisting(client) {
  const { rows: cols } = await client.query(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'products' AND column_name IN ('item_type', 'variant')`
  );
  if (cols.length !== 2) {
    throw new Error('products.item_type/variant not found: apply migration 011_menu_item_type_variant.sql first');
  }

  const { rows } = await client.query(
    `SELECT
       p.id::text AS id, p.sku, p.name, p.variant, p.item_type AS "itemType", p.unit,
       p.is_active AS "isActive", c.name AS category,
       COALESCE(pw.price, po.price)::text AS price
     FROM public.products p
     LEFT JOIN public.categories c ON c.id = p.category_id
     LEFT JOIN public.product_prices pw
       ON pw.product_id = p.id
      AND pw.sales_channel_id = (SELECT id FROM public.sales_channels WHERE code = 'WHATSAPP')
     LEFT JOIN public.product_prices po
       ON po.product_id = p.id
      AND po.sales_channel_id = (SELECT id FROM public.sales_channels WHERE code = 'OFFLINE')
     ORDER BY p.id`
  );
  return rows;
}

export function classify(csvRows, existing) {
  const bySku = new Map(existing.map((p) => [p.sku, p]));
  const byKey = new Map(existing.map((p) => [matchKey(p.name, p.variant, p.itemType), p]));
  const byName = new Map();
  for (const p of existing) {
    const k = p.name.trim().toLowerCase();
    byName.set(k, [...(byName.get(k) ?? []), p]);
  }

  const matchedIds = new Set();
  const result = csvRows.map((row) => {
    const match = bySku.get(row.sku) ?? byKey.get(matchKey(row.nama, row.varian, row.jenis));
    if (match) {
      matchedIds.add(match.id);
      const diffs = [];
      if (match.name !== row.nama) diffs.push(`nama DB "${match.name}"`);
      if ((match.variant ?? '') !== (row.varian ?? '')) diffs.push(`varian DB "${match.variant ?? ''}"`);
      if (match.itemType !== row.jenis) diffs.push(`jenis DB ${match.itemType}`);
      if ((match.category ?? '') !== row.kelompok) diffs.push(`kelompok DB "${match.category ?? ''}"`);
      if (match.unit !== row.satuan) diffs.push(`satuan DB "${match.unit}"`);
      const dbPrice = match.price === null ? null : Number(match.price);
      if (dbPrice !== row.harga) diffs.push(`harga DB ${dbPrice ?? 'kosong'}`);
      if (!match.isActive) diffs.push('nonaktif di DB');
      return { row, status: diffs.length ? 'SAMA_BEDA' : 'SAMA', productId: match.id, diffs };
    }

    const sameName = byName.get(row.nama.trim().toLowerCase());
    if (sameName) {
      sameName.forEach((p) => matchedIds.add(p.id));
      const desc = sameName.map((p) => `#${p.id} ${p.itemType}/${p.variant ?? '-'}`).join(', ');
      return { row, status: 'PERLU_DICEK', diffs: [`nama ada di DB dengan jenis/varian lain: ${desc}`] };
    }
    return { row, status: 'BARU', diffs: [] };
  });

  const onlyInDb = existing.filter((p) => !matchedIds.has(p.id));
  return { result, onlyInDb };
}

function printReport({ result, onlyInDb }, apply, log = console.log) {
  const fmt = (r) =>
    `${r.row.sku.padEnd(4)} ${r.row.jenis.padEnd(8)} ${r.row.nama}${r.row.varian ? ` [${r.row.varian}]` : ''}` +
    ` (${r.row.kelompok}, ${r.row.harga === null ? 'harga kosong - perlu konfirmasi kasir' : r.row.harga})`;
  const groups = [
    ['BARU', apply ? 'akan ditambahkan' : 'akan ditambahkan dengan --apply'],
    ['SAMA_BEDA', 'sudah ada, BEDA dengan CSV (tidak diubah)'],
    ['PERLU_DICEK', 'nama sama tapi jenis/varian beda (dilewati)'],
    ['SAMA', 'sudah ada dan sama'],
  ];
  for (const [status, label] of groups) {
    const rows = result.filter((r) => r.status === status);
    log(`\n== ${status}: ${rows.length} — ${label}`);
    for (const r of rows) {
      log(`  ${fmt(r)}${r.productId ? ` -> product #${r.productId}` : ''}`);
      for (const d of r.diffs) log(`      - ${d}`);
    }
  }
  const baruWithPrice = result.filter((r) => r.status === 'BARU' && r.row.harga !== null);
  const baruNeedsPrice = result.filter((r) => r.status === 'BARU' && r.row.harga === null);
  log(`\n== RINGKASAN_HARGA_BARU: ${baruWithPrice.length} siap dengan harga OFFLINE, ${baruNeedsPrice.length} tanpa harga (perlu konfirmasi)`);
  for (const r of baruNeedsPrice) {
    log(`  ! ${r.row.sku} ${r.row.jenis} ${r.row.nama} — harga kosong (tidak masuk product_prices OFFLINE)`);
  }
  log(`\n== HANYA_DI_DB: ${onlyInDb.length} — produk DB yang tidak ada di CSV (tidak diubah)`);
  for (const p of onlyInDb) {
    log(`  #${p.id} ${p.sku} ${p.itemType} ${p.name}${p.variant ? ` [${p.variant}]` : ''}`);
  }
}

export async function assertOutletExists(client, outletId) {
  const { rows } = await client.query(
    `SELECT name, is_active AS "isActive" FROM public.outlets WHERE id = $1::bigint`,
    [outletId]
  );
  if (rows.length === 0) throw new Error(`Outlet #${outletId} not found`);
  if (rows[0].isActive !== true) throw new Error(`Outlet #${outletId} is inactive`);
  return rows[0].name;
}

export async function applyInserts(client, rows, outletId = null) {
  const { rows: channels } = await client.query(`SELECT id::text AS id FROM public.sales_channels WHERE code = 'OFFLINE'`);
  if (channels.length === 0) throw new Error('sales_channels OFFLINE not found');
  const offlineId = channels[0].id;

  await client.query('BEGIN');
  try {
    for (const row of rows) {
      await client.query(`INSERT INTO public.categories (name) VALUES ($1) ON CONFLICT (name) DO NOTHING`, [
        row.kelompok,
      ]);
      const { rows: inserted } = await client.query(
        `INSERT INTO public.products (category_id, sku, name, unit, item_type, variant)
         VALUES ((SELECT id FROM public.categories WHERE name = $1), $2, $3, $4, $5, $6)
         RETURNING id::text AS id`,
        [row.kelompok, row.sku, row.nama, row.satuan, row.jenis, row.varian]
      );
      if (outletId !== null) {
        await client.query(
          `INSERT INTO public.outlet_products (outlet_id, product_id)
           VALUES ($1::bigint, $2::bigint)
           ON CONFLICT (outlet_id, product_id) DO NOTHING`,
          [outletId, inserted[0].id]
        );
      }
      if (row.harga !== null) {
        await client.query(
          `INSERT INTO public.product_prices (product_id, sales_channel_id, price)
           VALUES ($1::bigint, $2::bigint, $3::numeric)`,
          [inserted[0].id, offlineId, row.harga.toFixed(2)]
        );
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

export async function main(
  argv = process.argv.slice(2),
  env = process.env,
  deps = {}
) {
  const log = deps.log ?? console.log;
  const args = parseArgs(argv);
  const connectionString = resolveSeedConnectionString(env);
  if (!connectionString) {
    throw new Error('TEST_DATABASE_URL is required (fallback to DATABASE_URL is disabled for safety).');
  }
  const target = assertAllowedSeedTarget(connectionString);
  const config = buildClientConfig(connectionString, env);

  const csvRows = readCatalog(args.file);
  log(`Target: ${describeTarget(config)} [project:${target.projectRef}]`);
  log(`CSV: ${args.file} (${csvRows.length} baris) — mode: ${args.apply ? 'APPLY' : 'DRY-RUN'}`);

  const createPool = deps.createPool ?? ((cfg) => new pg.Pool(cfg));
  const seedPool = createPool(config);
  let client;
  try {
    client = await seedPool.connect();
    let outletName = null;
    if (args.outletId !== null) {
      outletName = await assertOutletExists(client, args.outletId);
      log(`Outlet: #${args.outletId} ${outletName} — produk BARU akan dihubungkan ke outlet ini`);
    }
    const existing = await loadExisting(client);
    log(`DB : ${existing.length} produk`);
    const report = classify(csvRows, existing);
    printReport(report, args.apply, log);

    const toInsert = report.result.filter((r) => r.status === 'BARU').map((r) => r.row);
    if (!args.apply) {
      log(
        `\nDry-run selesai. Tidak ada perubahan. Jalankan dengan --apply untuk menambah ${toInsert.length} produk${
          outletName ? ` dan menghubungkannya ke outlet #${args.outletId}` : ''
        }.`
      );
      return { mode: 'dry-run', toInsertCount: toInsert.length, report };
    }
    if (toInsert.length === 0) {
      log('\nTidak ada produk baru untuk ditambahkan.');
      return { mode: 'apply', toInsertCount: 0, report };
    }
    await applyInserts(client, toInsert, args.outletId);
    log(
      `\nSelesai: ${toInsert.length} produk ditambahkan (harga disimpan di saluran OFFLINE)` +
        (outletName ? `, dihubungkan ke outlet #${args.outletId} ${outletName}.` : '.')
    );
    return { mode: 'apply', toInsertCount: toInsert.length, report };
  } finally {
    if (client) client.release();
    await seedPool.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { default: dotenv } = await import('dotenv');
  dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });
  main().catch((err) => {
    console.error(`ERROR ${err.message}`);
    process.exitCode = 1;
  });
}

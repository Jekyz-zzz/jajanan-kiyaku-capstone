import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/auth.middleware.js';
import { callOrderReader, hitungHarga, toMenuPayload } from '../order-reader.service.js';

const TEST_SECRET = 'test-jwt-secret-minimum-16-chars';

function makeToken(role = 'KASIR', id = '10', outletIds = ['1']) {
  return signAccessToken(
    {
      id,
      name: role === 'ADMIN_PUSAT' ? 'Admin Pusat' : 'Kasir Outlet',
      email: role === 'ADMIN_PUSAT' ? 'pusat@kiyaku.id' : 'kasir@kiyaku.id',
      role,
      outlets: outletIds.map((oid) => ({ id: oid })),
    },
    { jwtSecret: TEST_SECRET }
  );
}

const MENU_ROWS = [
  { id: '1', nama: 'Seblak', jenis: 'MENU', kelompok: 'Seblak', varian: null, harga: '0.00' },
  { id: '2', nama: 'Extra Cabe', jenis: 'TAMBAHAN', kelompok: 'Seblak', varian: null, harga: null },
  { id: '3', nama: 'Ceker', jenis: 'TOPPING', kelompok: 'Seblak', varian: null, harga: '2000.00' },
  { id: '4', nama: 'Kerupuk Oren', jenis: 'TOPPING', kelompok: 'Seblak', varian: null, harga: '1000.00' },
  { id: '5', nama: 'Thai Tea', jenis: 'MENU', kelompok: 'Drink Premium', varian: null, harga: '10000.00' },
  { id: '6', nama: 'Udang Keju', jenis: 'MENU', kelompok: 'Jajanan Hits', varian: '12rb', harga: '12000.00' },
  { id: '7', nama: 'Udang Keju', jenis: 'MENU', kelompok: 'Jajanan Hits', varian: '15rb', harga: '15000.00' },
  { id: '8', nama: 'Mie Ayam Kriting Reguler', jenis: 'MENU', kelompok: 'Mie Ayam Kriting', varian: null, harga: '10000.00' },
  {
    id: '9',
    nama: 'Add Ceker/Tulang (Mie Ayam)',
    jenis: 'TAMBAHAN',
    kelompok: 'Mie Ayam Kriting',
    varian: null,
    harga: '3000.00',
  },
];

function topping(overrides) {
  return {
    menu_id: null,
    nama: null,
    teks_asli: '',
    jumlah: 1,
    nominal: null,
    varian: null,
    perlu_dicek: false,
    alasan_dicek: null,
    ...overrides,
  };
}

function item(overrides) {
  return {
    menu_id: null,
    nama: null,
    teks_asli: '',
    jumlah: 1,
    varian: null,
    catatan: null,
    topping: [],
    perlu_dicek: false,
    alasan_dicek: null,
    otomatis: false,
    ...overrides,
  };
}

const AI_RESPONSE = {
  items: [
    item({
      menu_id: '1',
      nama: 'Seblak',
      teks_asli: 'seblak',
      catatan: 'pedes lv 2',
      topping: [
        topping({ menu_id: '3', nama: 'Ceker', teks_asli: 'ceker 2', jumlah: 2 }),
        topping({ menu_id: '4', nama: 'Kerupuk Oren', teks_asli: 'krupuk oren 3rb', jumlah: 3, nominal: 3000 }),
      ],
    }),
    item({ menu_id: '5', nama: 'Thai Tea', teks_asli: 'thai tea 2', jumlah: 2 }),
    item({
      menu_id: '8',
      nama: 'Mie Ayam Kriting Reguler',
      teks_asli: 'mie ayam kriting 2',
      jumlah: 2,
      topping: [topping({ menu_id: '9', nama: 'Add Ceker/Tulang (Mie Ayam)', teks_asli: 'ceker' })],
    }),
    item({ menu_id: null, nama: null, teks_asli: 'es teh manis', perlu_dicek: true, alasan_dicek: 'tidak ada di menu' }),
  ],
  tidak_dikenali: [],
  catatan_umum: 'ambil jam 5',
  model_version: 'crf-v2',
  tokens: null,
  labels: null,
};

function createInMemoryRepo({ menu = MENU_ROWS, transactions = [] } = {}) {
  const logs = [];
  return {
    logs,
    async findActiveMenu() {
      return menu;
    },
    async insertLog({ penggunaId, teksAsli, hasilAi, versiModel }) {
      const id = String(logs.length + 1);
      logs.push({ id, notaId: null, penggunaId, teksAsli, hasilAi, hasilFinal: null, versiModel, dibuatPada: new Date() });
      return id;
    },
    async findLogById(logId) {
      return logs.find((l) => l.id === String(logId)) ?? null;
    },
    async findTransactionById(id) {
      return transactions.find((t) => t.id === String(id)) ?? null;
    },
    async updateLogFinal({ logId, hasilFinal, notaId }) {
      const log = logs.find((l) => l.id === String(logId));
      if (!log) return null;
      log.hasilFinal = hasilFinal;
      if (notaId) log.notaId = notaId;
      return {
        id: log.id,
        notaId: log.notaId,
        penggunaId: log.penggunaId,
        hasilFinal: log.hasilFinal,
        versiModel: log.versiModel,
        dibuatPada: log.dibuatPada,
      };
    },
  };
}

function okFetch(body = AI_RESPONSE) {
  return vi.fn(async () => ({ ok: true, status: 200, json: async () => body }));
}

function buildApp({ repo = createInMemoryRepo(), fetchImpl = okFetch(), timeoutMs, findAssignment } = {}) {
  const app = createApp({
    authDeps: { jwtSecret: TEST_SECRET },
    orderReaderDeps: {
      repo,
      aiDeps: { fetchImpl, url: 'http://order-reader.test/parse-order', apiKey: 'k', ...(timeoutMs ? { timeoutMs } : {}) },
      accessOpts: { findAssignment: findAssignment ?? (async () => ({ isOutletAdmin: false })) },
    },
  });
  return { app, repo, fetchImpl };
}

describe('Order reader: POST /api/v1/pesanan/baca', () => {
  it('requires authentication (401)', async () => {
    const { app } = buildApp();
    const res = await request(app).post('/api/v1/pesanan/baca').send({ text: 'seblak ceker' });
    expect(res.status).toBe(401);
  });

  it.each([
    ['empty text', { text: '   ' }],
    ['missing text', {}],
    ['unknown keys', { text: 'seblak', extra: 1 }],
    ['text over 1000 chars', { text: 'a'.repeat(1001) }],
  ])('rejects %s (400 ERR_VAL_001)', async (_label, body) => {
    const { app, fetchImpl } = buildApp();
    const res = await request(app)
      .post('/api/v1/pesanan/baca')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('ERR_VAL_001');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('sends active menu to the AI, prices the draft, and logs it', async () => {
    const { app, repo, fetchImpl } = buildApp();
    const res = await request(app)
      .post('/api/v1/pesanan/baca')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10')}`)
      .send({ text: 'seblak ceker 2 krupuk oren 3rb' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.logId).toBe('1');

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('http://order-reader.test/parse-order');
    expect(init.headers['X-API-Key']).toBe('k');
    const sent = JSON.parse(init.body);
    expect(sent.text).toBe('seblak ceker 2 krupuk oren 3rb');
    expect(sent.menu).toHaveLength(MENU_ROWS.length);
    expect(sent.menu[0]).toEqual({ id: '1', nama: 'Seblak', jenis: 'MENU', kelompok: 'Seblak', harga: 0, varian: '' });
    expect(sent.menu[1].harga).toBeNull();
    expect(sent.menu[5]).toMatchObject({ nama: 'Udang Keju', varian: '12rb', harga: 12000 });

    const [seblak, thaiTea, mieAyam, manual] = res.body.data.draf.items;
    expect(seblak.topping.map((t) => [t.harga, t.subtotal])).toEqual([
      [2000, 4000],
      [1000, 3000],
    ]);
    expect(seblak).toMatchObject({ harga: 7000, harga_dari_topping: true, subtotal: 7000, total: 7000 });
    expect(thaiTea).toMatchObject({ harga: 10000, subtotal: 20000, total: 20000, harga_belum_lengkap: false });
    expect(mieAyam).toMatchObject({ harga: 10000, subtotal: 20000, total: 26000 });
    expect(mieAyam.topping[0]).toMatchObject({ harga: 3000, subtotal: 3000 });
    expect(manual).toMatchObject({ harga: null, subtotal: null, total: null, harga_belum_lengkap: true });
    expect(res.body.data.draf).toMatchObject({
      total: 53000,
      harga_belum_lengkap: true,
      catatan_umum: 'ambil jam 5',
      model_version: 'crf-v2',
    });

    expect(repo.logs).toHaveLength(1);
    expect(repo.logs[0]).toMatchObject({
      penggunaId: '10',
      teksAsli: 'seblak ceker 2 krupuk oren 3rb',
      versiModel: 'crf-v2',
      hasilAi: AI_RESPONSE,
    });
  });

  it('returns 503 AI_TIDAK_TERSEDIA when the AI call times out (5s budget)', async () => {
    const hangingFetch = vi.fn(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener('abort', () => reject(init.signal.reason));
        })
    );
    const { app, repo } = buildApp({ fetchImpl: hangingFetch, timeoutMs: 50 });
    const res = await request(app)
      .post('/api/v1/pesanan/baca')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ text: 'seblak ceker' });

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      success: false,
      error: { code: 'AI_TIDAK_TERSEDIA', message: 'Silakan input manual' },
    });
    expect(repo.logs).toHaveLength(0);
  });

  it.each([
    ['network error', vi.fn(async () => { throw new TypeError('fetch failed'); })],
    ['non-2xx status', vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) }))],
    ['malformed body', okFetch({ hasil: [] })],
    ['invalid JSON', vi.fn(async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('bad'); } }))],
  ])('returns 503 AI_TIDAK_TERSEDIA on %s', async (_label, fetchImpl) => {
    const { app } = buildApp({ fetchImpl });
    const res = await request(app)
      .post('/api/v1/pesanan/baca')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1')}`)
      .send({ text: 'seblak ceker' });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('AI_TIDAK_TERSEDIA');
  });

  it('returns 409 without calling the AI when no active products exist', async () => {
    const { app, fetchImpl } = buildApp({ repo: createInMemoryRepo({ menu: [] }) });
    const res = await request(app)
      .post('/api/v1/pesanan/baca')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ text: 'seblak ceker' });
    expect(res.status).toBe(409);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('Order reader: PATCH /api/v1/pesanan/baca/:logId', () => {
  async function seedLog(app, token = makeToken('KASIR', '10')) {
    const res = await request(app)
      .post('/api/v1/pesanan/baca')
      .set('Authorization', `Bearer ${token}`)
      .send({ text: 'seblak ceker 2' });
    return res.body.data.logId;
  }

  const SALE_DRAFT = { id: '55', outletId: '1', status: 'DRAFT', transactionTypeCode: 'SALE' };

  it('saves hasilFinal and links the nota', async () => {
    const repo = createInMemoryRepo({ transactions: [SALE_DRAFT] });
    const { app } = buildApp({ repo });
    const logId = await seedLog(app);

    const hasilFinal = { items: [{ menu_id: '1', jumlah: 1, harga: 7000 }], total: 7000 };
    const res = await request(app)
      .patch(`/api/v1/pesanan/baca/${logId}`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10')}`)
      .send({ hasilFinal, notaId: '55' });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: logId, notaId: '55', hasilFinal, versiModel: 'crf-v2' });
  });

  it('allows saving hasilFinal without notaId', async () => {
    const { app, repo } = buildApp();
    const logId = await seedLog(app);
    const res = await request(app)
      .patch(`/api/v1/pesanan/baca/${logId}`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10')}`)
      .send({ hasilFinal: { items: [] } });
    expect(res.status).toBe(200);
    expect(repo.logs[0].notaId).toBeNull();
  });

  it('rejects invalid body and log id (400)', async () => {
    const { app } = buildApp();
    const token = `Bearer ${makeToken()}`;
    const badBody = await request(app).patch('/api/v1/pesanan/baca/1').set('Authorization', token).send({ hasilFinal: [] });
    const badId = await request(app).patch('/api/v1/pesanan/baca/abc').set('Authorization', token).send({ hasilFinal: {} });
    expect(badBody.status).toBe(400);
    expect(badId.status).toBe(400);
  });

  it('returns 404 for unknown log or nota', async () => {
    const { app } = buildApp();
    const token = `Bearer ${makeToken('KASIR', '10')}`;
    const noLog = await request(app).patch('/api/v1/pesanan/baca/999').set('Authorization', token).send({ hasilFinal: {} });
    expect(noLog.status).toBe(404);

    const logId = await seedLog(app);
    const noNota = await request(app)
      .patch(`/api/v1/pesanan/baca/${logId}`)
      .set('Authorization', token)
      .send({ hasilFinal: {}, notaId: '404' });
    expect(noNota.status).toBe(404);
  });

  it("forbids another kasir from updating someone else's log (403), but ADMIN_PUSAT may", async () => {
    const { app } = buildApp();
    const logId = await seedLog(app, makeToken('KASIR', '10'));
    const other = await request(app)
      .patch(`/api/v1/pesanan/baca/${logId}`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '11')}`)
      .send({ hasilFinal: {} });
    expect(other.status).toBe(403);

    const admin = await request(app)
      .patch(`/api/v1/pesanan/baca/${logId}`)
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1')}`)
      .send({ hasilFinal: {} });
    expect(admin.status).toBe(200);
  });

  it('rejects relinking to a different nota (409) and cancelled / non-sale notas', async () => {
    const repo = createInMemoryRepo({
      transactions: [
        SALE_DRAFT,
        { id: '56', outletId: '1', status: 'DRAFT', transactionTypeCode: 'SALE' },
        { id: '57', outletId: '1', status: 'CANCELLED', transactionTypeCode: 'SALE' },
        { id: '58', outletId: '1', status: 'COMPLETED', transactionTypeCode: 'EXPENSE' },
      ],
    });
    const { app } = buildApp({ repo });
    const token = `Bearer ${makeToken('KASIR', '10')}`;

    const logA = await seedLog(app);
    await request(app).patch(`/api/v1/pesanan/baca/${logA}`).set('Authorization', token).send({ hasilFinal: {}, notaId: '55' });
    const relink = await request(app)
      .patch(`/api/v1/pesanan/baca/${logA}`)
      .set('Authorization', token)
      .send({ hasilFinal: {}, notaId: '56' });
    expect(relink.status).toBe(409);

    const logB = await seedLog(app);
    const cancelled = await request(app)
      .patch(`/api/v1/pesanan/baca/${logB}`)
      .set('Authorization', token)
      .send({ hasilFinal: {}, notaId: '57' });
    expect(cancelled.status).toBe(409);
    const expense = await request(app)
      .patch(`/api/v1/pesanan/baca/${logB}`)
      .set('Authorization', token)
      .send({ hasilFinal: {}, notaId: '58' });
    expect(expense.status).toBe(400);
  });

  it("forbids linking a nota from an outlet outside the kasir's assignment (403)", async () => {
    const repo = createInMemoryRepo({ transactions: [{ ...SALE_DRAFT, outletId: '2' }] });
    const { app } = buildApp({ repo, findAssignment: async () => null });
    const logId = await seedLog(app);
    const res = await request(app)
      .patch(`/api/v1/pesanan/baca/${logId}`)
      .set('Authorization', `Bearer ${makeToken('KASIR', '10')}`)
      .send({ hasilFinal: {}, notaId: '55' });
    expect(res.status).toBe(403);
  });
});

describe('hitungHarga / toMenuPayload units', () => {
  it('prices seblak from toppings only and flags toppings without a DB price', () => {
    const draf = hitungHarga(
      {
        items: [
          item({
            menu_id: '1',
            jumlah: 2,
            topping: [topping({ menu_id: '3', jumlah: 1 }), topping({ menu_id: '2', nama: 'Extra Cabe' })],
          }),
        ],
        tidak_dikenali: [],
        catatan_umum: null,
        model_version: 'crf-v2',
      },
      MENU_ROWS
    );
    const [seblak] = draf.items;
    expect(seblak.topping[1]).toMatchObject({ harga: null, subtotal: null });
    expect(seblak).toMatchObject({ harga: 2000, subtotal: 4000, total: 4000, harga_belum_lengkap: true });
    expect(draf).toMatchObject({ total: 4000, harga_belum_lengkap: true });
  });

  it('keeps unknown menu ids unpriced', () => {
    const draf = hitungHarga(
      { items: [item({ menu_id: '999' })], tidak_dikenali: [], catatan_umum: null, model_version: 'x' },
      MENU_ROWS
    );
    expect(draf.items[0]).toMatchObject({ harga: null, total: null });
  });

  it('maps null kelompok/varian to empty strings and rounds price to integer', () => {
    expect(
      toMenuPayload([{ id: '1', nama: 'X', jenis: 'MENU', kelompok: null, varian: null, harga: '3500.00' }])
    ).toEqual([{ id: '1', nama: 'X', jenis: 'MENU', kelompok: '', harga: 3500, varian: '' }]);
  });
});

describe('callOrderReader: X-API-Key header', () => {
  const okFetch = () =>
    vi.fn(async () => ({ ok: true, status: 200, json: async () => ({}), text: async () => '{}' }));

  it('sends X-API-Key when an API key is configured', async () => {
    const fetchImpl = okFetch();
    await callOrderReader('x', [], { fetchImpl, url: 'http://order-reader.test/p', apiKey: 'dummy-key' }).catch(() => {});
    expect(fetchImpl.mock.calls[0][1].headers['X-API-Key']).toBe('dummy-key');
  });

  it('omits X-API-Key when the API key is empty', async () => {
    const fetchImpl = okFetch();
    await callOrderReader('x', [], { fetchImpl, url: 'http://order-reader.test/p', apiKey: '' }).catch(() => {});
    expect(fetchImpl.mock.calls[0][1].headers).not.toHaveProperty('X-API-Key');
  });
});

describe('Migration 010: RLS & kiyaku_app least-privilege grants', () => {
  it('enables RLS, revokes public/anon/authenticated, and grants SELECT/INSERT/UPDATE + policy to kiyaku_app', () => {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const sqlPath = path.resolve(__dirname, '../../../../../database/migrations/010_log_parse_pesanan.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');

    expect(sql).toMatch(/ALTER TABLE public\.log_parse_pesanan ENABLE ROW LEVEL SECURITY;/i);
    expect(sql).toMatch(/REVOKE ALL ON TABLE public\.log_parse_pesanan FROM PUBLIC;/i);
    expect(sql).toMatch(/REVOKE ALL ON TABLE public\.log_parse_pesanan FROM anon;/i);
    expect(sql).toMatch(/REVOKE ALL ON TABLE public\.log_parse_pesanan FROM authenticated;/i);
    expect(sql).toMatch(/GRANT SELECT, INSERT, UPDATE ON public\.log_parse_pesanan TO kiyaku_app;/i);
    expect(sql).not.toMatch(/GRANT\s+[^;]*\b(DELETE|TRUNCATE)\b[^;]*ON\s+public\.log_parse_pesanan/i);
    expect(sql).toMatch(/CREATE POLICY log_parse_pesanan_kiyaku_app_all/i);
    expect(sql).toMatch(/TO kiyaku_app/i);
  });
});

describe('Order reader: outlet availability filtering & RBAC', () => {
  it('passes outletId to findActiveMenu and allows assigned KASIR', async () => {
    const findActiveMenu = vi.fn(async () => MENU_ROWS);
    const repo = {
      ...createInMemoryRepo(),
      findActiveMenu,
      findOutletById: vi.fn(async (id) => ({ id, isActive: true })),
    };
    const { app } = buildApp({
      repo,
      findAssignment: async (userId, outletId) =>
        userId === '10' && outletId === '1' ? { isOutletAdmin: false } : null,
    });

    const res = await request(app)
      .post('/api/v1/pesanan/baca')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({ text: '1x Mie Nyemek', outletId: '1' });

    expect(res.status).toBe(200);
    expect(findActiveMenu).toHaveBeenCalledWith({ outletId: '1', userId: '10', role: 'KASIR' });
  });

  it('forbids KASIR from querying an unassigned outlet (403) and allows ADMIN_PUSAT', async () => {
    const repo = {
      ...createInMemoryRepo(),
      findOutletById: vi.fn(async (id) => ({ id, isActive: true })),
    };
    const { app } = buildApp({
      repo,
      findAssignment: async (userId, outletId) =>
        userId === '10' && outletId === '1' ? { isOutletAdmin: false } : null,
    });

    const kasirRes = await request(app)
      .post('/api/v1/pesanan/baca')
      .set('Authorization', `Bearer ${makeToken('KASIR', '10', ['1'])}`)
      .send({ text: '1x Mie Nyemek', outletId: '2' });
    expect(kasirRes.status).toBe(403);

    const adminRes = await request(app)
      .post('/api/v1/pesanan/baca')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1', [])}`)
      .send({ text: '1x Mie Nyemek', outletId: '2' });
    expect(adminRes.status).toBe(200);
  });

  it('returns 404 when outletId is unknown or inactive, and 409 when outlet has no available products', async () => {
    const repoInactive = {
      ...createInMemoryRepo(),
      findOutletById: vi.fn(async () => ({ id: '99', isActive: false })),
    };
    const { app: appInactive } = buildApp({ repo: repoInactive });
    const res404 = await request(appInactive)
      .post('/api/v1/pesanan/baca')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1', [])}`)
      .send({ text: '1x Mie Nyemek', outletId: '99' });
    expect(res404.status).toBe(404);

    const repoEmpty = {
      ...createInMemoryRepo({ menu: [] }),
      findOutletById: vi.fn(async (id) => ({ id, isActive: true })),
    };
    const { app: appEmpty } = buildApp({ repo: repoEmpty });
    const res409 = await request(appEmpty)
      .post('/api/v1/pesanan/baca')
      .set('Authorization', `Bearer ${makeToken('ADMIN_PUSAT', '1', [])}`)
      .send({ text: '1x Mie Nyemek', outletId: '1' });
    expect(res409.status).toBe(409);
  });

  it('filters outlet_products with is_available = TRUE and active outlets in repository SQL', async () => {
    const repoPath = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      '../order-reader.repository.js'
    );
    const src = fs.readFileSync(repoPath, 'utf8');
    expect(src).toMatch(/FROM public\.outlet_products op/);
    expect(src).toMatch(/op\.is_available = TRUE/);
    expect(src).toMatch(/o\.is_active = TRUE/);
    expect(src).toMatch(/op\.outlet_id = \$1::bigint/);
    expect(src).toMatch(/uo\.user_id = \$1::bigint/);
  });
});

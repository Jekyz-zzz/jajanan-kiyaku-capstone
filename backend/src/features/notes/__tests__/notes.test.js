import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../../app.js';
import { signAccessToken } from '../../../shared/auth.middleware.js';
import { createNote, addItemsToNote } from '../notes.service.js';
import { parseWhatsappOrder } from '../whatsapp-parser.js';

const JWT_SECRET = 'test-jwt-secret-minimum-16-chars';

const PRODUCTS = [
  { id: '10000000-0000-4000-8000-000000000001', name: 'Seblak Original', category: 'seblak', sellingPrice: 12000, hppCost: 6500 },
  { id: '10000000-0000-4000-8000-000000000002', name: 'Seblak Komplit', category: 'seblak', sellingPrice: 18000, hppCost: 10000 },
  { id: '20000000-0000-4000-8000-000000000001', name: 'Topping Ceker', category: 'topping', sellingPrice: 4000, hppCost: 2000 },
  { id: '20000000-0000-4000-8000-000000000002', name: 'Topping Bakso', category: 'topping', sellingPrice: 4000, hppCost: 2200 },
  { id: '30000000-0000-4000-8000-000000000001', name: 'Es Teh Manis', category: 'drink', sellingPrice: 5000, hppCost: 1800 },
];

function createInMemoryNotesRepo({ hasOpenSession = true } = {}) {
  const notes = new Map();
  let counter = 1;

  return {
    notes,
    async getActiveProducts() {
      return PRODUCTS;
    },
    async getProductsByIds(ids) {
      return PRODUCTS.filter((p) => ids.includes(p.id));
    },
    async getOpenCashSession() {
      return hasOpenSession
        ? { id: '90000000-0000-4000-8000-000000000001', openingCash: 100000, status: 'open' }
        : null;
    },
    async listNotes({ status } = {}) {
      const all = [...notes.values()];
      return status ? all.filter((n) => n.status === status) : all;
    },
    async getNoteById(id) {
      return notes.get(id) ?? null;
    },
    async createNoteWithItems({ cashSessionId, createdBy, customerName, source, totalAmount, items }) {
      const id = `80000000-0000-4000-8000-00000000000${counter++}`;
      const note = {
        id,
        cashSessionId,
        createdBy,
        customerName: customerName ?? null,
        source,
        status: 'unpaid',
        paymentMethod: null,
        totalAmount,
        items,
      };
      notes.set(id, note);
      return note;
    },
    async addItemsToNote(noteId, { addedAmount, items }) {
      const existing = notes.get(noteId);
      existing.totalAmount += addedAmount;
      existing.items.push(...items);
      return existing;
    },
  };
}

describe('FR-002: WhatsApp Regex Parser', () => {
  it('parses customer name, quantities, spice levels, and toppings', () => {
    const rawText = [
      'Halo kak mau pesan',
      'Nama: Siti',
      '2x Seblak Original level 3 + ceker, bakso',
      '1 Es Teh Manis',
      'catatan random tidak dikenal',
    ].join('\n');

    const result = parseWhatsappOrder(rawText, PRODUCTS);

    expect(result.customerName).toBe('Siti');
    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toMatchObject({
      productId: '10000000-0000-4000-8000-000000000001',
      quantity: 2,
      spiceLevel: 'Level 3',
      estimatedSubtotal: 40000,
    });
    expect(result.items[0].toppings).toHaveLength(2);
    expect(result.items[1]).toMatchObject({
      productId: '30000000-0000-4000-8000-000000000001',
      quantity: 1,
      estimatedSubtotal: 5000,
    });
    expect(result.unmatchedLines).toEqual(['catatan random tidak dikenal']);
  });
});

describe('FR-002: Legacy Order Notes Isolation & Compatibility', () => {
  const legacyEmployeeToken = signAccessToken(
    { id: '22222222-2222-4222-8222-222222222222', name: 'kasir', email: 'kasir@legacy.local', role: 'employee' },
    { jwtSecret: JWT_SECRET }
  );
  const legacyOwnerToken = signAccessToken(
    { id: '11111111-1111-4111-8111-111111111111', name: 'owner', email: 'owner@legacy.local', role: 'owner' },
    { jwtSecret: JWT_SECRET }
  );
  const kasirToken = signAccessToken(
    { id: '2', name: 'Kasir', email: 'kasir@kiyaku.local', role: 'KASIR', outlets: [{ id: '1' }] },
    { jwtSecret: JWT_SECRET }
  );
  const adminPusatToken = signAccessToken(
    { id: '1', name: 'Admin Pusat', email: 'admin@kiyaku.local', role: 'ADMIN_PUSAT', outlets: [{ id: '1' }] },
    { jwtSecret: JWT_SECRET }
  );

  it('rejects legacy employee and owner JWT tokens with 401 ERR_AUTH_001', async () => {
    const repo = createInMemoryNotesRepo();
    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: JWT_SECRET },
      notesDeps: { repo },
    });

    const empRes = await request(app)
      .post('/api/v1/notes/parse-whatsapp')
      .set('Authorization', `Bearer ${legacyEmployeeToken}`)
      .send({ text: '1x Seblak Komplit lv 2 + ceker' });

    const ownerRes = await request(app)
      .get('/api/v1/notes')
      .set('Authorization', `Bearer ${legacyOwnerToken}`);

    expect(empRes.status).toBe(401);
    expect(empRes.body.error.code).toBe('ERR_AUTH_001');
    expect(ownerRes.status).toBe(401);
    expect(ownerRes.body.error.code).toBe('ERR_AUTH_001');
  });

  it('rejects unauthenticated requests to legacy notes endpoints with 401 ERR_AUTH_001', async () => {
    const repo = createInMemoryNotesRepo();
    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: JWT_SECRET },
      notesDeps: { repo },
    });

    const res = await request(app)
      .post('/api/v1/notes')
      .send({ items: [{ productId: '10000000-0000-4000-8000-000000000001', quantity: 1 }] });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('ERR_AUTH_001');
  });

  it('blocks valid KASIR tokens from isolated legacy notes endpoints (403 ERR_AUTH_002)', async () => {
    const repo = createInMemoryNotesRepo();
    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: JWT_SECRET },
      notesDeps: { repo },
    });

    const createRes = await request(app)
      .post('/api/v1/notes')
      .set('Authorization', `Bearer ${kasirToken}`)
      .send({ items: [{ productId: '10000000-0000-4000-8000-000000000001', quantity: 1 }] });

    expect(createRes.status).toBe(403);
    expect(createRes.body.error.code).toBe('ERR_AUTH_002');
  });

  it('blocks valid ADMIN_PUSAT tokens from isolated legacy notes endpoints (403 ERR_AUTH_002)', async () => {
    const repo = createInMemoryNotesRepo();
    const app = createApp({
      checkDb: async () => {},
      authDeps: { jwtSecret: JWT_SECRET },
      notesDeps: { repo },
    });

    const listRes = await request(app)
      .get('/api/v1/notes')
      .set('Authorization', `Bearer ${adminPusatToken}`);
    const parseRes = await request(app)
      .post('/api/v1/notes/parse-whatsapp')
      .set('Authorization', `Bearer ${adminPusatToken}`)
      .send({ text: '1x Seblak Original' });

    expect(listRes.status).toBe(403);
    expect(listRes.body.error.code).toBe('ERR_AUTH_002');
    expect(parseRes.status).toBe(403);
    expect(parseRes.body.error.code).toBe('ERR_AUTH_002');
  });

  it('preserves service-level cash session and settled-note guards without bypassing checks', async () => {
    const closedRepo = createInMemoryNotesRepo({ hasOpenSession: false });
    await expect(
      createNote(
        { items: [{ productId: '10000000-0000-4000-8000-000000000001', toppings: [], quantity: 1 }] },
        { id: '2' },
        closedRepo
      )
    ).rejects.toThrow('No open cash session found');

    const paidRepo = createInMemoryNotesRepo();
    paidRepo.notes.set('80000000-0000-4000-8000-000000000099', {
      id: '80000000-0000-4000-8000-000000000099',
      status: 'paid',
      totalAmount: 12000,
      items: [],
    });
    await expect(
      addItemsToNote(
        '80000000-0000-4000-8000-000000000099',
        { items: [{ productId: '30000000-0000-4000-8000-000000000001', toppings: [], quantity: 1 }] },
        paidRepo
      )
    ).rejects.toThrow('Cannot add items to a paid order note');
  });
});

import crypto from 'node:crypto';
import { pool, query } from '../../shared/db.js';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors.js';

function toCents(numericText) {
  const normalized = String(numericText ?? '0').trim();
  const [whole, frac = ''] = normalized.split('.');
  const padded = (frac + '00').slice(0, 2);
  return BigInt(whole) * 100n + BigInt(padded);
}

function fromCents(cents) {
  const sign = cents < 0n ? '-' : '';
  const abs = cents < 0n ? -cents : cents;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${sign}${whole}.${frac}`;
}

function qtyToMilli(qtyText) {
  const [whole, frac = ''] = String(qtyText).trim().split('.');
  const padded = (frac + '000').slice(0, 3);
  return BigInt(whole) * 1000n + BigInt(padded);
}

function generateTransactionNumber(prefix) {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

function mapPgError(err) {
  if (!err) return err;
  if (err.code === 'P0001') {
    return new ConflictError(err.message);
  }
  if (err.code === '23505') {
    return new ConflictError('Duplicate transaction or payment record');
  }
  if (err.code === '23503') {
    return new ValidationError('Referenced entity does not exist or violates outlet/session relation');
  }
  if (err.code === '23514') {
    return new ValidationError('Transaction values violate database check constraints');
  }
  return err;
}

function sanitizeDetailItem({
  hppSnapshotExact: _h,
  baseHppSnapshotExact: _b,
  packagingHppSnapshotExact: _p,
  operationalHppSnapshotExact: _o,
  finalHppSnapshotExact: _f,
  hppSnapshot: _hn,
  baseHppSnapshot: _bn,
  packagingHppSnapshot: _pn,
  operationalHppSnapshot: _on,
  finalHppSnapshot: _fn,
  ...safe
}) {
  return safe;
}

function sanitizeTransactionForRole(tx, role) {
  if (!tx) return null;
  if (role === 'ADMIN_PUSAT') return tx;
  return {
    ...tx,
    details: (tx.details || []).map(sanitizeDetailItem),
    ...(Array.isArray(tx.items) ? { items: tx.items.map(sanitizeDetailItem) } : {}),
  };
}

const TX_HEADER_SELECT = `
  t.id::text AS id,
  t.transaction_number AS "transactionNumber",
  t.transaction_type_id::text AS "transactionTypeId",
  tt.code AS "transactionTypeCode",
  tt.name AS "transactionTypeName",
  t.outlet_id::text AS "outletId",
  o.code AS "outletCode",
  o.name AS "outletName",
  t.cash_session_id::text AS "cashSessionId",
  t.sales_channel_id::text AS "salesChannelId",
  sc.code AS "salesChannelCode",
  sc.name AS "salesChannelName",
  t.expense_category_id::text AS "expenseCategoryId",
  ec.name AS "expenseCategoryName",
  t.source_account_id::text AS "sourceAccountId",
  t.destination_account_id::text AS "destinationAccountId",
  t.funding_source AS "fundingSource",
  t.funding_source_label AS "fundingSourceLabel",
  t.external_reference AS "externalReference",
  t.status,
  t.gross_amount::text AS "grossAmountExact",
  t.platform_fee::text AS "platformFeeExact",
  t.net_amount::text AS "netAmountExact",
  t.shipping_fee::text AS "shippingFeeExact",
  t.shipping_subsidy::text AS "shippingSubsidyExact",
  t.transaction_date AS "transactionDate",
  t.notes,
  t.created_by::text AS "createdBy",
  t.updated_by::text AS "updatedBy",
  t.created_at AS "createdAt",
  t.updated_at AS "updatedAt"
`;

const TX_HEADER_JOINS = `
  FROM public.transactions t
  JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
  LEFT JOIN public.outlets o ON o.id = t.outlet_id
  LEFT JOIN public.sales_channels sc ON sc.id = t.sales_channel_id
  LEFT JOIN public.expense_categories ec ON ec.id = t.expense_category_id
`;

/**
 * Validate that any Rp0 MENU item (e.g. M01 Seblak) in a SALE is accompanied by
 * valid active TOPPING items (> Rp0) in the same category with sufficient aggregate quantity.
 * TAMBAHAN and other MENU items do not satisfy this requirement.
 * @param {Array<{ itemType?: string, categoryId?: string | null, unitPriceCents: bigint, qtyMilli: bigint }>} resolvedItems
 */
export function validateZeroPriceMenuToppings(resolvedItems) {
  const requiredMilliByCat = new Map();
  const toppingMilliByCat = new Map();

  for (const item of resolvedItems) {
    const itemType = item.itemType ?? 'MENU';
    const catId = item.categoryId ? String(item.categoryId) : null;

    if (itemType === 'MENU' && item.unitPriceCents === 0n) {
      if (!catId) {
        throw new ValidationError('Rp0 MENU product requires a valid category and at least 1 valid TOPPING');
      }
      requiredMilliByCat.set(catId, (requiredMilliByCat.get(catId) ?? 0n) + item.qtyMilli);
    } else if (itemType === 'TOPPING' && item.unitPriceCents > 0n && catId) {
      toppingMilliByCat.set(catId, (toppingMilliByCat.get(catId) ?? 0n) + item.qtyMilli);
    }
  }

  for (const [catId, reqMilli] of requiredMilliByCat.entries()) {
    const availMilli = toppingMilliByCat.get(catId) ?? 0n;
    if (availMilli <= 0n || availMilli < reqMilli) {
      throw new ValidationError(
        'Rp0 MENU product requires at least 1 valid TOPPING with price > 0 in the same category and sufficient quantity'
      );
    }
  }
}

export const transactionsRepository = {
  sanitizeTransactionForRole,

  async findTransactions({
    role,
    userId,
    outletId,
    cashSessionId,
    status,
    transactionType,
    salesChannelId,
    startDate,
    endDate,
    limit,
    offset,
  }) {
    const conditions = [];
    const params = [];

    if (role === 'KASIR') {
      params.push(userId);
      conditions.push(
        `EXISTS (SELECT 1 FROM public.user_outlets uo WHERE uo.outlet_id = t.outlet_id AND uo.user_id = $${params.length}::bigint)`
      );
    }

    if (outletId) {
      params.push(outletId);
      conditions.push(`t.outlet_id = $${params.length}::bigint`);
    }
    if (cashSessionId) {
      params.push(cashSessionId);
      conditions.push(`t.cash_session_id = $${params.length}::bigint`);
    }
    if (status) {
      params.push(status);
      conditions.push(`t.status = $${params.length}`);
    }
    if (transactionType) {
      params.push(transactionType);
      conditions.push(`tt.code = $${params.length}`);
    }
    if (salesChannelId) {
      params.push(salesChannelId);
      conditions.push(`t.sales_channel_id = $${params.length}::bigint`);
    }
    if (startDate) {
      params.push(startDate);
      conditions.push(`(t.transaction_date AT TIME ZONE 'Asia/Jakarta')::date >= $${params.length}::date`);
    }
    if (endDate) {
      params.push(endDate);
      conditions.push(`(t.transaction_date AT TIME ZONE 'Asia/Jakarta')::date <= $${params.length}::date`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows: countRows } = await query(
      `SELECT COUNT(*)::int AS total
       ${TX_HEADER_JOINS}
       ${whereClause}`,
      params
    );
    const total = countRows[0]?.total ?? 0;

    const dataParams = [...params, limit, offset];
    const limitIdx = dataParams.length - 1;
    const offsetIdx = dataParams.length;

    const { rows } = await query(
      `SELECT ${TX_HEADER_SELECT},
         (SELECT pm.code
            FROM public.payments pay
            JOIN public.payment_methods pm ON pm.id = pay.payment_method_id
           WHERE pay.transaction_id = t.id
           ORDER BY pay.id ASC
           LIMIT 1) AS "paymentMethodCode"
       ${TX_HEADER_JOINS}
       ${whereClause}
       ORDER BY t.transaction_date DESC, t.id DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      dataParams
    );

    return { rows, total };
  },

  async findTransactionById(transactionId, client = null) {
    const exec = client ? client.query.bind(client) : query;
    const { rows } = await exec(
      `SELECT ${TX_HEADER_SELECT}
       ${TX_HEADER_JOINS}
       WHERE t.id = $1::bigint
       LIMIT 1`,
      [transactionId]
    );
    const header = rows[0];
    if (!header) return null;

    const [{ rows: details }, { rows: payments }, { rows: ledger }] = await Promise.all([
      exec(
        `SELECT
           td.id::text AS id,
           td.product_id::text AS "productId",
           p.sku,
           p.name AS "productName",
           p.hpp_method AS "hppMethod",
           td.quantity::text AS "quantityExact",
           td.unit_price::text AS "unitPriceExact",
           td.subtotal::text AS "subtotalExact",
           td.base_hpp_snapshot::text AS "baseHppSnapshotExact",
           td.hpp_snapshot::text AS "hppSnapshotExact",
           td.packaging_hpp_snapshot::text AS "packagingHppSnapshotExact",
           td.operational_hpp_snapshot::text AS "operationalHppSnapshotExact",
           td.final_hpp_snapshot::text AS "finalHppSnapshotExact"
         FROM public.transaction_details td
         JOIN public.products p ON p.id = td.product_id
         WHERE td.transaction_id = $1::bigint
         ORDER BY td.id ASC`,
        [transactionId]
      ),
      exec(
        `SELECT
           pay.id::text AS id,
           pay.payment_method_id::text AS "paymentMethodId",
           pm.code AS "paymentMethodCode",
           pm.name AS "paymentMethodName",
           pay.account_id::text AS "accountId",
           a.code AS "accountCode",
           pay.amount::text AS "amountExact",
           pay.paid_at AS "paidAt"
         FROM public.payments pay
         JOIN public.payment_methods pm ON pm.id = pay.payment_method_id
         JOIN public.accounts a ON a.id = pay.account_id
         WHERE pay.transaction_id = $1::bigint
         ORDER BY pay.id ASC`,
        [transactionId]
      ),
      exec(
        `SELECT
           at.id::text AS id,
           at.account_id::text AS "accountId",
           a.code AS "accountCode",
           at.movement_type AS "movementType",
           at.amount::text AS "amountExact",
           at.created_at AS "createdAt"
         FROM public.account_transactions at
         JOIN public.accounts a ON a.id = at.account_id
         WHERE at.transaction_id = $1::bigint
         ORDER BY at.id ASC`,
        [transactionId]
      ),
    ]);

    return { ...header, details, payments, ledger };
  },

  /**
   * Resolve active channel & product prices for SALE items inside a transaction.
   * WHATSAPP uses OFFLINE product prices; other channels use their own product_prices.
   */
  async resolveSalePricing(client, { outletId, salesChannelId, items }) {
    const { rows: chRows } = await client.query(
      `SELECT id::text AS id, code, name, is_online AS "isOnline", is_active AS "isActive"
       FROM public.sales_channels
       WHERE id = $1::bigint
       LIMIT 1`,
      [salesChannelId]
    );
    const channel = chRows[0];
    if (!channel || channel.isActive !== true) {
      throw new ValidationError('Sales channel is invalid or inactive');
    }

    let pricingChannelId = channel.id;
    if (channel.code === 'WHATSAPP') {
      const { rows: offRows } = await client.query(
        `SELECT id::text AS id FROM public.sales_channels WHERE code = 'OFFLINE' AND is_active = TRUE LIMIT 1`
      );
      if (!offRows[0]) {
        throw new ValidationError('OFFLINE sales channel is required for WhatsApp pricing');
      }
      pricingChannelId = offRows[0].id;
    }

    const productIds = [...new Set(items.map((i) => i.productId))];
    const { rows: prodRows } = await client.query(
      `SELECT
         p.id::text AS id,
         p.name,
         p.item_type AS "itemType",
         p.category_id::text AS "categoryId",
         p.hpp_method AS "hppMethod",
         p.is_active AS "isActive",
         op.is_available AS "isAvailable",
         pp.price::text AS "priceExact"
       FROM public.products p
       LEFT JOIN public.outlet_products op
         ON op.product_id = p.id AND op.outlet_id = $1::bigint
       LEFT JOIN public.product_prices pp
         ON pp.product_id = p.id AND pp.sales_channel_id = $2::bigint
       WHERE p.id = ANY($3::bigint[])`,
      [outletId, pricingChannelId, productIds]
    );

    const prodMap = new Map(prodRows.map((r) => [r.id, r]));
    let itemsSubtotalCents = 0n;
    const resolvedItems = [];

    for (const item of items) {
      const prod = prodMap.get(item.productId);
      if (!prod || prod.isActive !== true) {
        throw new ValidationError(`Product ${item.productId} not found or inactive`);
      }
      if (prod.isAvailable !== true) {
        throw new ValidationError(`Product ${item.productId} is not available at outlet ${outletId}`);
      }
      if (prod.priceExact === null || prod.priceExact === undefined) {
        throw new ValidationError(
          `Product ${item.productId} does not have a price for channel ${channel.code}`
        );
      }

      const unitPriceCents = toCents(prod.priceExact);
      const qtyMilli = qtyToMilli(item.quantity);
      const subtotalCents = (unitPriceCents * qtyMilli) / 1000n;
      itemsSubtotalCents += subtotalCents;

      resolvedItems.push({
        productId: prod.id,
        itemType: prod.itemType ?? 'MENU',
        categoryId: prod.categoryId ?? null,
        hppMethod: prod.hppMethod,
        quantity: item.quantity,
        qtyMilli,
        unitPriceCents,
        unitPriceExact: prod.priceExact,
        subtotalExact: fromCents(subtotalCents),
        customComponentIds: item.customComponentIds || [],
      });
    }

    validateZeroPriceMenuToppings(resolvedItems);

    return { channel, itemsSubtotalCents, resolvedItems };
  },

  async createSaleDraft({
    outletId,
    cashSessionId,
    salesChannelId,
    items,
    shippingFee,
    shippingSubsidy,
    platformFee,
    notes,
    transactionDate,
    createdBy,
  }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: sessionRows } = await client.query(
        `SELECT id::text AS id, outlet_id::text AS "outletId", status
         FROM public.cash_sessions
         WHERE id = $1::bigint
         FOR SHARE`,
        [cashSessionId]
      );
      if (!sessionRows[0] || sessionRows[0].outletId !== String(outletId) || sessionRows[0].status !== 'OPEN') {
        throw new ConflictError('An OPEN cash session belonging to this outlet is required');
      }

      const { channel, itemsSubtotalCents, resolvedItems } = await this.resolveSalePricing(client, {
        outletId,
        salesChannelId,
        items,
      });

      const shippingFeeCents = toCents(shippingFee);
      const shippingSubsidyCents = toCents(shippingSubsidy);
      if (channel.code !== 'WHATSAPP' && (shippingFeeCents > 0n || shippingSubsidyCents > 0n)) {
        throw new ValidationError('Shipping fee and subsidy are only allowed for WHATSAPP channel');
      }

      const grossCents = itemsSubtotalCents + shippingFeeCents;
      const platformFeeCents = toCents(platformFee);
      if (platformFeeCents > grossCents) {
        throw new ValidationError('platformFee cannot exceed grossAmount');
      }
      const netCents = grossCents - platformFeeCents;

      const { rows: typeRows } = await client.query(
        `SELECT id::text AS id FROM public.transaction_types WHERE code = 'SALE' LIMIT 1`
      );
      if (!typeRows[0]) throw new ValidationError('SALE transaction type not found');

      const txNum = generateTransactionNumber('SALE');
      const { rows: txRows } = await client.query(
        `INSERT INTO public.transactions
           (transaction_number, transaction_type_id, outlet_id, cash_session_id, sales_channel_id,
            status, gross_amount, platform_fee, net_amount, shipping_fee, shipping_subsidy,
            transaction_date, notes, created_by)
         VALUES ($1, $2::bigint, $3::bigint, $4::bigint, $5::bigint,
                 'DRAFT', $6::numeric(15,2), $7::numeric(15,2), $8::numeric(15,2),
                 $9::numeric(15,2), $10::numeric(15,2),
                 COALESCE($11::timestamptz, NOW()), $12, $13::bigint)
         RETURNING id::text AS id`,
        [
          txNum,
          typeRows[0].id,
          outletId,
          cashSessionId,
          salesChannelId,
          fromCents(grossCents),
          fromCents(platformFeeCents),
          fromCents(netCents),
          shippingFee,
          shippingSubsidy,
          transactionDate ?? null,
          notes ?? null,
          String(createdBy),
        ]
      );
      const txId = txRows[0].id;

      for (const item of resolvedItems) {
        const { rows: detailRows } = await client.query(
          `INSERT INTO public.transaction_details
             (transaction_id, product_id, quantity, unit_price, subtotal)
           VALUES ($1::bigint, $2::bigint, $3::numeric(15,3), $4::numeric(15,2), $5::numeric(15,2))
           RETURNING id::text AS id`,
          [txId, item.productId, item.quantity, item.unitPriceExact, item.subtotalExact]
        );

        for (const compId of item.customComponentIds) {
          await client.query(
            `INSERT INTO public.transaction_custom_details
               (transaction_detail_id, product_custom_component_id, quantity)
             VALUES ($1::bigint, $2::bigint, $3::numeric(15,4))`,
            [detailRows[0].id, compId, item.quantity]
          );
        }
      }

      await client.query('COMMIT');
      return this.findTransactionById(txId);
    } catch (err) {
      await client.query('ROLLBACK');
      throw mapPgError(err);
    } finally {
      client.release();
    }
  },

  async updateSaleDraft(transactionId, payload, updatedBy, authorizeFn) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: locked } = await client.query(
        `SELECT t.id::text AS id, t.outlet_id::text AS "outletId", t.status,
                t.sales_channel_id::text AS "salesChannelId",
                t.shipping_fee::text AS "shippingFeeExact",
                t.shipping_subsidy::text AS "shippingSubsidyExact",
                t.platform_fee::text AS "platformFeeExact",
                t.notes, tt.code AS "typeCode"
         FROM public.transactions t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         WHERE t.id = $1::bigint
         FOR UPDATE OF t`,
        [transactionId]
      );
      if (!locked[0]) throw new NotFoundError('Transaction not found');
      const existing = locked[0];
      if (authorizeFn) await authorizeFn(existing.outletId);
      if (existing.typeCode !== 'SALE') throw new ValidationError('Transaction is not a SALE');
      if (existing.status !== 'DRAFT') throw new ConflictError('Only DRAFT transactions can be updated');

      const targetChannelId = payload.salesChannelId ?? existing.salesChannelId;
      const shippingFee = payload.shippingFee ?? existing.shippingFeeExact;
      const shippingSubsidy = payload.shippingSubsidy ?? existing.shippingSubsidyExact;
      const platformFee = payload.platformFee ?? existing.platformFeeExact;

      let itemsSubtotalCents;
      if (payload.items) {
        await client.query(`DELETE FROM public.transaction_details WHERE transaction_id = $1::bigint`, [
          transactionId,
        ]);
        const resolved = await this.resolveSalePricing(client, {
          outletId: existing.outletId,
          salesChannelId: targetChannelId,
          items: payload.items,
        });
        itemsSubtotalCents = resolved.itemsSubtotalCents;
        if (resolved.channel.code !== 'WHATSAPP' && (toCents(shippingFee) > 0n || toCents(shippingSubsidy) > 0n)) {
          throw new ValidationError('Shipping fee and subsidy are only allowed for WHATSAPP channel');
        }
        for (const item of resolved.resolvedItems) {
          const { rows: detailRows } = await client.query(
            `INSERT INTO public.transaction_details
               (transaction_id, product_id, quantity, unit_price, subtotal)
             VALUES ($1::bigint, $2::bigint, $3::numeric(15,3), $4::numeric(15,2), $5::numeric(15,2))
             RETURNING id::text AS id`,
            [transactionId, item.productId, item.quantity, item.unitPriceExact, item.subtotalExact]
          );
          for (const compId of item.customComponentIds) {
            await client.query(
              `INSERT INTO public.transaction_custom_details
                 (transaction_detail_id, product_custom_component_id, quantity)
               VALUES ($1::bigint, $2::bigint, $3::numeric(15,4))`,
              [detailRows[0].id, compId, item.quantity]
            );
          }
        }
      } else {
        const { rows: sumRows } = await client.query(
          `SELECT COALESCE(SUM(subtotal), 0)::text AS sum FROM public.transaction_details WHERE transaction_id = $1::bigint`,
          [transactionId]
        );
        itemsSubtotalCents = toCents(sumRows[0].sum);
        const { rows: chRows } = await client.query(
          `SELECT code FROM public.sales_channels WHERE id = $1::bigint`,
          [targetChannelId]
        );
        if (chRows[0]?.code !== 'WHATSAPP' && (toCents(shippingFee) > 0n || toCents(shippingSubsidy) > 0n)) {
          throw new ValidationError('Shipping fee and subsidy are only allowed for WHATSAPP channel');
        }
      }

      const grossCents = itemsSubtotalCents + toCents(shippingFee);
      const platformFeeCents = toCents(platformFee);
      if (platformFeeCents > grossCents) {
        throw new ValidationError('platformFee cannot exceed grossAmount');
      }
      const netCents = grossCents - platformFeeCents;

      await client.query(
        `UPDATE public.transactions
         SET sales_channel_id = $2::bigint,
             gross_amount = $3::numeric(15,2),
             platform_fee = $4::numeric(15,2),
             net_amount = $5::numeric(15,2),
             shipping_fee = $6::numeric(15,2),
             shipping_subsidy = $7::numeric(15,2),
             notes = $8,
             updated_by = $9::bigint,
             updated_at = NOW()
         WHERE id = $1::bigint AND status = 'DRAFT'`,
        [
          transactionId,
          targetChannelId,
          fromCents(grossCents),
          fromCents(platformFeeCents),
          fromCents(netCents),
          shippingFee,
          shippingSubsidy,
          payload.notes !== undefined ? payload.notes : existing.notes,
          String(updatedBy),
        ]
      );

      await client.query('COMMIT');
      return this.findTransactionById(transactionId);
    } catch (err) {
      await client.query('ROLLBACK');
      throw mapPgError(err);
    } finally {
      client.release();
    }
  },

  async completeSaleAtomic(transactionId, { paymentMethodId, accountId, platformFee, notes }, userId, authorizeFn) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: locked } = await client.query(
        `SELECT t.id::text AS id, t.outlet_id::text AS "outletId", t.cash_session_id::text AS "cashSessionId",
                t.status, t.gross_amount::text AS "grossAmountExact", t.platform_fee::text AS "platformFeeExact",
                t.notes, tt.code AS "typeCode"
         FROM public.transactions t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         WHERE t.id = $1::bigint
         FOR UPDATE OF t`,
        [transactionId]
      );
      if (!locked[0]) throw new NotFoundError('Transaction not found');
      const tx = locked[0];
      if (authorizeFn) await authorizeFn(tx.outletId);
      if (tx.typeCode !== 'SALE') throw new ValidationError('Payments and SALE completion apply only to SALE');
      if (tx.status !== 'DRAFT') throw new ConflictError('Transaction is already finalized or cancelled');

      if (tx.cashSessionId) {
        const { rows: sRows } = await client.query(
          `SELECT status FROM public.cash_sessions WHERE id = $1::bigint FOR SHARE`,
          [tx.cashSessionId]
        );
        if (!sRows[0] || sRows[0].status !== 'OPEN') {
          throw new ConflictError('Associated cash session is no longer OPEN');
        }
      }

      const { rows: existingPay } = await client.query(
        `SELECT 1 FROM public.payments WHERE transaction_id = $1::bigint LIMIT 1`,
        [transactionId]
      );
      if (existingPay.length > 0) {
        throw new ConflictError('Payment already recorded for this transaction');
      }

      const effectivePlatformFee = platformFee ?? tx.platformFeeExact;
      const grossCents = toCents(tx.grossAmountExact);
      const feeCents = toCents(effectivePlatformFee);
      if (feeCents > grossCents) {
        throw new ValidationError('platformFee cannot exceed grossAmount');
      }
      const netAmountExact = fromCents(grossCents - feeCents);

      if (platformFee !== undefined || notes !== undefined) {
        await client.query(
          `UPDATE public.transactions
           SET platform_fee = $2::numeric(15,2),
               net_amount = $3::numeric(15,2),
               notes = COALESCE($4, notes),
               updated_by = $5::bigint,
               updated_at = NOW()
           WHERE id = $1::bigint AND status = 'DRAFT'`,
          [transactionId, effectivePlatformFee, netAmountExact, notes ?? null, String(userId)]
        );
      }

      await client.query(
        `INSERT INTO public.payments (transaction_id, payment_method_id, account_id, amount)
         VALUES ($1::bigint, $2::bigint, $3::bigint, $4::numeric(15,2))`,
        [transactionId, paymentMethodId, accountId, tx.grossAmountExact]
      );

      await client.query(
        `INSERT INTO public.account_transactions (transaction_id, account_id, movement_type, amount, created_by)
         VALUES ($1::bigint, $2::bigint, 'IN', $3::numeric(15,2), $4::bigint)`,
        [transactionId, accountId, netAmountExact, String(userId)]
      );

      await client.query(
        `UPDATE public.transactions
         SET status = 'COMPLETED', updated_by = $2::bigint, updated_at = NOW()
         WHERE id = $1::bigint AND status = 'DRAFT'`,
        [transactionId, String(userId)]
      );

      await client.query('COMMIT');
      return this.findTransactionById(transactionId);
    } catch (err) {
      await client.query('ROLLBACK');
      throw mapPgError(err);
    } finally {
      client.release();
    }
  },

  async createExpenseDraft({
    outletId,
    cashSessionId,
    expenseCategoryId,
    fundingSource,
    sourceAccountId,
    amount,
    notes,
    fundingSourceLabel,
    externalReference,
    transactionDate,
    createdBy,
  }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      if (fundingSource === 'INTERNAL' && !sourceAccountId) {
        throw new ValidationError('sourceAccountId is required for INTERNAL expense');
      }
      if (fundingSource === 'EXTERNAL' && sourceAccountId) {
        throw new ValidationError('sourceAccountId must not be provided for EXTERNAL expense');
      }

      if (cashSessionId) {
        const { rows: sessionRows } = await client.query(
          `SELECT id::text AS id, outlet_id::text AS "outletId", status
           FROM public.cash_sessions
           WHERE id = $1::bigint
           FOR SHARE`,
          [cashSessionId]
        );
        if (!sessionRows[0] || sessionRows[0].outletId !== String(outletId) || sessionRows[0].status !== 'OPEN') {
          throw new ConflictError('An OPEN cash session belonging to this outlet is required');
        }
      }

      const { rows: typeRows } = await client.query(
        `SELECT id::text AS id FROM public.transaction_types WHERE code = 'EXPENSE' LIMIT 1`
      );
      if (!typeRows[0]) throw new ValidationError('EXPENSE transaction type not found');

      const txNum = generateTransactionNumber('EXP');
      const { rows: txRows } = await client.query(
        `INSERT INTO public.transactions
           (transaction_number, transaction_type_id, outlet_id, cash_session_id, expense_category_id,
            source_account_id, funding_source, funding_source_label, external_reference,
            status, gross_amount, platform_fee, net_amount, transaction_date, notes, created_by)
         VALUES ($1, $2::bigint, $3::bigint, $4::bigint, $5::bigint,
                 $6::bigint, $7, $8, $9,
                 'DRAFT', $10::numeric(15,2), 0, $10::numeric(15,2),
                 COALESCE($11::timestamptz, NOW()), $12, $13::bigint)
         RETURNING id::text AS id`,
        [
          txNum,
          typeRows[0].id,
          outletId,
          cashSessionId ?? null,
          expenseCategoryId,
          sourceAccountId ?? null,
          fundingSource,
          fundingSourceLabel ?? null,
          externalReference ?? null,
          amount,
          transactionDate ?? null,
          notes ?? null,
          String(createdBy),
        ]
      );

      await client.query('COMMIT');
      return this.findTransactionById(txRows[0].id);
    } catch (err) {
      await client.query('ROLLBACK');
      throw mapPgError(err);
    } finally {
      client.release();
    }
  },

  async updateExpenseDraft(transactionId, payload, updatedBy, authorizeFn) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: locked } = await client.query(
        `SELECT t.id::text AS id, t.outlet_id::text AS "outletId", t.status,
                t.expense_category_id::text AS "expenseCategoryId",
                t.funding_source AS "fundingSource",
                t.source_account_id::text AS "sourceAccountId",
                t.gross_amount::text AS "amountExact",
                t.notes, t.funding_source_label AS "fundingSourceLabel",
                t.external_reference AS "externalReference",
                tt.code AS "typeCode"
         FROM public.transactions t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         WHERE t.id = $1::bigint
         FOR UPDATE OF t`,
        [transactionId]
      );
      if (!locked[0]) throw new NotFoundError('Expense not found');
      const existing = locked[0];
      if (authorizeFn) await authorizeFn(existing.outletId);
      if (existing.typeCode !== 'EXPENSE') throw new ValidationError('Transaction is not an EXPENSE');
      if (existing.status !== 'DRAFT') throw new ConflictError('Only DRAFT expenses can be updated');

      const nextFundingSource = payload.fundingSource ?? existing.fundingSource;
      const nextSourceAccountId =
        payload.sourceAccountId !== undefined ? payload.sourceAccountId : existing.sourceAccountId;

      if (nextFundingSource === 'INTERNAL' && !nextSourceAccountId) {
        throw new ValidationError('sourceAccountId is required for INTERNAL expense');
      }
      if (nextFundingSource === 'EXTERNAL' && nextSourceAccountId) {
        throw new ValidationError('sourceAccountId must be null for EXTERNAL expense');
      }

      const nextAmount = payload.amount ?? existing.amountExact;

      await client.query(
        `UPDATE public.transactions
         SET expense_category_id = $2::bigint,
             funding_source = $3,
             source_account_id = $4::bigint,
             gross_amount = $5::numeric(15,2),
             net_amount = $5::numeric(15,2),
             notes = $6,
             funding_source_label = $7,
             external_reference = $8,
             updated_by = $9::bigint,
             updated_at = NOW()
         WHERE id = $1::bigint AND status = 'DRAFT'`,
        [
          transactionId,
          payload.expenseCategoryId ?? existing.expenseCategoryId,
          nextFundingSource,
          nextSourceAccountId ?? null,
          nextAmount,
          payload.notes !== undefined ? payload.notes : existing.notes,
          payload.fundingSourceLabel !== undefined
            ? payload.fundingSourceLabel
            : existing.fundingSourceLabel,
          payload.externalReference !== undefined
            ? payload.externalReference
            : existing.externalReference,
          String(updatedBy),
        ]
      );

      await client.query('COMMIT');
      return this.findTransactionById(transactionId);
    } catch (err) {
      await client.query('ROLLBACK');
      throw mapPgError(err);
    } finally {
      client.release();
    }
  },

  async completeExpenseAtomic(transactionId, userId, authorizeFn) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: locked } = await client.query(
        `SELECT t.id::text AS id, t.outlet_id::text AS "outletId", t.status,
                t.funding_source AS "fundingSource",
                t.source_account_id::text AS "sourceAccountId",
                t.gross_amount::text AS "amountExact",
                tt.code AS "typeCode"
         FROM public.transactions t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         WHERE t.id = $1::bigint
         FOR UPDATE OF t`,
        [transactionId]
      );
      if (!locked[0]) throw new NotFoundError('Expense not found');
      const tx = locked[0];
      if (authorizeFn) await authorizeFn(tx.outletId);
      if (tx.typeCode !== 'EXPENSE') throw new ValidationError('Transaction is not an EXPENSE');
      if (tx.status !== 'DRAFT') throw new ConflictError('Expense is already finalized or cancelled');

      if (tx.fundingSource === 'INTERNAL') {
        await client.query(
          `INSERT INTO public.account_transactions (transaction_id, account_id, movement_type, amount, created_by)
           VALUES ($1::bigint, $2::bigint, 'OUT', $3::numeric(15,2), $4::bigint)`,
          [transactionId, tx.sourceAccountId, tx.amountExact, String(userId)]
        );
      }

      await client.query(
        `UPDATE public.transactions
         SET status = 'COMPLETED', updated_by = $2::bigint, updated_at = NOW()
         WHERE id = $1::bigint AND status = 'DRAFT'`,
        [transactionId, String(userId)]
      );

      await client.query('COMMIT');
      return this.findTransactionById(transactionId);
    } catch (err) {
      await client.query('ROLLBACK');
      throw mapPgError(err);
    } finally {
      client.release();
    }
  },

  async cancelDraftAtomic(transactionId, expectedTypeCode, userId, authorizeFn) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: locked } = await client.query(
        `SELECT t.id::text AS id, t.outlet_id::text AS "outletId", t.status, tt.code AS "typeCode"
         FROM public.transactions t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         WHERE t.id = $1::bigint
         FOR UPDATE OF t`,
        [transactionId]
      );
      if (!locked[0]) throw new NotFoundError('Transaction not found');
      const tx = locked[0];
      if (authorizeFn) await authorizeFn(tx.outletId);
      if (expectedTypeCode && tx.typeCode !== expectedTypeCode) {
        throw new ValidationError(`Transaction is not a ${expectedTypeCode}`);
      }
      if (tx.status !== 'DRAFT') {
        throw new ConflictError('Only DRAFT transactions can be cancelled');
      }

      await client.query(
        `UPDATE public.transactions
         SET status = 'CANCELLED', updated_by = $2::bigint, updated_at = NOW()
         WHERE id = $1::bigint AND status = 'DRAFT'`,
        [transactionId, String(userId)]
      );

      await client.query('COMMIT');
      return this.findTransactionById(transactionId);
    } catch (err) {
      await client.query('ROLLBACK');
      throw mapPgError(err);
    } finally {
      client.release();
    }
  },
};

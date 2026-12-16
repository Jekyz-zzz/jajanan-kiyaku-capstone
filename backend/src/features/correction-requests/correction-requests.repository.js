import crypto from 'node:crypto';
import { pool, query } from '../../shared/db.js';
import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors.js';
import { transactionsRepository } from '../transactions/transactions.repository.js';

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

function generateTransactionNumber(prefix) {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

function mapPgError(err) {
  if (!err) return err;
  if (err.code === 'P0001') return new ConflictError(err.message);
  if (err.code === '23505') return new ConflictError('Duplicate correction, reversal, or replacement record');
  if (err.code === '23503') return new ValidationError('Referenced entity does not exist or violates relation');
  if (err.code === '23514') return new ValidationError('Correction values violate database constraints');
  return err;
}

const REQ_SELECT = `
  cr.id::text AS id,
  cr.original_transaction_id::text AS "originalTransactionId",
  orig.transaction_number AS "originalTransactionNumber",
  cr.outlet_id::text AS "outletId",
  o.code AS "outletCode",
  o.name AS "outletName",
  cr.requested_by::text AS "requestedBy",
  req_u.name AS "requestedByName",
  cr.reviewed_by::text AS "reviewedBy",
  rev_u.name AS "reviewedByName",
  cr.reason,
  cr.proposed_payload AS "proposedPayload",
  cr.status,
  cr.review_notes AS "reviewNotes",
  cr.reversal_transaction_id::text AS "reversalTransactionId",
  rev_tx.transaction_number AS "reversalTransactionNumber",
  cr.replacement_transaction_id::text AS "replacementTransactionId",
  rep_tx.transaction_number AS "replacementTransactionNumber",
  cr.requested_at AS "requestedAt",
  cr.reviewed_at AS "reviewedAt",
  cr.executed_at AS "executedAt"
`;

const REQ_JOINS = `
  FROM public.transaction_correction_requests cr
  JOIN public.transactions orig ON orig.id = cr.original_transaction_id
  JOIN public.outlets o ON o.id = cr.outlet_id
  JOIN public.users req_u ON req_u.id = cr.requested_by
  LEFT JOIN public.users rev_u ON rev_u.id = cr.reviewed_by
  LEFT JOIN public.transactions rev_tx ON rev_tx.id = cr.reversal_transaction_id
  LEFT JOIN public.transactions rep_tx ON rep_tx.id = cr.replacement_transaction_id
`;

async function resolveSessionForReplacement(client, outletId, originalSessionId, explicitSessionId, required) {
  if (explicitSessionId) {
    const { rows } = await client.query(
      `SELECT id::text AS id, outlet_id::text AS "outletId", status
       FROM public.cash_sessions
       WHERE id = $1::bigint
       LIMIT 1`,
      [explicitSessionId]
    );
    const sess = rows[0];
    if (!sess || sess.outletId !== String(outletId) || sess.status !== 'OPEN') {
      throw new ConflictError('replacementCashSessionId must be an OPEN cash session for this outlet');
    }
    return sess.id;
  }

  if (originalSessionId) {
    const { rows } = await client.query(
      `SELECT id::text AS id, status FROM public.cash_sessions WHERE id = $1::bigint LIMIT 1`,
      [originalSessionId]
    );
    if (rows[0]?.status === 'OPEN') {
      return rows[0].id;
    }
  }

  const { rows: openRows } = await client.query(
    `SELECT id::text AS id
     FROM public.cash_sessions
     WHERE outlet_id = $1::bigint AND status = 'OPEN'
     ORDER BY opened_at DESC
     LIMIT 1`,
    [outletId]
  );
  if (openRows[0]) {
    return openRows[0].id;
  }

  if (required) {
    throw new ConflictError('An OPEN cash session for this outlet is required to issue a SALE replacement');
  }
  return null;
}

export const correctionRequestsRepository = {
  async findOriginalTransactionForAuth(transactionId) {
    const { rows } = await query(
      `SELECT t.id::text AS id, t.outlet_id::text AS "outletId", t.status, tt.code AS "typeCode"
       FROM public.transactions t
       JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
       WHERE t.id = $1::bigint
       LIMIT 1`,
      [transactionId]
    );
    return rows[0] ?? null;
  },

  async findCorrectionRequests({
    role,
    userId,
    outletId,
    status,
    originalTransactionId,
    limit = 20,
    offset = 0,
  }) {
    const conditions = [];
    const params = [];

    if (role !== 'ADMIN_PUSAT') {
      params.push(String(userId));
      conditions.push(
        `EXISTS (SELECT 1 FROM public.user_outlets uo WHERE uo.user_id = $${params.length}::bigint AND uo.outlet_id = cr.outlet_id)`
      );
    }
    if (outletId) {
      params.push(String(outletId));
      conditions.push(`cr.outlet_id = $${params.length}::bigint`);
    }
    if (status) {
      params.push(status);
      conditions.push(`cr.status = $${params.length}`);
    }
    if (originalTransactionId) {
      params.push(String(originalTransactionId));
      conditions.push(`cr.original_transaction_id = $${params.length}::bigint`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await query(
      `SELECT COUNT(*)::int AS total FROM public.transaction_correction_requests cr ${whereClause}`,
      params
    );

    const dataParams = [...params, limit, offset];
    const { rows } = await query(
      `SELECT ${REQ_SELECT}
       ${REQ_JOINS}
       ${whereClause}
       ORDER BY cr.requested_at DESC, cr.id DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return { rows, total: countRes.rows[0]?.total ?? 0 };
  },

  async findCorrectionRequestById(requestId, client = null) {
    const exec = client ? client.query.bind(client) : query;
    const { rows } = await exec(
      `SELECT ${REQ_SELECT}
       ${REQ_JOINS}
       WHERE cr.id = $1::bigint
       LIMIT 1`,
      [requestId]
    );
    const reqRow = rows[0];
    if (!reqRow) return null;

    const { rows: auditLogs } = await exec(
      `SELECT
         al.id::text AS id,
         al.transaction_id::text AS "transactionId",
         al.user_id::text AS "userId",
         u.name AS "userName",
         al.action,
         al.reason,
         al.old_values AS "oldValues",
         al.new_values AS "newValues",
         al.created_at AS "createdAt"
       FROM public.transaction_audit_logs al
       LEFT JOIN public.users u ON u.id = al.user_id
       WHERE al.transaction_id = $1::bigint
       ORDER BY al.created_at ASC, al.id ASC`,
      [reqRow.originalTransactionId]
    );

    return { ...reqRow, auditLogs };
  },

  async createCorrectionRequest({ originalTransactionId, requestedBy, reason, proposedPayload }, authorizeFn) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: txRows } = await client.query(
        `SELECT t.id::text AS id, t.outlet_id::text AS "outletId", t.status,
                tt.code AS "typeCode", t.reversal_of_transaction_id::text AS "reversalOfTransactionId",
                t.corrected_from_transaction_id::text AS "correctedFromTransactionId"
         FROM public.transactions t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         WHERE t.id = $1::bigint
         FOR UPDATE OF t`,
        [originalTransactionId]
      );
      const tx = txRows[0];
      if (!tx) throw new NotFoundError('Original transaction not found');
      if (authorizeFn) await authorizeFn(tx.outletId);

      if (tx.status !== 'COMPLETED') {
        throw new ConflictError('Only COMPLETED transactions can be submitted for correction');
      }
      if (!['SALE', 'EXPENSE'].includes(tx.typeCode)) {
        throw new ValidationError('Only SALE or EXPENSE transactions can be corrected');
      }
      if (tx.reversalOfTransactionId) {
        throw new ConflictError('Reversal transactions cannot be corrected');
      }
      if ((proposedPayload.transactionType || 'SALE') !== tx.typeCode) {
        throw new ValidationError(`proposedPayload.transactionType must match original transaction type (${tx.typeCode})`);
      }

      const { rows: existingLinks } = await client.query(
        `SELECT
           EXISTS (SELECT 1 FROM public.transactions WHERE reversal_of_transaction_id = $1::bigint) AS has_reversal,
           EXISTS (SELECT 1 FROM public.transactions WHERE corrected_from_transaction_id = $1::bigint) AS has_replacement,
           EXISTS (SELECT 1 FROM public.transaction_correction_requests WHERE original_transaction_id = $1::bigint AND status = 'PENDING') AS has_pending`,
        [originalTransactionId]
      );
      if (existingLinks[0].has_reversal || existingLinks[0].has_replacement) {
        throw new ConflictError('Transaction has already been reversed or corrected');
      }
      if (existingLinks[0].has_pending) {
        throw new ConflictError('Transaction already has a PENDING correction request');
      }

      const { rows: insRows } = await client.query(
        `INSERT INTO public.transaction_correction_requests
           (original_transaction_id, outlet_id, requested_by, reason, proposed_payload, status)
         VALUES ($1::bigint, $2::bigint, $3::bigint, $4, $5::jsonb, 'PENDING')
         RETURNING id::text AS id`,
        [originalTransactionId, tx.outletId, String(requestedBy), reason, JSON.stringify(proposedPayload)]
      );
      const reqId = insRows[0].id;

      await client.query(
        `INSERT INTO public.transaction_audit_logs
           (transaction_id, outlet_id, user_id, action, reason, new_values)
         VALUES ($1::bigint, $2::bigint, $3::bigint, 'CORRECTION_REQUESTED', $4, $5::jsonb)`,
        [
          originalTransactionId,
          tx.outletId,
          String(requestedBy),
          reason,
          JSON.stringify({ correctionRequestId: reqId, proposedPayload }),
        ]
      );

      await client.query('COMMIT');
      return this.findCorrectionRequestById(reqId);
    } catch (err) {
      await client.query('ROLLBACK');
      throw mapPgError(err);
    } finally {
      client.release();
    }
  },

  async rejectCorrectionRequestAtomic(requestId, { reviewedBy, reviewNotes }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: reqRows } = await client.query(
        `SELECT id::text AS id, original_transaction_id::text AS "originalTransactionId",
                outlet_id::text AS "outletId", status, reason
         FROM public.transaction_correction_requests
         WHERE id = $1::bigint
         FOR UPDATE`,
        [requestId]
      );
      const reqRow = reqRows[0];
      if (!reqRow) throw new NotFoundError('Correction request not found');
      if (reqRow.status !== 'PENDING') {
        throw new ConflictError('Only PENDING correction requests can be rejected');
      }

      await client.query(
        `UPDATE public.transaction_correction_requests
         SET status = 'REJECTED',
             reviewed_by = $2::bigint,
             reviewed_at = NOW(),
             review_notes = $3
         WHERE id = $1::bigint`,
        [requestId, String(reviewedBy), reviewNotes]
      );

      await client.query(
        `INSERT INTO public.transaction_audit_logs
           (transaction_id, outlet_id, user_id, action, reason, old_values, new_values)
         VALUES ($1::bigint, $2::bigint, $3::bigint, 'CORRECTION_REJECTED', $4, $5::jsonb, $6::jsonb)`,
        [
          reqRow.originalTransactionId,
          reqRow.outletId,
          String(reviewedBy),
          reviewNotes,
          JSON.stringify({ status: 'PENDING' }),
          JSON.stringify({ correctionRequestId: reqRow.id, status: 'REJECTED', reviewNotes }),
        ]
      );

      await client.query('COMMIT');
      return this.findCorrectionRequestById(requestId);
    } catch (err) {
      await client.query('ROLLBACK');
      throw mapPgError(err);
    } finally {
      client.release();
    }
  },

  async approveCorrectionRequestAtomic(requestId, { reviewedBy, reviewNotes, replacementCashSessionId }) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows: reqRows } = await client.query(
        `SELECT id::text AS id, original_transaction_id::text AS "originalTransactionId",
                outlet_id::text AS "outletId", reason, proposed_payload AS "proposedPayload", status
         FROM public.transaction_correction_requests
         WHERE id = $1::bigint
         FOR UPDATE`,
        [requestId]
      );
      const reqRow = reqRows[0];
      if (!reqRow) throw new NotFoundError('Correction request not found');
      if (reqRow.status !== 'PENDING') {
        throw new ConflictError('Only PENDING correction requests can be approved');
      }

      const { rows: origRows } = await client.query(
        `SELECT t.id::text AS id, t.outlet_id::text AS "outletId", t.cash_session_id::text AS "cashSessionId",
                t.status, tt.code AS "typeCode", t.funding_source AS "fundingSource",
                t.source_account_id::text AS "sourceAccountId",
                t.gross_amount::text AS "grossAmountExact",
                t.net_amount::text AS "netAmountExact"
         FROM public.transactions t
         JOIN public.transaction_types tt ON tt.id = t.transaction_type_id
         WHERE t.id = $1::bigint
         FOR UPDATE OF t`,
        [reqRow.originalTransactionId]
      );
      const orig = origRows[0];
      if (!orig || orig.status !== 'COMPLETED') {
        throw new ConflictError('Original transaction must be COMPLETED');
      }

      const { rows: dupRows } = await client.query(
        `SELECT
           EXISTS (SELECT 1 FROM public.transactions WHERE reversal_of_transaction_id = $1::bigint) AS has_reversal,
           EXISTS (SELECT 1 FROM public.transactions WHERE corrected_from_transaction_id = $1::bigint) AS has_replacement`,
        [orig.id]
      );
      if (dupRows[0].has_reversal || dupRows[0].has_replacement) {
        throw new ConflictError('Original transaction already has a reversal or replacement');
      }

      const payload = reqRow.proposedPayload;
      const isSale = orig.typeCode === 'SALE';
      const effectiveSessionId = await resolveSessionForReplacement(
        client,
        orig.outletId,
        orig.cashSessionId,
        replacementCashSessionId || payload.cashSessionId,
        isSale
      );

      // Reversal session: only link to original session if it is still OPEN, never to a CLOSED session
      let reversalSessionId = null;
      if (orig.cashSessionId) {
        const { rows: origSessRows } = await client.query(
          `SELECT status FROM public.cash_sessions WHERE id = $1::bigint`,
          [orig.cashSessionId]
        );
        if (origSessRows[0]?.status === 'OPEN') {
          reversalSessionId = orig.cashSessionId;
        }
      }

      // 1. Create & complete Reversal (unless EXPENSE EXTERNAL)
      let reversalTxId = null;
      if (isSale || orig.fundingSource === 'INTERNAL') {
        const { rows: adjTypeRows } = await client.query(
          `SELECT id::text AS id FROM public.transaction_types WHERE code = 'BALANCE_ADJUSTMENT' LIMIT 1`
        );
        if (!adjTypeRows[0]) throw new ValidationError('BALANCE_ADJUSTMENT transaction type not found');

        let reversalAmountExact;
        let sourceAccountId = null;
        let destinationAccountId = null;
        let movementType;

        if (isSale) {
          const { rows: payRows } = await client.query(
            `SELECT account_id::text AS "accountId"
             FROM public.payments
             WHERE transaction_id = $1::bigint
             LIMIT 1`,
            [orig.id]
          );
          if (!payRows[0]) throw new ConflictError('Original SALE is missing payment record');
          sourceAccountId = payRows[0].accountId;
          reversalAmountExact = orig.netAmountExact;
          movementType = 'OUT';
        } else {
          destinationAccountId = orig.sourceAccountId;
          reversalAmountExact = orig.grossAmountExact;
          movementType = 'IN';
        }

        const revNum = generateTransactionNumber('REV');
        const { rows: revTxRows } = await client.query(
          `INSERT INTO public.transactions
             (transaction_number, transaction_type_id, outlet_id, cash_session_id,
              source_account_id, destination_account_id, status,
              gross_amount, platform_fee, net_amount, reversal_of_transaction_id,
              correction_reason, transaction_date, notes, created_by)
           VALUES ($1, $2::bigint, $3::bigint, $4::bigint,
                   $5::bigint, $6::bigint, 'DRAFT',
                   $7::numeric(15,2), 0.00, $7::numeric(15,2), $8::bigint,
                   $9, NOW(), $10, $11::bigint)
           RETURNING id::text AS id`,
          [
            revNum,
            adjTypeRows[0].id,
            orig.outletId,
            reversalSessionId,
            sourceAccountId,
            destinationAccountId,
            reversalAmountExact,
            orig.id,
            reqRow.reason,
            `Reversal of transaction #${orig.id}: ${reqRow.reason}`,
            String(reviewedBy),
          ]
        );
        reversalTxId = revTxRows[0].id;

        await client.query(
          `INSERT INTO public.account_transactions
             (transaction_id, account_id, movement_type, amount, created_by)
           VALUES ($1::bigint, $2::bigint, $3, $4::numeric(15,2), $5::bigint)`,
          [reversalTxId, sourceAccountId || destinationAccountId, movementType, reversalAmountExact, String(reviewedBy)]
        );

        await client.query(
          `UPDATE public.transactions
           SET status = 'COMPLETED', updated_by = $2::bigint, updated_at = NOW()
           WHERE id = $1::bigint`,
          [reversalTxId, String(reviewedBy)]
        );
      }

      // 2. Create & complete Replacement Transaction
      let replacementTxId = null;
      if (isSale) {
        const { resolvedItems, itemsSubtotalCents, channel } = await transactionsRepository.resolveSalePricing(
          client,
          {
            outletId: orig.outletId,
            salesChannelId: payload.salesChannelId,
            items: payload.items,
          }
        );

        const shippingFeeExact = payload.shippingFee ?? '0.00';
        const shippingSubsidyExact = payload.shippingSubsidy ?? '0.00';
        const shippingFeeCents = toCents(shippingFeeExact);
        const shippingSubsidyCents = toCents(shippingSubsidyExact);
        if (channel.code !== 'WHATSAPP' && (shippingFeeCents > 0n || shippingSubsidyCents > 0n)) {
          throw new ValidationError('Shipping fee and subsidy are only allowed for WHATSAPP channel');
        }

        const grossCents = itemsSubtotalCents + shippingFeeCents;
        const platformFeeCents = toCents(payload.platformFee ?? '0.00');
        if (platformFeeCents > grossCents) {
          throw new ValidationError('platformFee cannot exceed grossAmount');
        }
        const netCents = grossCents - platformFeeCents;

        const { rows: saleTypeRows } = await client.query(
          `SELECT id::text AS id FROM public.transaction_types WHERE code = 'SALE' LIMIT 1`
        );
        const repNum = generateTransactionNumber('SALE');
        const { rows: repTxRows } = await client.query(
          `INSERT INTO public.transactions
             (transaction_number, transaction_type_id, outlet_id, cash_session_id, sales_channel_id,
              status, gross_amount, platform_fee, net_amount, shipping_fee, shipping_subsidy,
              corrected_from_transaction_id, correction_reason, transaction_date, notes, created_by)
           VALUES ($1, $2::bigint, $3::bigint, $4::bigint, $5::bigint,
                   'DRAFT', $6::numeric(15,2), $7::numeric(15,2), $8::numeric(15,2),
                   $9::numeric(15,2), $10::numeric(15,2),
                   $11::bigint, $12, NOW(), $13, $14::bigint)
           RETURNING id::text AS id`,
          [
            repNum,
            saleTypeRows[0].id,
            orig.outletId,
            effectiveSessionId,
            payload.salesChannelId,
            fromCents(grossCents),
            fromCents(platformFeeCents),
            fromCents(netCents),
            shippingFeeExact,
            shippingSubsidyExact,
            orig.id,
            reqRow.reason,
            payload.notes ?? null,
            String(reviewedBy),
          ]
        );
        replacementTxId = repTxRows[0].id;

        for (const item of resolvedItems) {
          const { rows: detailRows } = await client.query(
            `INSERT INTO public.transaction_details
               (transaction_id, product_id, quantity, unit_price, subtotal)
             VALUES ($1::bigint, $2::bigint, $3::numeric(15,3), $4::numeric(15,2), $5::numeric(15,2))
             RETURNING id::text AS id`,
            [replacementTxId, item.productId, item.quantity, item.unitPriceExact, item.subtotalExact]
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

        await client.query(
          `INSERT INTO public.payments (transaction_id, payment_method_id, account_id, amount)
           VALUES ($1::bigint, $2::bigint, $3::bigint, $4::numeric(15,2))`,
          [replacementTxId, payload.paymentMethodId, payload.accountId, fromCents(grossCents)]
        );
        await client.query(
          `INSERT INTO public.account_transactions (transaction_id, account_id, movement_type, amount, created_by)
           VALUES ($1::bigint, $2::bigint, 'IN', $3::numeric(15,2), $4::bigint)`,
          [replacementTxId, payload.accountId, fromCents(netCents), String(reviewedBy)]
        );
        await client.query(
          `UPDATE public.transactions
           SET status = 'COMPLETED', updated_by = $2::bigint, updated_at = NOW()
           WHERE id = $1::bigint`,
          [replacementTxId, String(reviewedBy)]
        );
      } else {
        if (payload.fundingSource === 'INTERNAL' && !payload.sourceAccountId) {
          throw new ValidationError('sourceAccountId is required for INTERNAL expense replacement');
        }
        if (payload.fundingSource === 'EXTERNAL' && payload.sourceAccountId) {
          throw new ValidationError('sourceAccountId must not be provided for EXTERNAL expense replacement');
        }

        const { rows: expTypeRows } = await client.query(
          `SELECT id::text AS id FROM public.transaction_types WHERE code = 'EXPENSE' LIMIT 1`
        );
        const repNum = generateTransactionNumber('EXP');
        const { rows: repTxRows } = await client.query(
          `INSERT INTO public.transactions
             (transaction_number, transaction_type_id, outlet_id, cash_session_id,
              expense_category_id, funding_source, source_account_id, funding_source_label,
              external_reference, status, gross_amount, platform_fee, net_amount,
              corrected_from_transaction_id, correction_reason, transaction_date, notes, created_by)
           VALUES ($1, $2::bigint, $3::bigint, $4::bigint,
                   $5::bigint, $6, $7::bigint, $8,
                   $9, 'DRAFT', $10::numeric(15,2), 0.00, $10::numeric(15,2),
                   $11::bigint, $12, NOW(), $13, $14::bigint)
           RETURNING id::text AS id`,
          [
            repNum,
            expTypeRows[0].id,
            orig.outletId,
            effectiveSessionId,
            payload.expenseCategoryId,
            payload.fundingSource,
            payload.sourceAccountId ?? null,
            payload.fundingSourceLabel ?? null,
            payload.externalReference ?? null,
            payload.amount,
            orig.id,
            reqRow.reason,
            payload.notes ?? null,
            String(reviewedBy),
          ]
        );
        replacementTxId = repTxRows[0].id;

        if (payload.fundingSource === 'INTERNAL') {
          await client.query(
            `INSERT INTO public.account_transactions (transaction_id, account_id, movement_type, amount, created_by)
             VALUES ($1::bigint, $2::bigint, 'OUT', $3::numeric(15,2), $4::bigint)`,
            [replacementTxId, payload.sourceAccountId, payload.amount, String(reviewedBy)]
          );
        }

        await client.query(
          `UPDATE public.transactions
           SET status = 'COMPLETED', updated_by = $2::bigint, updated_at = NOW()
           WHERE id = $1::bigint`,
          [replacementTxId, String(reviewedBy)]
        );
      }

      // 3. Mark correction request EXECUTED
      await client.query(
        `UPDATE public.transaction_correction_requests
         SET status = 'EXECUTED',
             reviewed_by = $2::bigint,
             reviewed_at = NOW(),
             review_notes = $3,
             reversal_transaction_id = $4::bigint,
             replacement_transaction_id = $5::bigint,
             executed_at = NOW()
         WHERE id = $1::bigint`,
        [requestId, String(reviewedBy), reviewNotes ?? null, reversalTxId, replacementTxId]
      );

      // 4. Audit log on original transaction
      await client.query(
        `INSERT INTO public.transaction_audit_logs
           (transaction_id, outlet_id, user_id, action, reason, old_values, new_values)
         VALUES ($1::bigint, $2::bigint, $3::bigint, 'CORRECTION_EXECUTED', $4, $5::jsonb, $6::jsonb)`,
        [
          orig.id,
          orig.outletId,
          String(reviewedBy),
          reqRow.reason,
          JSON.stringify({ status: 'PENDING' }),
          JSON.stringify({
            correctionRequestId: reqRow.id,
            status: 'EXECUTED',
            reversalTransactionId: reversalTxId,
            replacementTransactionId: replacementTxId,
            reviewNotes: reviewNotes ?? null,
          }),
        ]
      );

      await client.query('COMMIT');
      return this.findCorrectionRequestById(requestId);
    } catch (err) {
      await client.query('ROLLBACK');
      throw mapPgError(err);
    } finally {
      client.release();
    }
  },
};

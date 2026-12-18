import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCompleteSalePayload,
  validateAndComputeQrisPayment,
} from '../transactionCalculations.ts';

describe('Phase 5.29.6.1: QRIS calculator & completeSale payload', () => {
  it('computes QRIS gross, fee, and net accurately for zero, small, large, and rounded fees', () => {
    const noFee = validateAndComputeQrisPayment(50000, '');
    assert.equal(noFee.isValid, true);
    assert.equal(noFee.qrisGross, 50000);
    assert.equal(noFee.qrisAdminFee, 0);
    assert.equal(noFee.qrisNet, 50000);

    const zeroFee = validateAndComputeQrisPayment(50000, '0');
    assert.equal(zeroFee.isValid, true);
    assert.equal(zeroFee.qrisAdminFee, 0);
    assert.equal(zeroFee.qrisNet, 50000);

    const small = validateAndComputeQrisPayment(1000, '7');
    assert.equal(small.isValid, true);
    assert.equal(small.qrisNet, 993);

    const large = validateAndComputeQrisPayment(15000000, '105000');
    assert.equal(large.isValid, true);
    assert.equal(large.qrisNet, 14895000);

    const rounded = validateAndComputeQrisPayment(25000.4, '175.6');
    assert.equal(rounded.isValid, true);
    assert.equal(rounded.qrisGross, 25000);
    assert.equal(rounded.qrisAdminFee, 176);
    assert.equal(rounded.qrisNet, 24824);
  });

  it('rejects negative QRIS fee and fee exceeding gross', () => {
    const neg = validateAndComputeQrisPayment(50000, '-100');
    assert.equal(neg.isValid, false);

    const over = validateAndComputeQrisPayment(50000, '50001');
    assert.equal(over.isValid, false);
  });

  it('includes platformFee in completeSale payload only for valid positive QRIS fee and omits for cash/transfer', () => {
    const qrisWithFee = validateAndComputeQrisPayment(100000, '700');
    const qrisPayload = buildCompleteSalePayload({
      paymentMethod: 'qris',
      paymentMethodId: '3',
      accountId: '3',
      qrisCalc: qrisWithFee,
      notes: 'QRIS note',
    });
    assert.equal(qrisPayload.platformFee, '700.00');

    const qrisZero = validateAndComputeQrisPayment(100000, '0');
    assert.equal(
      buildCompleteSalePayload({
        paymentMethod: 'qris',
        paymentMethodId: '3',
        accountId: '3',
        qrisCalc: qrisZero,
      }).platformFee,
      undefined
    );

    const cashPayload = buildCompleteSalePayload({
      paymentMethod: 'tunai',
      paymentMethodId: '1',
      accountId: '1',
      qrisCalc: qrisWithFee,
    });
    assert.equal(cashPayload.platformFee, undefined);

    const transferPayload = buildCompleteSalePayload({
      paymentMethod: 'transfer',
      paymentMethodId: '2',
      accountId: '2',
      qrisCalc: qrisWithFee,
    });
    assert.equal(transferPayload.platformFee, undefined);
  });
});

import React, { useEffect, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  AlertCircle,
  Store,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { PrimaryButton } from '../common/PrimaryButton';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import { useOutletStore } from '../../hooks/useOutletStore';
import { isOutletMatch } from '../../data/outletStore';
import { isActiveExpense, getTransactionProductSales } from '../../utils/operationalMetrics';
import { CSV_DELIMITER, escapeCsvText, joinCsvLines, downloadCsvFile } from '../../utils/csvExport';
import {
  isCompletedTransaction,
  getChannelCategory,
  PaymentAccountType,
} from '../../data/transactionStore';

const PAYMENT_ACCOUNT_LABELS: Record<PaymentAccountType, string> = {
  kas_tunai: 'Kas Tunai',
  saldo_qris: 'Saldo QRIS',
  rekening_bank: 'Rekening Bank',
};

const getPaymentAccountLabel = (account: PaymentAccountType | string): string =>
  PAYMENT_ACCOUNT_LABELS[account as PaymentAccountType] || account;

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export type ExportReportScope = 'semua' | 'penjualan' | 'keuangan';

export interface ExportReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultScope?: ExportReportScope;
  periodLabel?: string;
  startDate?: Date;
  endDate?: Date;
}

export const ExportReportModal: React.FC<ExportReportModalProps> = ({
  isOpen,
  onClose,
  defaultScope = 'semua',
  periodLabel = 'Bulan Ini',
  startDate,
  endDate,
}) => {
  const { transactions, expenses } = useTransactionStore();
  const { outlets, activeOutletId } = useOutletStore();

  const [format, setFormat] = useState<'csv' | 'pdf'>('csv');
  const [scope, setScope] = useState<ExportReportScope>(defaultScope);
  const [selectedOutlet, setSelectedOutlet] = useState<string>(activeOutletId || 'all');
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setScope(defaultScope);
      setSelectedOutlet(activeOutletId || 'all');
      setExportSuccess(false);
      setExportError(null);
    }
  }, [isOpen, defaultScope, activeOutletId]);

  const selectedOutletObj = outlets.find((o) => o.id === selectedOutlet);
  const selectedOutletTarget =
    selectedOutlet === 'all' ? 'all' : selectedOutletObj?.name || selectedOutlet;

  // Compute effective date range if not passed
  const effectiveStart = startDate || new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const effectiveEnd = endDate || new Date();

  // Filter actual completed transactions in period & outlet
  const filteredTxs = transactions.filter((t) => {
    if (!isCompletedTransaction(t.status)) return false;
    const d = new Date(t.createdAt);
    if (d < effectiveStart || d > effectiveEnd) return false;
    if (selectedOutlet !== 'all' && !isOutletMatch(t.outlet, selectedOutletTarget)) return false;
    return true;
  });

  // Filter active expenses in period & outlet (Semua Outlet only included when filter is 'all')
  const filteredExps = expenses.filter((e) => {
    if (!isActiveExpense(e)) return false;
    const d = new Date(e.date);
    if (d < effectiveStart || d > effectiveEnd) return false;
    return isOutletMatch(e.outlet, selectedOutletTarget);
  });

  // Calculations
  const totalOmzet = filteredTxs.reduce((sum, t) => sum + t.totalAmount, 0);
  const totalProductSales = filteredTxs.reduce((sum, t) => sum + getTransactionProductSales(t), 0);
  const totalExtraFees = filteredTxs.reduce((sum, t) => sum + Math.max(0, t.extraFee || 0), 0);
  const totalOrders = filteredTxs.length;
  const totalHpp = filteredTxs.reduce((sum, t) => sum + t.totalHpp, 0);
  const totalGrossProfit = totalProductSales - totalHpp;

  const totalExpense = filteredExps.reduce((sum, e) => sum + e.amount, 0);
  const totalNonHppExpense = filteredExps
    .filter((e) => e.category !== 'Bahan Baku' && e.category !== 'Kemasan')
    .reduce((sum, e) => sum + e.amount, 0);
  // Laba setelah biaya operasional = Gross Profit Produk + Pendapatan Ongkir - Beban Operasional (termasuk pengantaran aktual)
  const netProfit = totalGrossProfit + totalExtraFees - totalNonHppExpense;

  // Product sales breakdown (grouped by stable productId with productName fallback for legacy records)
  const productSalesMap = new Map<
    string,
    { id: string; name: string; category: string; qty: number; revenue: number }
  >();
  filteredTxs.forEach((tx) => {
    tx.items.forEach((item) => {
      const key = item.productId || item.productName;
      const existing = productSalesMap.get(key) || {
        id: key,
        name: item.productName,
        category: item.category,
        qty: 0,
        revenue: 0,
      };
      existing.qty += item.quantity;
      existing.revenue += item.subtotalPrice;
      productSalesMap.set(key, existing);
    });
  });
  const productSalesList = Array.from(productSalesMap.values()).sort(
    (a, b) => b.revenue - a.revenue
  );

  // Channel breakdown
  const offlineSales = filteredTxs
    .filter((t) => getChannelCategory(t.channel) === 'Offline Store')
    .reduce((sum, t) => sum + t.totalAmount, 0);
  const onlineSales = filteredTxs
    .filter((t) => getChannelCategory(t.channel) === 'Online Store')
    .reduce((sum, t) => sum + t.totalAmount, 0);

  const handleDownload = () => {
    setIsExporting(true);
    setExportError(null);

    const dateNowStr = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const outletName =
      selectedOutlet === 'all'
        ? 'Konsolidasi Seluruh Outlet'
        : selectedOutletObj?.name || selectedOutlet;

    if (format === 'csv') {
      const d = CSV_DELIMITER;
      const lines: string[] = [
        'JAJANAN KIYAKU - LAPORAN AKTIVITAS USAHA',
        `Periode Laporan${d}${escapeCsvText(`${periodLabel} (${effectiveStart.toLocaleDateString('id-ID')} s.d. ${effectiveEnd.toLocaleDateString('id-ID')})`)}`,
        `Outlet Cabang${d}${escapeCsvText(outletName)}`,
        `Tanggal Ekspor${d}${escapeCsvText(dateNowStr)}`,
        '',
      ];

      // Scope 1: Ringkasan Usaha / Keuangan
      if (scope === 'semua' || scope === 'keuangan') {
        lines.push('=== RINGKASAN USAHA & KEUANGAN ===');
        lines.push(['Metrik', 'Nilai (Rp)', 'Keterangan'].join(d));
        lines.push(`Pendapatan Penjualan Produk (Net Diskon)${d}${totalProductSales}${d}Pendapatan produk setelah diskon (tanpa ongkir)`);
        lines.push(`Pendapatan Ongkir WhatsApp (Operasional Lainnya)${d}${totalExtraFees}${d}Pendapatan ongkir pesanan WhatsApp (bukan pendapatan produk)`);
        lines.push(`Total Pendapatan Operasional${d}${totalOmzet}${d}Penjualan produk ditambah pendapatan ongkir`);
        lines.push(`Total HPP (Harga Pokok Penjualan)${d}${totalHpp}${d}Biaya bahan & kemasan terjual`);
        lines.push(`Laba Kotor Produk (Gross Profit Produk)${d}${totalGrossProfit}${d}Penjualan produk dikurangi HPP (tidak termasuk ongkir)`);
        lines.push(`Beban Operasional Usaha${d}${totalNonHppExpense}${d}Pengeluaran operasional non-HPP termasuk biaya pengantaran aktual`);
        lines.push(`Laba Setelah Biaya Operasional${d}${netProfit}${d}Gross profit produk + pendapatan ongkir - beban operasional`);
        lines.push(`Total Pengeluaran Kas${d}${totalExpense}${d}Semua transaksi kas keluar`);
        lines.push(`Jumlah Transaksi Selesai${d}${totalOrders}${d}Pesanan tercatat`);
        lines.push('');

        lines.push('=== RINCIAN PENGELUARAN KAS ===');
        lines.push(['Tanggal', 'Judul Pengeluaran', 'Kategori', 'Akun Bayar', 'Outlet', 'Nominal (Rp)', 'PIC', 'Status'].join(d));
        filteredExps.forEach((e) => {
          lines.push(
            [
              escapeCsvText(new Date(e.date).toLocaleDateString('id-ID')),
              escapeCsvText(e.title),
              escapeCsvText(e.category),
              escapeCsvText(getPaymentAccountLabel(e.paymentAccount)),
              escapeCsvText(e.outlet || '-'),
              e.amount,
              escapeCsvText(e.pic),
              escapeCsvText(e.status),
            ].join(d)
          );
        });
        lines.push('');
      }

      // Scope 2: Penjualan
      if (scope === 'semua' || scope === 'penjualan') {
        lines.push('=== KINERJA PENJUALAN KANAL ===');
        lines.push(['Kanal Penjualan', 'Total Omzet (Rp)', 'Persentase'].join(d));
        lines.push(
          `Offline Store (Dine-In & Takeaway)${d}${offlineSales}${d}${
            totalOmzet > 0 ? ((offlineSales / totalOmzet) * 100).toFixed(1) : 0
          }%`
        );
        lines.push(
          `Online Store (GoFood GrabFood WhatsApp)${d}${onlineSales}${d}${
            totalOmzet > 0 ? ((onlineSales / totalOmzet) * 100).toFixed(1) : 0
          }%`
        );
        lines.push('');

        lines.push('=== RINCIAN PENJUALAN PRODUK ===');
        lines.push(['Peringkat', 'Nama Produk', 'Kategori', 'Jumlah Terjual', 'Total Penjualan (Rp)', 'Kontribusi (%)'].join(d));
        productSalesList.forEach((p, idx) => {
          const pct = totalOmzet > 0 ? ((p.revenue / totalOmzet) * 100).toFixed(1) : '0';
          lines.push(
            [
              idx + 1,
              escapeCsvText(p.name),
              escapeCsvText(p.category),
              p.qty,
              p.revenue,
              `${pct}%`,
            ].join(d)
          );
        });
        lines.push('');
      }

      const csv = joinCsvLines(lines);
      downloadCsvFile(
        csv,
        `Laporan_Kiyaku_${scope}_${periodLabel.replace(/\s+/g, '_')}.csv`
      );

      setIsExporting(false);
      setExportSuccess(true);
      setTimeout(() => {
        setExportSuccess(false);
        onClose();
      }, 1000);
      return;
    }

    // PDF Print Friendly Window (dibuka langsung dari event klik agar tidak terblokir popup blocker)
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      setIsExporting(false);
      setExportError('Pop-up cetak diblokir browser. Izinkan pop-up untuk mencetak laporan PDF.');
      return;
    }

    const offlinePct = totalOmzet > 0 ? ((offlineSales / totalOmzet) * 100).toFixed(1) : '0';
    const onlinePct = totalOmzet > 0 ? ((onlineSales / totalOmzet) * 100).toFixed(1) : '0';

    const financeSectionHtml =
      scope === 'semua' || scope === 'keuangan'
        ? `
          <div class="section-title">Ringkasan Laporan Keuangan</div>
          <table>
            <thead>
              <tr>
                <th>Metrik Keuangan</th>
                <th class="text-right">Nilai (Rp)</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Pendapatan Penjualan Produk (Net Diskon)</td>
                <td class="text-right">Rp ${totalProductSales.toLocaleString('id-ID')}</td>
                <td>Pendapatan produk setelah diskon (tanpa ongkir)</td>
              </tr>
              <tr>
                <td>Pendapatan Ongkir WhatsApp (Operasional Lainnya)</td>
                <td class="text-right">Rp ${totalExtraFees.toLocaleString('id-ID')}</td>
                <td>Pendapatan ongkir pesanan WhatsApp (bukan pendapatan produk)</td>
              </tr>
              <tr>
                <td>Total Pendapatan Operasional</td>
                <td class="text-right">Rp ${totalOmzet.toLocaleString('id-ID')}</td>
                <td>${totalOrders} transaksi selesai (penjualan produk + ongkir)</td>
              </tr>
              <tr>
                <td>Total HPP (Harga Pokok Penjualan)</td>
                <td class="text-right">Rp ${totalHpp.toLocaleString('id-ID')}</td>
                <td>Biaya bahan & kemasan terjual</td>
              </tr>
              <tr>
                <td>Laba Kotor Produk (Gross Profit Produk)</td>
                <td class="text-right">Rp ${totalGrossProfit.toLocaleString('id-ID')}</td>
                <td>Penjualan produk dikurangi HPP (tanpa ongkir)</td>
              </tr>
              <tr>
                <td>Beban Operasional Usaha</td>
                <td class="text-right">Rp ${totalNonHppExpense.toLocaleString('id-ID')}</td>
                <td>Pengeluaran operasional non-HPP termasuk pengantaran aktual</td>
              </tr>
              <tr>
                <td><strong>Laba Setelah Biaya Operasional</strong></td>
                <td class="text-right"><strong>Rp ${netProfit.toLocaleString('id-ID')}</strong></td>
                <td>Gross profit produk + pendapatan ongkir - beban operasional</td>
              </tr>
              <tr>
                <td>Total Pengeluaran Kas</td>
                <td class="text-right">Rp ${totalExpense.toLocaleString('id-ID')}</td>
                <td>${filteredExps.length} transaksi pengeluaran aktif</td>
              </tr>
            </tbody>
          </table>

          <div class="section-title">Rincian Pengeluaran Kas</div>
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Tanggal</th>
                <th>Judul Pengeluaran</th>
                <th>Kategori</th>
                <th>Akun Bayar</th>
                <th>Outlet</th>
                <th>PIC</th>
                <th class="text-right">Nominal</th>
              </tr>
            </thead>
            <tbody>
              ${
                filteredExps.length > 0
                  ? filteredExps
                      .map(
                        (e, idx) => `
                          <tr>
                            <td>${idx + 1}</td>
                            <td>${escapeHtml(new Date(e.date).toLocaleDateString('id-ID'))}</td>
                            <td>${escapeHtml(e.title)}</td>
                            <td>${escapeHtml(e.category)}</td>
                            <td>${escapeHtml(getPaymentAccountLabel(e.paymentAccount))}</td>
                            <td>${escapeHtml(e.outlet || '-')}</td>
                            <td>${escapeHtml(e.pic)}</td>
                            <td class="text-right">Rp ${e.amount.toLocaleString('id-ID')}</td>
                          </tr>
                        `
                      )
                      .join('')
                  : `<tr><td colspan="8" style="text-align:center;color:#64748B;">Tidak ada pengeluaran aktif pada periode dan outlet ini.</td></tr>`
              }
            </tbody>
          </table>
        `
        : '';

    const salesSectionHtml =
      scope === 'semua' || scope === 'penjualan'
        ? `
          <div class="section-title">Kinerja Penjualan Kanal</div>
          <table>
            <thead>
              <tr>
                <th>Kanal Penjualan</th>
                <th class="text-right">Total Omzet</th>
                <th class="text-right">Kontribusi</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Offline Store (Dine-In & Takeaway)</td>
                <td class="text-right">Rp ${offlineSales.toLocaleString('id-ID')}</td>
                <td class="text-right">${offlinePct}%</td>
              </tr>
              <tr>
                <td>Online Store (GoFood, GrabFood, WhatsApp)</td>
                <td class="text-right">Rp ${onlineSales.toLocaleString('id-ID')}</td>
                <td class="text-right">${onlinePct}%</td>
              </tr>
            </tbody>
          </table>

          <div class="section-title">Detail Penjualan Produk</div>
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Nama Produk</th>
                <th>Kategori</th>
                <th class="text-right">Jumlah Terjual</th>
                <th class="text-right">Total Penjualan</th>
                <th class="text-right">Kontribusi</th>
              </tr>
            </thead>
            <tbody>
              ${
                productSalesList.length > 0
                  ? productSalesList
                      .map(
                        (p, idx) => `
                          <tr>
                            <td>${idx + 1}</td>
                            <td>${escapeHtml(p.name)}</td>
                            <td>${escapeHtml(p.category)}</td>
                            <td class="text-right">${p.qty} porsi</td>
                            <td class="text-right">Rp ${p.revenue.toLocaleString('id-ID')}</td>
                            <td class="text-right">${
                              totalOmzet > 0 ? ((p.revenue / totalOmzet) * 100).toFixed(1) : '0'
                            }%</td>
                          </tr>
                        `
                      )
                      .join('')
                  : `<tr><td colspan="6" style="text-align:center;color:#64748B;">Belum ada penjualan produk pada periode dan outlet ini.</td></tr>`
              }
            </tbody>
          </table>
        `
        : '';

    printWindow.document.open();
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Laporan Kiyaku - ${escapeHtml(periodLabel)}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #1C1635; }
          h1 { margin: 0 0 4px 0; font-size: 20px; color: #1C1635; }
          .subtitle { color: #64748B; font-size: 12px; margin-bottom: 20px; }
          .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
          .card { border: 1px solid #E2E8F0; padding: 12px; border-radius: 8px; background: #F8FAFC; }
          .card-title { font-size: 10px; color: #64748B; text-transform: uppercase; font-weight: bold; }
          .card-val { font-size: 16px; font-weight: bold; margin-top: 4px; color: #1C1635; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 11px; }
          th, td { border: 1px solid #E2E8F0; padding: 8px 10px; text-align: left; }
          th { background-color: #F1F5F9; font-weight: 600; }
          .text-right { text-align: right; }
          .section-title { font-size: 13px; font-weight: bold; margin: 18px 0 8px 0; border-bottom: 2px solid #6C47FF; padding-bottom: 4px; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <h1>JAJANAN KIYAKU - LAPORAN AKTIVITAS USAHA</h1>
        <div class="subtitle">Periode: ${escapeHtml(periodLabel)} (${escapeHtml(effectiveStart.toLocaleDateString('id-ID'))} s.d. ${escapeHtml(effectiveEnd.toLocaleDateString('id-ID'))}) • Outlet: ${escapeHtml(outletName)} • Dicetak: ${escapeHtml(dateNowStr)}</div>

        <div class="summary-grid">
          <div class="card">
            <div class="card-title">Total Omzet</div>
            <div class="card-val">Rp ${totalOmzet.toLocaleString('id-ID')}</div>
          </div>
          <div class="card">
            <div class="card-title">Harga Pokok Penjualan (HPP)</div>
            <div class="card-val">Rp ${totalHpp.toLocaleString('id-ID')}</div>
          </div>
          <div class="card">
            <div class="card-title">Beban Operasional</div>
            <div class="card-val">Rp ${totalNonHppExpense.toLocaleString('id-ID')}</div>
          </div>
          <div class="card">
            <div class="card-title">Keuntungan Bersih</div>
            <div class="card-val" style="color: #6C47FF;">Rp ${netProfit.toLocaleString('id-ID')}</div>
          </div>
        </div>

        ${financeSectionHtml}
        ${salesSectionHtml}
      </body>
      </html>
    `);
    printWindow.document.close();

    setTimeout(() => {
      try {
        printWindow.focus();
        printWindow.print();
      } catch {
        // Browser handled focus/print lifecycle separately
      }
      setIsExporting(false);
      setExportSuccess(true);
      setTimeout(() => {
        setExportSuccess(false);
        onClose();
      }, 1000);
    }, 250);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Export Laporan Usaha"
      icon={
        <div className="w-9 h-9 rounded-2xl bg-[#EDE7F6] flex items-center justify-center text-[#3C21B7]">
          <Download className="w-5 h-5" />
        </div>
      }
      maxWidth="md"
    >
      <div className="space-y-4 my-2">
        {/* Scope Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Cakupan Laporan
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setScope('semua')}
              className={`p-2.5 rounded-xl border text-center font-semibold transition-all ${
                scope === 'semua'
                  ? 'border-[#6C47FF] bg-[#6C47FF]/5 text-[#6C47FF]'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              Rekap Lengkap
            </button>
            <button
              type="button"
              onClick={() => setScope('penjualan')}
              className={`p-2.5 rounded-xl border text-center font-semibold transition-all ${
                scope === 'penjualan'
                  ? 'border-[#6C47FF] bg-[#6C47FF]/5 text-[#6C47FF]'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              Penjualan
            </button>
            <button
              type="button"
              onClick={() => setScope('keuangan')}
              className={`p-2.5 rounded-xl border text-center font-semibold transition-all ${
                scope === 'keuangan'
                  ? 'border-[#6C47FF] bg-[#6C47FF]/5 text-[#6C47FF]'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              Keuangan
            </button>
          </div>
        </div>

        {/* Format Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Format Dokumen
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setFormat('csv')}
              className={`p-3 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                format === 'csv'
                  ? 'border-[#6C47FF] bg-[#6C47FF]/5 text-[#6C47FF] ring-1 ring-[#6C47FF]'
                  : 'border-slate-200/80 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <FileSpreadsheet className="w-5 h-5 text-[#6C47FF] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold leading-none">Excel (CSV)</p>
                <p className="text-[10px] text-slate-400 mt-1">Data tabular rapi untuk spreadsheet</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFormat('pdf')}
              className={`p-3 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                format === 'pdf'
                  ? 'border-[#6C47FF] bg-[#6C47FF]/5 text-[#6C47FF] ring-1 ring-[#6C47FF]'
                  : 'border-slate-200/80 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <FileText className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold leading-none">PDF Print Ready</p>
                <p className="text-[10px] text-slate-400 mt-1">Format dokumen siap cetak</p>
              </div>
            </button>
          </div>
        </div>

              {exportError && (
                <div className="mb-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{exportError}</span>
                </div>
              )}

              {/* Outlet Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Cakupan Outlet
          </label>
          <div className="relative">
            <Store className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <select
              value={selectedOutlet}
              onChange={(e) => setSelectedOutlet(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200/80 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#6C47FF]"
            >
              <option value="all">Semua Outlet ({outlets.length} Outlet)</option>
              {outlets.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}{o.status !== 'Aktif' ? ' (Nonaktif)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Action Button */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <PrimaryButton variant="outline" size="sm" onClick={onClose}>
            Batal
          </PrimaryButton>
          <PrimaryButton
            variant="secondary"
            size="sm"
            icon={Download}
            isLoading={isExporting}
            onClick={handleDownload}
          >
            {exportSuccess ? 'Selesai!' : `Unduh Dokumen ${format.toUpperCase()}`}
          </PrimaryButton>
        </div>
      </div>
    </Modal>
  );
};

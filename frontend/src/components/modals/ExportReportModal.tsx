import React, { useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  CheckCircle2,
  Calendar,
  Store,
  Layers,
} from 'lucide-react';
import { OUTLETS } from '../../data/mockData';
import { Modal } from '../common/Modal';
import { PrimaryButton } from '../common/PrimaryButton';
import { useTransactionStore } from '../../hooks/useTransactionStore';
import { useInventoryStore } from '../../hooks/useInventoryStore';
import {
  isCompletedTransaction,
  getChannelCategory,
} from '../../data/transactionStore';
import { getStockStatus } from '../../data/inventoryStore';

export type ExportReportScope = 'semua' | 'penjualan' | 'keuangan' | 'persediaan';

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
  const { transactions, expenses, accounts } = useTransactionStore();
  const { ingredients } = useInventoryStore();

  const [format, setFormat] = useState<'csv' | 'pdf'>('csv');
  const [scope, setScope] = useState<ExportReportScope>(defaultScope);
  const [selectedOutlet, setSelectedOutlet] = useState('all');
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);

  // Compute effective date range if not passed
  const effectiveStart = startDate || new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const effectiveEnd = endDate || new Date();

  // Filter actual completed transactions in period & outlet
  const filteredTxs = transactions.filter((t) => {
    if (!isCompletedTransaction(t.status)) return false;
    const d = new Date(t.createdAt);
    if (d < effectiveStart || d > effectiveEnd) return false;
    if (selectedOutlet !== 'all' && t.outlet !== selectedOutlet) return false;
    return true;
  });

  // Filter active expenses in period & outlet
  const filteredExps = expenses.filter((e) => {
    if (e.status === 'Dibatalkan') return false;
    const d = new Date(e.date);
    if (d < effectiveStart || d > effectiveEnd) return false;
    if (selectedOutlet !== 'all' && e.outlet !== selectedOutlet && e.outlet !== 'Semua Gerai' && e.outlet !== 'Semua Outlet')
      return false;
    return true;
  });

  // Calculations
  const totalOmzet = filteredTxs.reduce((sum, t) => sum + t.totalAmount, 0);
  const totalOrders = filteredTxs.length;
  const totalHpp = filteredTxs.reduce((sum, t) => sum + t.totalHpp, 0);
  const totalGrossProfit = totalOmzet - totalHpp;

  const totalExpense = filteredExps.reduce((sum, e) => sum + e.amount, 0);
  const totalNonHppExpense = filteredExps
    .filter((e) => e.category !== 'Bahan Baku' && e.category !== 'Kemasan')
    .reduce((sum, e) => sum + e.amount, 0);
  const netProfit = totalGrossProfit - totalNonHppExpense;

  // Product sales breakdown
  const productSalesMap = new Map<
    string,
    { name: string; category: string; qty: number; revenue: number }
  >();
  filteredTxs.forEach((tx) => {
    tx.items.forEach((item) => {
      const existing = productSalesMap.get(item.productName) || {
        name: item.productName,
        category: item.category,
        qty: 0,
        revenue: 0,
      };
      existing.qty += item.quantity;
      existing.revenue += item.subtotalPrice;
      productSalesMap.set(item.productName, existing);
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

  // Inventory value
  const totalInventoryValue = ingredients.reduce(
    (sum, ing) => sum + ing.stockQuantity * ing.unitPrice,
    0
  );

  const handleDownload = () => {
    setIsExporting(true);

    setTimeout(() => {
      const dateNowStr = new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      const outletName =
        selectedOutlet === 'all'
          ? 'Konsolidasi Seluruh Outlet'
          : OUTLETS.find((o) => o.id === selectedOutlet)?.name || selectedOutlet;

      if (format === 'csv') {
        let csv = '\uFEFF'; // UTF-8 BOM for Microsoft Excel compatibility
        csv += 'JAJANAN KIYAKU - LAPORAN AKTIVITAS USAHA\n';
        csv += `Periode Laporan;${periodLabel} (${effectiveStart.toLocaleDateString('id-ID')} s.d. ${effectiveEnd.toLocaleDateString('id-ID')})\n`;
        csv += `Outlet Cabang;${outletName}\n`;
        csv += `Tanggal Ekspor;${dateNowStr}\n\n`;

        // Scope 1: Ringkasan Usaha / Keuangan
        if (scope === 'semua' || scope === 'keuangan') {
          csv += '=== RINGKASAN USAHA & KEUANGAN ===\n';
          csv += 'Metrik;Nilai (Rp);Keterangan\n';
          csv += `Total Omzet (Penjualan);${totalOmzet};Total pesanan selesai\n`;
          csv += `Total HPP (Harga Pokok Penjualan);${totalHpp};Biaya bahan & kemasan terjual\n`;
          csv += `Keuntungan Kotor;${totalGrossProfit};Omzet dikurangi HPP\n`;
          csv += `Beban Operasional Usaha;${totalNonHppExpense};Beban gaji listrik sewa utilitas\n`;
          csv += `Keuntungan Bersih;${netProfit};Laba bersih realisasi usaha\n`;
          csv += `Total Pengeluaran Kas;${totalExpense};Semua transaksi kas keluar\n`;
          csv += `Jumlah Transaksi Selesai;${totalOrders};Pesanan tercatat\n\n`;

          csv += '=== RINCIAN PENGELUARAN KAS ===\n';
          csv += 'Tanggal;Judul Pengeluaran;Kategori;Akun Bayar;Nominal (Rp);PIC;Status\n';
          filteredExps.forEach((e) => {
            csv += `"${new Date(e.date).toLocaleDateString('id-ID')}";"${e.title}";"${e.category}";"${e.paymentAccount}";${e.amount};"${e.pic}";"${e.status}"\n`;
          });
          csv += '\n';
        }

        // Scope 2: Penjualan
        if (scope === 'semua' || scope === 'penjualan') {
          csv += '=== KINERJA PENJUALAN KANAL ===\n';
          csv += 'Kanal Penjualan;Total Omzet (Rp);Persentase\n';
          csv += `Offline Store (Dine-In & Takeaway);${offlineSales};${
            totalOmzet > 0 ? ((offlineSales / totalOmzet) * 100).toFixed(1) : 0
          }%\n`;
          csv += `Online Store (GoFood GrabFood WhatsApp);${onlineSales};${
            totalOmzet > 0 ? ((onlineSales / totalOmzet) * 100).toFixed(1) : 0
          }%\n\n`;

          csv += '=== RINCIAN PENJUALAN PRODUK ===\n';
          csv += 'Peringkat;Nama Produk;Kategori;Jumlah Terjual;Total Penjualan (Rp);Kontribusi (%)\n';
          productSalesList.forEach((p, idx) => {
            const pct = totalOmzet > 0 ? ((p.revenue / totalOmzet) * 100).toFixed(1) : '0';
            csv += `${idx + 1};"${p.name}";"${p.category}";${p.qty};${p.revenue};${pct}%\n`;
          });
          csv += '\n';
        }

        // Scope 3: Persediaan
        if (scope === 'semua' || scope === 'persediaan') {
          csv += '=== LAPORAN PERSEDIAAN BAHAN BAKU ===\n';
          csv += `Total Nilai Persediaan Bahan:;Rp ${totalInventoryValue.toLocaleString('id-ID')}\n`;
          csv += 'Nama Bahan;Kategori;Stok Tersedia;Satuan;Stok Minimum;Harga Satuan (Rp);Status\n';
          ingredients.forEach((ing) => {
            const st = getStockStatus(ing.stockQuantity, ing.minStock);
            csv += `"${ing.name}";"${ing.category}";${ing.stockQuantity};"${ing.unit}";${ing.minStock};${ing.unitPrice};"${st}"\n`;
          });
          csv += '\n';
        }

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Laporan_Kiyaku_${scope}_${periodLabel.replace(/\s+/g, '_')}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } else {
        // PDF Print Friendly Window
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
              <title>Laporan Kiyaku - ${periodLabel}</title>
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
              <div class="subtitle">Periode: ${periodLabel} • Outlet: ${outletName} • Dicetak: ${dateNowStr}</div>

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

              ${
                scope === 'semua' || scope === 'penjualan'
                  ? `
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
                    ${productSalesList
                      .map(
                        (p, idx) => `
                      <tr>
                        <td>${idx + 1}</td>
                        <td>${p.name}</td>
                        <td>${p.category}</td>
                        <td class="text-right">${p.qty} porsi</td>
                        <td class="text-right">Rp ${p.revenue.toLocaleString('id-ID')}</td>
                        <td class="text-right">${
                          totalOmzet > 0 ? ((p.revenue / totalOmzet) * 100).toFixed(1) : 0
                        }%</td>
                      </tr>
                    `
                      )
                      .join('')}
                  </tbody>
                </table>
              `
                  : ''
              }

              ${
                scope === 'semua' || scope === 'persediaan'
                  ? `
                <div class="section-title">Posisi Persediaan Bahan Baku</div>
                <table>
                  <thead>
                    <tr>
                      <th>Nama Bahan</th>
                      <th>Kategori</th>
                      <th class="text-right">Stok Fisik</th>
                      <th class="text-right">Batas Min.</th>
                      <th class="text-right">Harga Satuan</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${ingredients
                      .map((ing) => {
                        const st = getStockStatus(ing.stockQuantity, ing.minStock);
                        return `
                        <tr>
                          <td>${ing.name}</td>
                          <td>${ing.category}</td>
                          <td class="text-right">${ing.stockQuantity} ${ing.unit}</td>
                          <td class="text-right">${ing.minStock} ${ing.unit}</td>
                          <td class="text-right">Rp ${ing.unitPrice.toLocaleString('id-ID')}</td>
                          <td>${st}</td>
                        </tr>
                      `;
                      })
                      .join('')}
                  </tbody>
                </table>
              `
                  : ''
              }

              <script>
                window.onload = function() { window.print(); };
              </script>
            </body>
            </html>
          `);
          printWindow.document.close();
        } else {
          window.print();
        }
      }

      setIsExporting(false);
      setExportSuccess(true);
      setTimeout(() => {
        setExportSuccess(false);
        onClose();
      }, 1000);
    }, 600);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Export Laporan Usaha"
      subtitle={`Data aktual periode ${periodLabel}`}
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
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setScope('semua')}
              className={`p-2.5 rounded-xl border text-left font-semibold transition-all ${
                scope === 'semua'
                  ? 'border-[#6C47FF] bg-[#6C47FF]/5 text-[#6C47FF]'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              📊 Rekap Lengkap Usaha
            </button>
            <button
              type="button"
              onClick={() => setScope('penjualan')}
              className={`p-2.5 rounded-xl border text-left font-semibold transition-all ${
                scope === 'penjualan'
                  ? 'border-[#6C47FF] bg-[#6C47FF]/5 text-[#6C47FF]'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              🥟 Laporan Penjualan
            </button>
            <button
              type="button"
              onClick={() => setScope('keuangan')}
              className={`p-2.5 rounded-xl border text-left font-semibold transition-all ${
                scope === 'keuangan'
                  ? 'border-[#6C47FF] bg-[#6C47FF]/5 text-[#6C47FF]'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              💰 Laporan Keuangan
            </button>
            <button
              type="button"
              onClick={() => setScope('persediaan')}
              className={`p-2.5 rounded-xl border text-left font-semibold transition-all ${
                scope === 'persediaan'
                  ? 'border-[#6C47FF] bg-[#6C47FF]/5 text-[#6C47FF]'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              📦 Laporan Persediaan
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
              {OUTLETS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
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

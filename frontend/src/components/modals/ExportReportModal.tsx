import React, { useState } from 'react';
import { 
  Download, 
  FileSpreadsheet, 
  FileText, 
  CheckCircle2, 
  Calendar, 
  Store
} from 'lucide-react';
import { OUTLETS } from '../../data/mockData';
import { Modal } from '../common/Modal';
import { PrimaryButton } from '../common/PrimaryButton';

export interface ExportReportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ExportReportModal: React.FC<ExportReportModalProps> = ({ isOpen, onClose }) => {
  const [format, setFormat] = useState<'csv' | 'pdf'>('csv');
  const [period, setPeriod] = useState('Oktober 2026 (Bulan Berjalan)');
  const [selectedOutlet, setSelectedOutlet] = useState('all');
  const [isExporting, setIsExporting] = useState(false);
  const [exportSuccess, setExportSuccess] = useState(false);

  const handleDownload = () => {
    setIsExporting(true);

    setTimeout(() => {
      if (format === 'csv') {
        const csvContent = 
          'data:text/csv;charset=utf-8,' +
          'Laporan Keuangan & Penjualan - Jajanan Kiyaku\n' +
          `Periode: ${period}\n` +
          `Gerai: ${selectedOutlet === 'all' ? 'Konsolidasi Semua Gerai' : selectedOutlet}\n\n` +
          'Metrik Finansial,Nilai (Rp),Persentase / Margin,Keterangan\n' +
          '1. Total Penjualan,Rp 48.750.000,100%,Total penjualan seluruh gerai & kanal pemesanan\n' +
          '2. Harga Pokok Penjualan (HPP),Rp 18.230.000,37.4%,Bahan baku langsung dan kemasan produk terjual\n' +
          '3. Laba Kotor,Rp 30.520.000,62.6%,Total Penjualan dikurangi HPP (Target min 60%)\n' +
          '4. Beban Operasional Usaha,Rp 18.230.000,37.4%,Gaji karyawan listrik gas elpiji dan sewa gerai\n' +
          '5. Laba Bersih Usaha,Rp 12.290.000,25.2%,Laba setelah seluruh beban operasional\n' +
          '6. Saldo Kas Menurut Catatan,Rp 45.200.000,-,Saldo kas menurut pembukuan sistem\n' +
          '7. Saldo Kas Aktual,Rp 45.200.000,-,Fisik kas laci gerai dan rekening operasional\n' +
          '8. Selisih Kas,Rp 0,-,Kondisi kas klop dan seimbang\n\n' +
          'Produk Terlaris,Jumlah Produk Terjual,Nilai Penjualan,Kontribusi Penjualan per Produk\n' +
          'Risoles Smoked Beef Mayo,1.480 porsi,Rp 14.060.000,42.5%\n' +
          'Dimsum Ayam Udang Premium,1.120 porsi,Rp 10.528.000,31.8%\n' +
          'Gorengan Crispy & Cireng,890 porsi,Rp 5.429.000,16.4%\n' +
          'Es Kopi Susu Aren Kiyaku,420 porsi,Rp 3.080.000,9.3%\n';

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', `Laporan_Keuangan_Kiyaku_${period.replace(/\s+/g, '_')}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        window.print();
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
      title="Ekspor Laporan Keuangan"
      subtitle="Unduh Rekap Omzet, HPP, & Margin Jajanan Kiyaku"
      icon={
        <div className="w-9 h-9 rounded-2xl bg-[#EDE7F6] flex items-center justify-center text-[#3C21B7]">
          <Download className="w-5 h-5" />
        </div>
      }
      maxWidth="md"
    >
      <div className="space-y-4 my-2">
        {/* Format Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">
            Format Dokumen
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setFormat('csv')}
              className={`p-3 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                format === 'csv'
                  ? 'border-[#8B63DA] bg-[#FAF7FD] text-[#3C21B7] ring-1 ring-[#8B63DA]'
                  : 'border-slate-200/80 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <FileSpreadsheet className="w-5 h-5 text-[#8B63DA] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold leading-none">CSV / Excel</p>
                <p className="text-[10px] text-slate-400 mt-1">Data tabular mentah untuk analisis akuntan</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFormat('pdf')}
              className={`p-3 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
                format === 'pdf'
                  ? 'border-[#8B63DA] bg-[#FAF7FD] text-[#3C21B7] ring-1 ring-[#8B63DA]'
                  : 'border-slate-200/80 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <FileText className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold leading-none">PDF Print Ready</p>
                <p className="text-[10px] text-slate-400 mt-1">Format ringkasan siap cetak & tanda tangan</p>
              </div>
            </button>
          </div>
        </div>

        {/* Periode Laporan */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Periode Laporan
          </label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200/80 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#8B63DA]"
            >
              <option value="Oktober 2026 (Bulan Berjalan)">Oktober 2026 (Bulan Berjalan)</option>
              <option value="September 2026">September 2026</option>
              <option value="Kuartal 3 (Juli - September 2026)">Kuartal 3 (Juli - September 2026)</option>
              <option value="Tahun Berjalan (YTD 2026)">Tahun Berjalan (YTD 2026)</option>
            </select>
          </div>
        </div>

        {/* Outlet Selector */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Cakupan Gerai Cabang
          </label>
          <div className="relative">
            <Store className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <select
              value={selectedOutlet}
              onChange={(e) => setSelectedOutlet(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200/80 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#8B63DA]"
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
          <PrimaryButton
            variant="outline"
            size="sm"
            onClick={onClose}
          >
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

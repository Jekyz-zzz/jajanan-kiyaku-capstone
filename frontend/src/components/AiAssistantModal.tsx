import React, { useState } from 'react';
import { X, Sparkles, Send, Bot, Check, ArrowRight, Lightbulb, TrendingUp, AlertTriangle } from 'lucide-react';
import { AI_INSIGHTS } from '../data/mockData';

interface AiAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AiAssistantModal: React.FC<AiAssistantModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const [selectedPrompt, setSelectedPrompt] = useState<string>(
    'Bagaimana tren margin kotor menu camilan Kiyaku dalam 3 bulan terakhir?'
  );
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string; details?: string[] }>>([
    {
      role: 'user',
      text: 'Bagaimana tren margin kotor menu camilan Kiyaku dalam 3 bulan terakhir?',
    },
    {
      role: 'assistant',
      text: 'Berdasarkan data konsolidasi 4 outlet Kiyaku (Warung Pusat Rumah, CFD Kerkof Stand 1 & 2, CFD Jl. Ibrahim Adjie):',
      details: [
        '✨ Sistem Jajanan Kiyaku siap mencatat transaksi operasional perdana.',
        '💡 Seluruh 7 katalog menu dan 4 titik outlet telah terkonfigurasi dengan status Aktif.',
        '⭐ Menu Utama: Udang Keju, Dimsum Goreng Keju Lumer, Takoyaki, Seblak Prasmanan, Matcha, Cokelat, dan Minuman Lainnya.',
        '📋 Rekomendasi Aksi: Tentukan harga jual dan resep HPP di modul Produk & HPP untuk mengaktifkan pemantauan margin laba otomatis.',
      ],
    },
  ]);
  const [customInput, setCustomInput] = useState('');

  const quickPrompts = [
    'Bagaimana cara mengoptimalkan margin HPP menu Kiyaku?',
    'Bagaimana kesiapan operasional outlet dan stand CFD?',
    'Rekomendasi pencatatan transaksi perdana kasir',
    'Tips manajemen persediaan bahan baku & topping seblak',
  ];

  const handleAsk = (questionText: string) => {
    setSelectedPrompt(questionText);
    const userMsg = { role: 'user' as const, text: questionText };
    
    // Simulate smart business analysis response
    let assistantMsg = {
      role: 'assistant' as const,
      text: `Panduan AI Kiyaku untuk: "${questionText}"`,
      details: [
        '🔍 Input pesanan penjualan melalui tombol Tambah Transaksi di kasir POS untuk mengaktifkan pelacakan omzet otomatis.',
        '📦 Rincian komposisi bahan baku dan topping dapat diatur langsung pada modul Produk & HPP.',
        '💰 Pastikan setiap pengeluaran dicatat dengan akun kas yang sesuai agar saldo kas selalu sinkron.',
      ],
    };

    if (questionText.includes('stok') || questionText.includes('persediaan') || questionText.includes('bahan')) {
      assistantMsg.details = [
        '🦐 Udang Kupas & Keju: Pastikan perhitungan HPP dan harga jual porsi terkonfigurasi dengan tepat.',
        '🍲 Topping Seblak: Atur biaya dan takaran bahan topping di modul Produk & HPP.',
        '⏰ Pantau arus kas belanja bahan berkala pada modul Keuangan.',
      ];
    } else if (questionText.includes('outlet') || questionText.includes('gerai') || questionText.includes('CFD')) {
      assistantMsg.details = [
        'Warung Pusat Rumah: Sebagai pusat dapur produksi dan penjualan harian utama.',
        'CFD Kerkof (Stand 1 & 2): Maksimalkan stok porsi cepat saji seperti Takoyaki dan Dimsum Goreng.',
        'CFD Jl. Ibrahim Adjie: Siapkan varian minuman dingin Matcha & Cokelat untuk menyambut pengunjung olahraga pagi.',
      ];
    }

    setMessages([...messages, userMsg, assistantMsg]);
    setCustomInput('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1635]/65 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-2xl rounded-[32px] p-6 sm:p-7 shadow-2xl border border-slate-100 flex flex-col max-h-[88vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#3C21B7] to-[#8B63DA] flex items-center justify-center text-white shadow-md shadow-[#3C21B7]/20">
              <Sparkles className="w-5 h-5 text-[#CB98ED]" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#1C1635]">
                AI Asisten Bisnis Kiyaku
              </h2>
              <p className="text-xs text-slate-500">
                Konsultasi Finansial, Manajemen Dapur & Optimasi Menu F&B
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Suggestion Pills */}
        <div className="py-3 border-b border-slate-100 flex items-center gap-2 overflow-x-auto text-xs no-scrollbar">
          <span className="text-[11px] font-semibold text-slate-400 whitespace-nowrap">Pertanyaan Cepat:</span>
          {quickPrompts.map((p, i) => (
            <button
              key={i}
              onClick={() => handleAsk(p)}
              className="px-3 py-1.5 rounded-full bg-[#FAF7FD] hover:bg-[#EDE7F6] text-[#3C21B7] font-medium border border-[#DECDF6] whitespace-nowrap transition-colors cursor-pointer text-[11px]"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Message History */}
        <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${
                m.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[88%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#6C47FF] text-white font-medium rounded-br-xs'
                    : 'bg-[#F6F2FC] border border-[#E9DCF8] text-slate-800 rounded-bl-xs'
                }`}
              >
                <p className="font-semibold">{m.text}</p>
                {m.details && (
                  <ul className="mt-3 space-y-2 border-t border-purple-200/50 pt-2.5 text-xs text-slate-700">
                    {m.details.map((item, dIdx) => (
                      <li key={dIdx} className="flex items-start gap-2">
                        <span className="text-purple-600 font-bold">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Input Bar */}
        <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
          <input
            type="text"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && customInput.trim()) {
                handleAsk(customInput.trim());
              }
            }}
            placeholder="Tanyakan analisis margin, resep, atau proyeksi omzet..."
            className="flex-1 px-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8B63DA] transition-all"
          />
          <button
            onClick={() => {
              if (customInput.trim()) {
                handleAsk(customInput.trim());
              }
            }}
            disabled={!customInput.trim()}
            className="w-10 h-10 rounded-2xl bg-[#3C21B7] hover:bg-[#2F1796] disabled:opacity-40 text-white flex items-center justify-center transition-all cursor-pointer shadow-md shadow-[#3C21B7]/25"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>

      </div>
    </div>
  );
};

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
      text: 'Berdasarkan data konsolidasi 5 gerai Kiyaku (Tebet, Senopati, Bintaro, Kelapa Gading, Depok):',
      details: [
        '📈 Margin Kotor Konsolidasi naik dari 58.4% (Agustus) menjadi 62.6% (Oktober).',
        '💡 Pendorong Utama: Efisiensi pengadaan minyak goreng curah & kontrak langsung dengan produsen daging asap smoked beef (menghemat 7.5% biaya HPP).',
        '⭐ Menu Juara Margin: Risoles Mayo (HPP Rp 3.200 / Jual Rp 9.500 → Margin 66.3%) dan Pastel Spesial Ragout (Margin 64.0%).',
        '⚠️ Rekomendasi Aksi: Dorong promo Bundling "Paket Box Sultan" di jam istirahat kantor 14:00-16:30 untuk memaksimalkan margin sebelum puncak malam.',
      ],
    },
  ]);
  const [customInput, setCustomInput] = useState('');

  const quickPrompts = [
    'Menu apa yang kontribusi marginnya tertinggi minggu ini?',
    'Bagaimana proyeksi stok smoked beef & kulit lumpia akhir pekan?',
    'Bandingkan efisiensi operasional gerai Tebet vs Senopati',
    'Rekomendasi promo bundling snack untuk GoFood/GrabFood',
  ];

  const handleAsk = (questionText: string) => {
    setSelectedPrompt(questionText);
    const userMsg = { role: 'user' as const, text: questionText };
    
    // Simulate smart business analysis response
    let assistantMsg = {
      role: 'assistant' as const,
      text: `Analisis AI Bisnis Kiyaku untuk: "${questionText}"`,
      details: [
        '🔍 Data transaksi menunjukkan konversi pesanan meningkat 18% saat bundling dengan Es Kopi Aren.',
        '📦 Rekomendasi Restock: Lakukan re-order 40kg bahan baku segar sebelum hari Kamis pukul 15:00 WIB.',
        '💰 Potensi Penghematan Kas: Rp 3.450.000 per bulan jika porsi bumbu saus distandarisasi dengan timbangan digital presisi 2 gram.',
      ],
    };

    if (questionText.includes('stok')) {
      assistantMsg.details = [
        '🥩 Kebutuhan Daging Smoked Beef: Est. 65 kg (Safety stock tersisa 18 kg di cold storage).',
        '🥟 Kulit Lumpia & Risoles: Perlu dipesan 120 pack isi 50 lembar dari supplier Tangerang.',
        '⏰ Batas Waktu Order: Kamis jam 11:00 WIB untuk pengiriman Jumat pagi sebelum jam produksi.',
      ];
    } else if (questionText.includes('efisiensi')) {
      assistantMsg.details = [
        'Gerai Senopati: Beban energi (listrik/gas) lebih efisien 14% karena penggunaan fryer otomatis modular.',
        'Gerai Tebet: Omzet volume tertinggi namun HPP kemasan lebih boros 6% karena penggunaan box tebal pada dine-in.',
        'Saran: Standardisasi piring bambu ramah lingkungan untuk pelanggan makan di tempat gerai Tebet.',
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
                    ? 'bg-[#1C1635] text-white font-medium rounded-br-xs'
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

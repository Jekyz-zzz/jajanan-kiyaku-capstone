import React, { useState, useRef, useEffect } from 'react';
import { 
  MessageSquare, 
  X, 
  Send, 
  Sparkles, 
  Calculator, 
  TrendingUp, 
  Package, 
  ChevronRight,
  RotateCcw,
  Bot
} from 'lucide-react';

interface FloatingAiAssistantProps {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  suggestions?: string[];
  calculatorData?: {
    hpp: number;
    margin: number;
    suggestedOffline: number;
    suggestedOnline: number;
  };
}

export const FloatingAiAssistant: React.FC<FloatingAiAssistantProps> = ({
  isOpen,
  setIsOpen,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'ai',
      text: 'Halo Kak Siti! Saya Asisten Administrasi Usaha Jajanan Kiyaku. Siap membantu rekapitulasi penjualan, estimasi kebutuhan stok bahan baku, evaluasi margin laba kotor, atau simulasi harga jual dari HPP resep.',
      suggestions: [
        'Hitung harga jual dari HPP',
        'Ringkasan penjualan hari ini',
        'Estimasi stok bahan baku',
        'Evaluasi margin laba kotor (62,6%)',
      ],
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showCalculatorTab, setShowCalculatorTab] = useState(false);

  // HPP Calculator state
  const [calcHpp, setCalcHpp] = useState<number>(4500);
  const [calcMargin, setCalcMargin] = useState<number>(60);
  const [calcCommission, setCalcCommission] = useState<number>(20);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen, isTyping]);

  // Price calculations
  // Offline Price = HPP / (1 - Margin%)
  const offlinePrice = Math.round((calcHpp / (1 - calcMargin / 100)) / 500) * 500;
  // Online Price = Offline Price / (1 - Commission%)
  const onlinePrice = Math.round((offlinePrice / (1 - calcCommission / 100)) / 500) * 500;
  const offlineProfit = offlinePrice - calcHpp;
  const onlineNetReceive = onlinePrice * (1 - calcCommission / 100);
  const onlineProfit = Math.round(onlineNetReceive - calcHpp);

  const handleSendMessage = (userText: string) => {
    if (!userText.trim()) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: userText,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    setTimeout(() => {
      let aiResponse: ChatMessage;
      const lower = userText.toLowerCase();

      if (lower.includes('harga jual') || lower.includes('hpp') || lower.includes('hitung')) {
        aiResponse = {
          id: `ai-${Date.now()}`,
          sender: 'ai',
          text: 'Berikut simulasi formula harga jual berbasis HPP untuk menjaga margin minimal 60%:',
          calculatorData: {
            hpp: calcHpp,
            margin: calcMargin,
            suggestedOffline: offlinePrice,
            suggestedOnline: onlinePrice,
          },
          suggestions: [
            'Berapa margin menu Risoles Mayo?',
            'Bandingkan laba online vs offline',
          ],
        };
      } else if (lower.includes('penjualan') || lower.includes('omzet') || lower.includes('performa')) {
        aiResponse = {
          id: `ai-${Date.now()}`,
          sender: 'ai',
          text: '📊 Ringkasan Penjualan Hari Ini:\n• Total Penjualan: Rp 48.750.000 (+14.2% vs kemarin)\n• Jumlah Transaksi: 1.842 pesanan\n• Kanal Terlaris: GoFood (44%) dan Dine-In Gerai Tebet (32%)\n• Jam Puncak: Pukul 12:00-14:00 (312 pesanan) dan 16:30-19:00.\n\nCatatan Operasional: Siapkan 2 staf penggorengan tambahan mulai pukul 15:30 untuk mengantisipasi lonjakan pesanan camilan sore kantor.',
          suggestions: [
            'Estimasi stok bahan baku',
            'Menu mana yang marginnya terendah?',
          ],
        };
      } else if (lower.includes('stok') || lower.includes('estimasi') || lower.includes('bahan')) {
        aiResponse = {
          id: `ai-${Date.now()}`,
          sender: 'ai',
          text: '📦 Proyeksi Kebutuhan Bahan Baku Akhir Pekan (Jumat-Minggu):\n• Daging Smoked Beef: Perlu restock 45 kg (sisa gudang: 14 kg)\n• Kulit Risoles & Lumpia: Perlu 120 pack isi 50 lembar\n• Minyak Goreng Curah: Tambahkan 6 jerigen (120 liter)\n• Saus Mayo & Keju: Cukup aman untuk 3 hari ke depan.\n\n💡 Batas waktu pemesanan ke Supplier: Kamis pukul 11:00 WIB agar dikirim tepat waktu Jumat pagi.',
          suggestions: [
            'Ringkasan penjualan hari ini',
            'Hitung harga jual dari HPP',
          ],
        };
      } else if (lower.includes('margin') || lower.includes('laba')) {
        aiResponse = {
          id: `ai-${Date.now()}`,
          sender: 'ai',
          text: '⭐ Evaluasi Margin Laba Kotor Jajanan Kiyaku:\n• Laba Kotor Berjalan: Rp 30.520.000 (Margin 62.6%)\n• Target Minimum Usaha: 60.0% (Status: Sehat & Tercapai)\n• Efisiensi tertinggi diraih oleh Gerai Senopati berkat pengurangan sisa minyak goreng dengan sistem batch penggorengan bertahap.\n\nCatatan: Estimasi laba bersih setelah seluruh biaya operasional gerai adalah Rp 12.290.000 (25.2%).',
          suggestions: [
            'Hitung harga jual dari HPP',
            'Ringkasan penjualan hari ini',
          ],
        };
      } else {
        aiResponse = {
          id: `ai-${Date.now()}`,
          sender: 'ai',
          text: `Pertanyaan mengenai "${userText}" telah dicatat. Asisten siap membantu rekapitulasi penjualan, kebutuhan belanja bahan dapur, atau simulasi harga jual resep. Silakan pilih opsi di bawah:`,
          suggestions: [
            'Hitung harga jual dari HPP',
            'Ringkasan penjualan hari ini',
            'Estimasi stok bahan baku',
          ],
        };
      }

      setMessages((prev) => [...prev, aiResponse]);
      setIsTyping(false);
    }, 600);
  };

  return (
    <>
      {/* 1. Floating Circular Violet Gradient Button at Bottom-Right */}
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => setIsOpen(!isOpen)}
          aria-label="Buka Asisten Usaha"
          className="relative w-14 h-14 rounded-full bg-gradient-to-tr from-[#3C21B7] via-[#8B63DA] to-[#CB98ED] text-white shadow-xl shadow-[#8B63DA]/45 ring-4 ring-white/60 hover:scale-105 active:scale-95 transition-all flex items-center justify-center cursor-pointer group"
        >
          {/* Subtle Ambient Pulse Glow */}
          <span className="absolute inset-0 rounded-full bg-[#8B63DA]/30 animate-ping pointer-events-none" />
          
          {isOpen ? (
            <X className="w-6 h-6 transition-transform group-hover:rotate-90 duration-200" />
          ) : (
            <MessageSquare className="w-6 h-6 drop-shadow-xs" />
          )}

          {/* Indicator Dot */}
          {!isOpen && (
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-400 border-2 border-white rounded-full flex items-center justify-center text-[9px] font-bold text-white shadow-xs">
              ✦
            </span>
          )}
        </button>
      </div>

      {/* 2. Compact Chat Panel */}
      {isOpen && (
        <div className="fixed bottom-24 right-4 sm:right-6 w-[390px] max-w-[calc(100vw-2rem)] h-[560px] max-h-[calc(100vh-8rem)] bg-white rounded-[28px] shadow-2xl border border-purple-100 flex flex-col z-50 overflow-hidden animate-in fade-in slide-in-from-bottom-5 duration-200 font-['Plus_Jakarta_Sans']">
          
          {/* Chat Header */}
          <div className="px-5 py-3.5 bg-gradient-to-r from-[#1C1635] via-[#2A1E4F] to-[#3C21B7] text-white flex items-center justify-between shadow-xs shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#CB98ED] to-[#8B63DA] flex items-center justify-center text-white shadow-xs">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-bold text-white tracking-tight">
                    Asisten Usaha Kiyaku
                  </h3>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                </div>
                <p className="text-[10px] text-slate-300">
                  Konsultan Operasional & Administrasi Toko
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowCalculatorTab(!showCalculatorTab)}
                className={`p-1.5 rounded-xl text-xs transition-colors cursor-pointer ${
                  showCalculatorTab 
                    ? 'bg-white/25 text-white' 
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
                title="Kalkulator HPP & Harga Jual"
              >
                <Calculator className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Tutup Obrolan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Optional In-Chat Calculator Drawer / Panel */}
          {showCalculatorTab && (
            <div className="bg-[#FAF7FD] border-b border-[#DECDF6] p-4 text-xs shrink-0 animate-in slide-in-from-top duration-150">
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-[#1C1635] flex items-center gap-1.5">
                  <Calculator className="w-3.5 h-3.5 text-[#3C21B7]" />
                  Simulasi Harga Jual dari HPP
                </span>
                <button
                  onClick={() => setShowCalculatorTab(false)}
                  className="text-[10px] text-slate-400 hover:text-slate-700"
                >
                  Tutup
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 mb-2">
                <div>
                  <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">HPP Resep (Rp)</label>
                  <input
                    type="number"
                    step="500"
                    value={calcHpp}
                    onChange={(e) => setCalcHpp(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-[#1C1635]"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 font-semibold block mb-0.5">Target Margin (%)</label>
                  <input
                    type="number"
                    value={calcMargin}
                    onChange={(e) => setCalcMargin(Number(e.target.value) || 50)}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-[#3C21B7]"
                  />
                </div>
              </div>

              {/* Calculated Outputs */}
              <div className="p-2.5 rounded-xl bg-white border border-purple-100 flex items-center justify-between">
                <div>
                  <p className="text-[10px] text-slate-400">Harga Dine-In (Offline)</p>
                  <p className="text-sm font-bold text-[#1C1635] tabular-nums">
                    Rp {offlinePrice.toLocaleString('id-ID')}
                  </p>
                  <p className="text-[9px] text-emerald-600 font-medium">Laba: Rp {offlineProfit.toLocaleString('id-ID')}</p>
                </div>
                <div className="text-right border-l border-slate-100 pl-3">
                  <p className="text-[10px] text-slate-400">Harga Online (+20% Komisi)</p>
                  <p className="text-sm font-bold text-[#8B63DA] tabular-nums">
                    Rp {onlinePrice.toLocaleString('id-ID')}
                  </p>
                  <p className="text-[9px] text-emerald-600 font-medium">Laba: Rp {onlineProfit.toLocaleString('id-ID')}</p>
                </div>
              </div>

              <button
                onClick={() => {
                  handleSendMessage(`Hasil kalkulasi HPP Rp ${calcHpp.toLocaleString('id-ID')} dengan target margin ${calcMargin}%: Harga offline Rp ${offlinePrice.toLocaleString('id-ID')}, harga online Rp ${onlinePrice.toLocaleString('id-ID')}.`);
                  setShowCalculatorTab(false);
                }}
                className="w-full mt-2 py-1.5 bg-[#3C21B7] hover:bg-[#2F1796] text-white rounded-xl text-[11px] font-semibold transition-colors cursor-pointer"
              >
                Kirim Hasil ke Obrolan
              </button>
            </div>
          )}

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/50">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.sender === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-[#1C1635] text-white font-medium rounded-br-xs'
                      : 'bg-white border border-purple-100/80 text-slate-800 shadow-xs rounded-bl-xs'
                  }`}
                >
                  <p className="whitespace-pre-line">{m.text}</p>

                  {/* Embedded Calculator Card if provided */}
                  {m.calculatorData && (
                    <div className="mt-2.5 p-3 rounded-xl bg-[#FAF7FD] border border-[#DECDF6] text-[11px]">
                      <div className="flex justify-between pb-1.5 border-b border-purple-100">
                        <span className="text-slate-500">HPP Menu:</span>
                        <span className="font-bold text-slate-800 tabular-nums">
                          Rp {m.calculatorData.hpp.toLocaleString('id-ID')}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-purple-100">
                        <span className="text-slate-500">Target Margin:</span>
                        <span className="font-bold text-[#3C21B7] tabular-nums">
                          {m.calculatorData.margin}%
                        </span>
                      </div>
                      <div className="flex justify-between pt-1.5 text-xs">
                        <span className="font-bold text-slate-700">Rekomendasi Dine-In:</span>
                        <span className="font-bold text-[#1C1635] tabular-nums">
                          Rp {m.calculatorData.suggestedOffline.toLocaleString('id-ID')}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs pt-1">
                        <span className="font-bold text-slate-700">Rekomendasi GoFood/Grab:</span>
                        <span className="font-bold text-[#8B63DA] tabular-nums">
                          Rp {m.calculatorData.suggestedOnline.toLocaleString('id-ID')}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Quick suggestions under AI messages */}
                {m.suggestions && m.suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {m.suggestions.map((sug, sIdx) => (
                      <button
                        key={sIdx}
                        onClick={() => handleSendMessage(sug)}
                        className="px-2.5 py-1 rounded-full bg-white hover:bg-[#EDE7F6] border border-purple-100 text-[#3C21B7] text-[10px] font-medium transition-colors shadow-2xs cursor-pointer"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {isTyping && (
              <div className="flex items-center gap-1.5 p-2 bg-white rounded-2xl w-fit border border-purple-100 shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-[#8B63DA] animate-bounce" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#8B63DA] animate-bounce [animation-delay:0.2s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#8B63DA] animate-bounce [animation-delay:0.4s]" />
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Message Input Footer */}
          <div className="p-3 bg-white border-t border-slate-100 flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleSendMessage(input);
                }
              }}
              placeholder="Tanya analisis omzet, stok, atau HPP..."
              className="flex-1 px-3.5 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8B63DA] transition-all"
            />
            <button
              onClick={() => handleSendMessage(input)}
              disabled={!input.trim()}
              className="w-8 h-8 rounded-xl bg-[#3C21B7] hover:bg-[#2F1796] disabled:opacity-40 text-white flex items-center justify-center transition-all cursor-pointer shadow-xs shrink-0"
              title="Kirim Pesan"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>

        </div>
      )}
    </>
  );
};

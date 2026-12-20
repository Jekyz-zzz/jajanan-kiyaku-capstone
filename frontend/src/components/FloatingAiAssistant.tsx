import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  Check,
} from 'lucide-react';
import { aiApi } from '../services/api';
import { aiRecommendationBridge, HppRecommendation } from '../data/aiRecommendationBridge';
import { useProfileStore } from '../hooks/useProfileStore';
import { outletStore } from '../data/outletStore';

interface FloatingAiAssistantProps {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
}

type AssistantTopic = 'daily' | 'hpp_and_balance';

const assistantErrorMessages: Record<string, string> = {
  ERR_AI_001: 'Asisten AI belum dikonfigurasi pada server.',
  ERR_AI_002: 'Asisten belum menyelesaikan permintaan. Silakan coba lagi sebentar.',
  ERR_RATE_001: 'Terlalu banyak pertanyaan. Coba lagi dalam satu menit.',
  ERR_VAL_001: 'Pertanyaan atau pilihan gerai tidak valid. Periksa kembali isianmu.',
  ERR_AUTH_001: 'Sesi masuk tidak berlaku. Silakan masuk kembali.',
  ERR_AUTH_002: 'Akunmu tidak memiliki akses ke asisten.',
};

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  suggestions?: string[];
  recommendation?: HppRecommendation;
}

export const FloatingAiAssistant: React.FC<FloatingAiAssistantProps> = ({
  isOpen,
  setIsOpen,
  initialPrompt,
  onConsumeInitialPrompt,
}) => {
  const navigate = useNavigate();
  const { profile } = useProfileStore();

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'ai',
      text: `Halo ${profile.name}! Ada yang bisa saya bantu untuk cek omzet, pengeluaran, laba bersih, atau HPP menu Kiyaku?`,
      suggestions: [
        'Berapa omzet dan laba bersih hari ini?',
        'Berapa pengeluaran hari ini?',
        'Produk apa yang marginnya paling tinggi?',
        'Bagaimana ringkasan saldo akun hari ini?',
      ],
    },
  ]);

  const [input, setInput] = useState('');
  const [topic, setTopic] = useState<AssistantTopic>('daily');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen, isTyping]);

  useEffect(() => {
    if (isOpen && initialPrompt && initialPrompt.trim()) {
      setTopic('daily');
      handleSendMessage(initialPrompt, 'daily');
      onConsumeInitialPrompt?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialPrompt]);

  // Handle User Applying AI Recommendation
  const handleApplyRecommendation = (rec: HppRecommendation) => {
    aiRecommendationBridge.setRecommendation(rec);
    setIsOpen(false);
    navigate('/produk-hpp');
  };

  const handleSendMessage = (userText: string, messageTopic: AssistantTopic = topic) => {
    if (!userText.trim() || isTyping) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: userText,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    void (async () => {
      try {
        const activeOutletId = outletStore.getActiveOutletId();
        const res = await aiApi.ask({
          question: userText,
          topic: messageTopic,
          outletId: messageTopic === 'daily' && activeOutletId !== 'all' ? activeOutletId : undefined,
        });
        const replyText = res?.answer?.trim();
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            sender: 'ai',
            text: replyText || 'Maaf, Asisten AI tidak mengembalikan jawaban. Silakan coba lagi.',
          },
        ]);
      } catch (err: any) {
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            sender: 'ai',
            text: assistantErrorMessages[err?.code] || 'Asisten AI tidak tersedia saat ini. Silakan coba lagi.',
          },
        ]);
      } finally {
        setIsTyping(false);
      }
    })();
  };

  return (
    <>
      {/* 1. Floating Circular Trigger Button */}
      <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50">
        <button
          onClick={() => setIsOpen(!isOpen)}
          aria-label="Buka Asisten Usaha"
          className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-tr from-[#3C21B7] via-[#8B63DA] to-[#CB98ED] text-white shadow-xl shadow-[#8B63DA]/45 ring-4 ring-white/60 hover:scale-105 active:scale-95 transition-all flex items-center justify-center cursor-pointer group"
        >
          <span className="absolute inset-0 rounded-full bg-[#8B63DA]/30 animate-ping pointer-events-none" />

          {isOpen ? (
            <X className="w-5 h-5 sm:w-6 sm:h-6 transition-transform group-hover:rotate-90 duration-200" />
          ) : (
            <MessageSquare className="w-5 h-5 sm:w-6 sm:h-6 drop-shadow-xs" />
          )}

          {!isOpen && (
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-400 border-2 border-white rounded-full flex items-center justify-center text-[9px] font-bold text-white shadow-xs">
              ✦
            </span>
          )}
        </button>
      </div>

      {/* 2. Compact Chat Panel */}
      {isOpen && (
        <div className="fixed bottom-36 md:bottom-24 right-3 sm:right-6 w-[390px] max-w-[calc(100vw-1.5rem)] h-[540px] max-h-[calc(100vh-10rem)] bg-white rounded-[28px] shadow-2xl border border-purple-100 flex flex-col z-50 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200 font-['Plus_Jakarta_Sans']">
          
          {/* Header */}
          <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-[#1C1635] via-[#2A1E4F] to-[#3C21B7] text-white flex items-center justify-between shadow-xs shrink-0">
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
              </div>
            </div>

            <button
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="Tutup Obrolan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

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
                  className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-[#6C47FF] text-white font-medium rounded-br-xs'
                      : 'bg-white border border-purple-100/80 text-slate-800 shadow-xs rounded-bl-xs'
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{m.text}</p>

                  {/* ============================================================== */}
                  {/* COMPACT CARD PREVIEW REKOMENDASI HPP                           */}
                  {/* ============================================================== */}
                  {m.recommendation && (
                    <div className="mt-2.5 p-3.5 rounded-2xl bg-white border border-[#DECDF6] shadow-xs text-xs space-y-2.5">
                      {/* Header kecil dengan ikon AI */}
                      <div className="flex items-center justify-between pb-1.5 border-b border-purple-100/70">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#6C47FF]">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Rekomendasi HPP</span>
                        </div>
                      </div>

                      {/* Nama Produk */}
                      <h4 className="text-sm font-bold text-[#1C1635] leading-snug">
                        {m.recommendation.productName}
                      </h4>

                      {/* Modal per Porsi & Rekomendasi Harga Jual (Paling Menonjol) */}
                      <div className="flex items-end justify-between pt-0.5">
                        <div>
                          <span className="text-[10px] text-slate-500 block font-medium">
                            Total Modal:
                          </span>
                          <span className="text-xs font-semibold text-slate-700">
                            Rp {m.recommendation.hpp.toLocaleString('id-ID')}
                          </span>
                        </div>

                        <div className="text-right">
                          <span className="text-[10px] text-[#6C47FF] font-bold block uppercase tracking-wider">
                            Rekomendasi Harga
                          </span>
                          <span className="text-xl font-extrabold text-[#6C47FF] tracking-tight">
                            Rp {m.recommendation.recommendedPrice.toLocaleString('id-ID')}
                          </span>
                        </div>
                      </div>

                      {/* Estimasi Keuntungan & Margin */}
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                        <span className="text-slate-600">
                          Laba:{' '}
                          <strong className="text-emerald-600">
                            +Rp {m.recommendation.profit.toLocaleString('id-ID')}
                          </strong>
                        </span>
                        <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60">
                          Margin {m.recommendation.margin}%
                        </span>
                      </div>

                      {/* Tombol Gunakan Rekomendasi */}
                      <button
                        type="button"
                        onClick={() => handleApplyRecommendation(m.recommendation!)}
                        className="w-full mt-1 py-2 px-3 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] active:scale-98 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Gunakan Rekomendasi</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Quick Suggestion Pills */}
                {m.suggestions && m.suggestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {m.suggestions.map((sug, sIdx) => (
                      <button
                        key={sIdx}
                        disabled={isTyping}
                        onClick={() => {
                          const messageTopic = /margin|saldo akun/i.test(sug) ? 'hpp_and_balance' : 'daily';
                          setTopic(messageTopic);
                          handleSendMessage(sug, messageTopic);
                        }}
                        className="px-2.5 py-1 rounded-full bg-white hover:bg-[#EDE7F6] disabled:opacity-50 border border-purple-100 text-[#3C21B7] text-[10px] font-medium transition-colors shadow-2xs cursor-pointer"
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

          <div className="px-3 pt-2 bg-white border-t border-slate-100 flex items-center gap-2 shrink-0">
            <label htmlFor="kiyaku-assistant-topic" className="text-xs text-slate-600">Topik</label>
            <select
              id="kiyaku-assistant-topic"
              value={topic}
              disabled={isTyping}
              onChange={(e) => setTopic(e.target.value as AssistantTopic)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800"
            >
              <option value="daily">Laporan harian</option>
              <option value="hpp_and_balance">HPP &amp; saldo akun</option>
            </select>
          </div>

          {/* Message Input Footer */}
          <div className="p-3 bg-white border-t border-slate-100 flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isTyping}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleSendMessage(input);
                }
              }}
              placeholder={topic === 'daily' ? 'Tanyakan omzet, laba, atau selisih kas...' : 'Tanyakan HPP, margin, atau saldo akun...'}
              className="flex-1 px-3.5 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8B63DA] transition-all disabled:opacity-60"
            />
            <button
              onClick={() => handleSendMessage(input)}
              disabled={!input.trim() || isTyping}
              className="w-8 h-8 rounded-xl bg-[#6C47FF] hover:bg-[#5835E5] disabled:opacity-40 text-white flex items-center justify-center transition-all cursor-pointer shadow-xs shrink-0"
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

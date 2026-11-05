import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, ChevronDown, X, Check } from 'lucide-react';
import { InventoryIngredientItem } from '../../data/inventoryStore';

interface IngredientSearchableDropdownProps {
  items: Array<{ id: string; name: string; [key: string]: any }>;
  selectedId: string;
  onSelect: (id: string) => void;
  placeholder?: string;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
}

export const IngredientSearchableDropdown: React.FC<IngredientSearchableDropdownProps> = ({
  items,
  selectedId,
  onSelect,
  placeholder = '-- Pilih bahan baku dari daftar Inventaris --',
  disabled = false,
  compact = false,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Identify currently selected item
  const selectedItem = useMemo(() => {
    return items.find((i) => i.id === selectedId);
  }, [items, selectedId]);

  // Click outside and Escape key listener
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Auto-focus search input when opened & reset search query
  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Real-time case-insensitive filtering
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.name.toLowerCase().includes(q));
  }, [items, searchQuery]);

  const handleSelectItem = (id: string) => {
    onSelect(id);
    setIsOpen(false);
  };

  return (
    <div
      ref={containerRef}
      className={`relative font-['Plus_Jakarta_Sans'] ${className}`}
    >
      {/* Trigger Field */}
      <button
        type="button"
        disabled={disabled || items.length === 0}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full ${
          compact ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-xs'
        } rounded-xl border ${
          isOpen
            ? 'border-[#6C47FF] ring-2 ring-[#6C47FF]/20 bg-white'
            : 'border-slate-200 bg-white hover:border-[#6C47FF]/40'
        } font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer shadow-xs disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span
          className={`truncate text-left ${
            selectedItem ? 'text-[#1C1635] font-bold' : 'text-slate-400 font-normal'
          }`}
        >
          {selectedItem ? selectedItem.name : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[#6C47FF]' : ''
          }`}
        />
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div
          className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white/95 backdrop-blur-md rounded-2xl border border-[#EAE8F5] shadow-xl shadow-[#1C1635]/10 overflow-hidden animate-in fade-in-50 duration-150 flex flex-col max-h-64 sm:max-h-72"
          role="listbox"
        >
          {/* Top Search Input */}
          <div className="p-2 border-b border-slate-100 bg-white shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (filteredItems.length > 0) {
                      handleSelectItem(filteredItems[0].id);
                    }
                  }
                }}
                placeholder="Cari nama bahan baku..."
                className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#1C1635] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] focus:bg-white transition-all font-['Plus_Jakarta_Sans']"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded transition-colors"
                  title="Hapus pencarian"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Results List */}
          <div className="overflow-y-auto divide-y divide-slate-100 flex-1 overscroll-contain">
            {filteredItems.length > 0 ? (
              filteredItems.map((item) => {
                const isSelected = item.id === selectedId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectItem(item.id)}
                    className={`w-full text-left px-4 py-2.5 transition-colors cursor-pointer flex items-center justify-between group ${
                      isSelected
                        ? 'bg-[#6C47FF]/10 text-[#6C47FF] font-bold'
                        : 'text-[#1C1635] hover:bg-slate-50 hover:text-[#6C47FF]'
                    }`}
                    role="option"
                    aria-selected={isSelected}
                  >
                    {/* STRICT REQUIREMENT: HANYA MENAMPILKAN NAMA BAHAN BAKU */}
                    <span className="truncate text-xs font-semibold">{item.name}</span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-[#6C47FF] shrink-0 ml-2" />
                    )}
                  </button>
                );
              })
            ) : (
              <div className="py-6 px-4 text-center">
                <p className="text-xs font-medium text-slate-400">Bahan baku tidak ditemukan</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};


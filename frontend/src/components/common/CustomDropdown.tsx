import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ChevronDown, Search, X, Check, Plus } from 'lucide-react';

export interface DropdownOption {
  value: string;
  label: string;
  sublabel?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

export interface CustomDropdownProps {
  options: (DropdownOption | string)[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  allowAdd?: boolean;
  onAddNew?: (newValue: string) => void;
  onRequestAddModal?: (draftQuery?: string) => void;
  addLabel?: string;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
  triggerClassName?: string;
  dropdownClassName?: string;
  icon?: React.ReactNode;
  prefix?: string;
  align?: 'left' | 'right';
  minWidth?: string;
}

export const CustomDropdown: React.FC<CustomDropdownProps> = ({
  options,
  value,
  onChange,
  placeholder = '-- Pilih --',
  searchable = false,
  searchPlaceholder = 'Cari...',
  allowAdd = false,
  onAddNew,
  onRequestAddModal,
  addLabel = '+ Tambah Baru',
  disabled = false,
  compact = false,
  className = '',
  triggerClassName = '',
  dropdownClassName = '',
  icon,
  prefix,
  align = 'left',
  minWidth,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddingMode, setIsAddingMode] = useState(false);
  const [newOptionInput, setNewOptionInput] = useState('');
  const [autoAlignRight, setAutoAlignRight] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const addInputRef = useRef<HTMLInputElement | null>(null);

  // Normalize options to DropdownOption[]
  const normalizedOptions = useMemo<DropdownOption[]>(() => {
    return options.map((opt) => {
      if (typeof opt === 'string') {
        return { value: opt, label: opt };
      }
      return opt;
    });
  }, [options]);

  // Current selected option
  const selectedOption = useMemo(() => {
    return normalizedOptions.find((opt) => opt.value === value);
  }, [normalizedOptions, value]);

  // Click outside and Escape key dismissal
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsAddingMode(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        setIsAddingMode(false);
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

  // Focus search input or add input when opened & clamp horizontal overflow
  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setIsAddingMode(false);
      if (containerRef.current && typeof window !== 'undefined') {
        const rect = containerRef.current.getBoundingClientRect();
        const shouldFlipRight =
          align === 'right' || (rect.left + 260 > window.innerWidth && rect.right - 260 >= 8);
        setAutoAlignRight(shouldFlipRight);
      }
      if (searchable) {
        const timer = setTimeout(() => {
          searchInputRef.current?.focus();
        }, 50);
        return () => clearTimeout(timer);
      }
    }
  }, [isOpen, searchable]);

  // Focus inline add input when adding mode triggered
  useEffect(() => {
    if (isAddingMode) {
      const timer = setTimeout(() => {
        addInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isAddingMode]);

  // Filtered options based on search query
  const filteredOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q))
    );
  }, [normalizedOptions, searchQuery]);

  // Check if query exactly matches an existing option
  const exactMatchExists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return false;
    return normalizedOptions.some((opt) => opt.label.toLowerCase() === q);
  }, [normalizedOptions, searchQuery]);

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
    setIsAddingMode(false);
  };

  const handleConfirmAdd = (valToAdd: string) => {
    const trimmed = valToAdd.trim();
    if (!trimmed) return;

    if (onAddNew) {
      onAddNew(trimmed);
    } else {
      onChange(trimmed);
    }

    setIsOpen(false);
    setIsAddingMode(false);
    setSearchQuery('');
    setNewOptionInput('');
  };

  return (
    <div
      ref={containerRef}
      className={`relative inline-block font-['Plus_Jakarta_Sans'] select-none ${className}`}
      style={minWidth ? { minWidth } : undefined}
    >
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full ${
          compact ? 'min-h-[34px] px-2.5 py-1.5 text-xs' : 'min-h-[38px] px-3.5 py-2 text-xs'
        } rounded-xl border ${
          isOpen
            ? 'border-[#6C47FF] ring-2 ring-[#6C47FF]/20 bg-white shadow-xs'
            : 'border-slate-200/90 bg-white hover:border-[#6C47FF]/50 hover:bg-slate-50/50 shadow-2xs'
        } text-left font-semibold text-[#1C1635] flex items-center justify-between gap-1.5 transition-all duration-150 cursor-pointer disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed ${triggerClassName}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1 pr-1 truncate">
          {icon && <span className="shrink-0">{icon}</span>}
          {prefix && (
            <span className="text-[11px] font-medium text-slate-500 shrink-0">
              {prefix}
            </span>
          )}
          <span
            className={`truncate ${
              selectedOption ? 'text-[#1C1635] font-bold' : 'text-slate-400 font-normal'
            }`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[#6C47FF]' : ''
          }`}
        />
      </button>

      {/* Popover Dropdown */}
      {isOpen && (
        <div
          className={`absolute ${
            autoAlignRight ? 'right-0' : 'left-0'
          } top-full mt-1.5 z-50 min-w-full bg-white/95 backdrop-blur-md rounded-2xl border border-[#EAE8F5] shadow-xl shadow-[#1C1635]/10 overflow-hidden animate-in fade-in-50 duration-150 flex flex-col max-h-64 sm:max-h-72 ${
            minWidth ? '' : 'w-max max-w-[calc(100vw-2rem)] sm:max-w-sm'
          } ${dropdownClassName}`}
          role="listbox"
        >
          {/* Top Search Input (when searchable) */}
          {searchable && (
            <div className="p-2 border-b border-slate-100 bg-white shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (filteredOptions.length > 0) {
                        handleSelect(filteredOptions[0].value);
                      } else if (allowAdd && searchQuery.trim()) {
                        handleConfirmAdd(searchQuery);
                      }
                    }
                  }}
                  placeholder={searchPlaceholder}
                  className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#1C1635] placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] focus:bg-white transition-all font-['Plus_Jakarta_Sans']"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded transition-colors"
                    title="Hapus pencarian"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Options List */}
          <div className="overflow-y-auto divide-y divide-slate-100/80 flex-1 overscroll-contain">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={opt.disabled}
                    onClick={() => handleSelect(opt.value)}
                    className={`w-full text-left px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer flex items-center justify-between group disabled:opacity-50 disabled:cursor-not-allowed ${
                      isSelected
                        ? 'bg-[#6C47FF]/10 text-[#6C47FF] font-bold'
                        : 'text-[#1C1635] hover:bg-slate-50 hover:text-[#6C47FF]'
                    }`}
                    role="option"
                    aria-selected={isSelected}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1 pr-2">
                      {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                      <div className="min-w-0">
                        <span className="truncate block">{opt.label}</span>
                        {opt.sublabel && (
                          <span className="text-[10px] text-slate-400 block font-normal truncate">
                            {opt.sublabel}
                          </span>
                        )}
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-[#6C47FF] shrink-0 ml-1.5" />
                    )}
                  </button>
                );
              })
            ) : (
              <div className="py-4 px-3 text-center">
                <p className="text-xs text-slate-400 font-medium">
                  {allowAdd ? 'Pilihan tidak ditemukan' : 'Tidak ada pilihan'}
                </p>
              </div>
            )}

            {/* Quick Add option if typing a new non-existing value */}
            {allowAdd && searchQuery.trim() && !exactMatchExists && (
              <button
                type="button"
                onClick={() => {
                  const draft = searchQuery.trim();
                  if (onRequestAddModal) {
                    setIsOpen(false);
                    setIsAddingMode(false);
                    setSearchQuery('');
                    onRequestAddModal(draft);
                  } else {
                    handleConfirmAdd(draft);
                  }
                }}
                className="w-full text-left px-3.5 py-2.5 bg-purple-50 hover:bg-purple-100/80 text-[#6C47FF] text-xs font-bold transition-all flex items-center gap-2 cursor-pointer border-t border-purple-100"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {onRequestAddModal
                    ? `+ Tambah "${searchQuery.trim()}" ke Master Bahan`
                    : `Tambah "${searchQuery.trim()}"`}
                </span>
              </button>
            )}
          </div>

          {/* Bottom Add New Button / Inline Form (when allowAdd is enabled and not already typing new option) */}
          {allowAdd && !searchQuery.trim() && (
            <div className="p-2 border-t border-slate-100 bg-slate-50/70 shrink-0">
              {isAddingMode && !onRequestAddModal ? (
                <div className="flex items-center gap-1.5">
                  <input
                    ref={addInputRef}
                    type="text"
                    value={newOptionInput}
                    onChange={(e) => setNewOptionInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleConfirmAdd(newOptionInput);
                      } else if (e.key === 'Escape') {
                        setIsAddingMode(false);
                      }
                    }}
                    placeholder="Nama baru..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#6C47FF] bg-white text-xs font-semibold text-[#1C1635] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleConfirmAdd(newOptionInput)}
                    disabled={!newOptionInput.trim()}
                    className="px-2.5 py-1.5 rounded-lg bg-[#6C47FF] text-white text-xs font-bold hover:bg-[#5835E5] disabled:bg-slate-300 disabled:cursor-not-allowed cursor-pointer transition-all"
                  >
                    Simpan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingMode(false);
                      setNewOptionInput('');
                    }}
                    className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (onRequestAddModal) {
                      setIsOpen(false);
                      setIsAddingMode(false);
                      setSearchQuery('');
                      onRequestAddModal();
                    } else {
                      setIsAddingMode(true);
                    }
                  }}
                  className="w-full py-1.5 px-3 rounded-xl border border-dashed border-[#6C47FF]/40 hover:border-[#6C47FF] hover:bg-[#6C47FF]/10 text-[#6C47FF] text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{addLabel}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};


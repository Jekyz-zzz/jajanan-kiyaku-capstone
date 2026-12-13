import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit2,
  Mail,
  Phone,
  Power,
  RotateCcw,
  Search,
  Store,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { useOutletStore } from '../hooks/useOutletStore';
import { useToast } from '../contexts/ToastContext';
import { PrimaryButton } from '../components/common/PrimaryButton';
import { CustomDropdown } from '../components/common/CustomDropdown';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import {
  AccountFormModal,
  AccountFormPayload,
  AdminAccountItem,
  AdminAccountStatus,
} from '../components/modals/AccountFormModal';

// Mock data lokal sementara untuk preview UI Manajemen Akun (belum terhubung ke backend/database).
const INITIAL_MOCK_ADMIN_ACCOUNTS: AdminAccountItem[] = [
  {
    id: 'adm-1',
    name: 'Rina Kartika',
    email: 'rina.kartika@kiyaku.id',
    phone: '0812-3456-7801',
    role: 'Admin',
    outletId: 'outlet-rumah',
    outletName: 'Rumah (Produksi & Pusat)',
    status: 'Active',
    lastLoginAt: '2026-12-13T09:15:00+07:00',
  },
  {
    id: 'adm-2',
    name: 'Dimas Pratama',
    email: 'dimas.pratama@kiyaku.id',
    phone: '0813-7788-2210',
    role: 'Admin',
    outletId: 'outlet-kerkof',
    outletName: 'Kerkof',
    status: 'Active',
    lastLoginAt: '2026-12-12T18:40:00+07:00',
  },
  {
    id: 'adm-3',
    name: 'Salsa Nabila',
    email: 'salsa.nabila@kiyaku.id',
    phone: '0857-2311-9044',
    role: 'Admin',
    outletId: 'outlet-cfd',
    outletName: 'CFD Lapangan Merdeka',
    status: 'Pending',
    lastLoginAt: null,
  },
  {
    id: 'adm-4',
    name: 'Fajar Nugroho',
    email: 'fajar.nugroho@kiyaku.id',
    phone: '0821-9012-4433',
    role: 'Admin',
    outletId: 'outlet-cabang-2',
    outletName: 'Alun-Alun Garut',
    status: 'Inactive',
    lastLoginAt: '2026-11-28T14:20:00+07:00',
  },
];

const STATUS_BADGE_MAP: Record<
  AdminAccountStatus,
  { label: string; bg: string; text: string; border: string; dot: string }
> = {
  Active: {
    label: 'Active',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    dot: 'bg-emerald-500',
  },
  Pending: {
    label: 'Pending',
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    dot: 'bg-amber-500',
  },
  Inactive: {
    label: 'Inactive',
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    border: 'border-slate-200',
    dot: 'bg-slate-400',
  },
};

function formatLastLogin(iso: string | null): string {
  if (!iso) return 'Belum pernah login';
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '-';
  }
}

export const ManajemenAkunPage: React.FC = () => {
  const { outlets } = useOutletStore();
  const { showToast } = useToast();

  const [accounts, setAccounts] = useState<AdminAccountItem[]>(() =>
    INITIAL_MOCK_ADMIN_ACCOUNTS.map((acc) => {
      const matchedOutlet = outlets.find((o) => o.id === acc.outletId);
      return matchedOutlet ? { ...acc, outletName: matchedOutlet.name } : acc;
    })
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | AdminAccountStatus>('Semua');
  const [outletFilter, setOutletFilter] = useState<string>('Semua');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AdminAccountItem | null>(null);
  const [statusConfirmTarget, setStatusConfirmTarget] = useState<{
    account: AdminAccountItem;
    nextStatus: AdminAccountStatus;
  } | null>(null);

  const kpis = useMemo(() => {
    const total = accounts.length;
    const active = accounts.filter((a) => a.status === 'Active').length;
    const pending = accounts.filter((a) => a.status === 'Pending').length;
    const inactive = accounts.filter((a) => a.status === 'Inactive').length;
    return { total, active, pending, inactive };
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts.filter((acc) => {
      const matchSearch =
        !q ||
        acc.name.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q) ||
        acc.phone.toLowerCase().includes(q);
      const matchStatus = statusFilter === 'Semua' || acc.status === statusFilter;
      const matchOutlet = outletFilter === 'Semua' || acc.outletId === outletFilter;
      return matchSearch && matchStatus && matchOutlet;
    });
  }, [accounts, searchQuery, statusFilter, outletFilter]);

  const isFiltered =
    searchQuery.trim() !== '' || statusFilter !== 'Semua' || outletFilter !== 'Semua';

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('Semua');
    setOutletFilter('Semua');
  };

  const handleOpenAdd = () => {
    setEditingAccount(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (account: AdminAccountItem) => {
    setEditingAccount(account);
    setIsFormOpen(true);
  };

  const handleSaveAccount = (payload: AccountFormPayload): boolean => {
    const duplicateEmail = accounts.some(
      (a) =>
        a.email.toLowerCase() === payload.email.toLowerCase() &&
        a.id !== editingAccount?.id
    );
    if (duplicateEmail) {
      showToast('Email sudah terdaftar pada daftar Admin.', 'error');
      return false;
    }

    if (editingAccount) {
      setAccounts((prev) =>
        prev.map((a) =>
          a.id === editingAccount.id
            ? {
                ...a,
                name: payload.name,
                email: payload.email,
                phone: payload.phone,
                outletId: payload.outletId,
                outletName: payload.outletName,
              }
            : a
        )
      );
      showToast('Data akun Admin berhasil diperbarui.', 'success');
      return true;
    }

    const newItem: AdminAccountItem = {
      id: `adm-${Date.now()}`,
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      role: 'Admin',
      outletId: payload.outletId,
      outletName: payload.outletName,
      status: 'Pending',
      lastLoginAt: null,
    };
    setAccounts((prev) => [newItem, ...prev]);
    showToast('Akun Admin baru berhasil ditambahkan (Pending aktivasi).', 'success');
    return true;
  };

  const requestStatusChange = (account: AdminAccountItem) => {
    const nextStatus: AdminAccountStatus =
      account.status === 'Active' ? 'Inactive' : 'Active';
    setStatusConfirmTarget({ account, nextStatus });
  };

  const handleConfirmStatusChange = () => {
    if (!statusConfirmTarget) return;
    const { account, nextStatus } = statusConfirmTarget;

    setAccounts((prev) =>
      prev.map((a) => (a.id === account.id ? { ...a, status: nextStatus } : a))
    );

    if (account.status === 'Pending' && nextStatus === 'Active') {
      showToast(`Akun ${account.name} berhasil diaktifkan.`, 'success');
    } else if (account.status === 'Inactive' && nextStatus === 'Active') {
      showToast(`Akun ${account.name} berhasil diaktifkan kembali.`, 'success');
    } else {
      showToast(`Akun ${account.name} berhasil dinonaktifkan.`, 'success');
    }
    setStatusConfirmTarget(null);
  };

  const getStatusActionLabel = (status: AdminAccountStatus): string => {
    if (status === 'Pending') return 'Aktivasi';
    if (status === 'Active') return 'Nonaktifkan';
    return 'Aktifkan Kembali';
  };

  const outletFilterOptions = [
    { value: 'Semua', label: 'Semua Outlet' },
    ...outlets.map((o) => ({ value: o.id, label: o.name })),
  ];

  return (
    <div className="w-full flex flex-col gap-4 sm:gap-5 pb-10 font-['Plus_Jakarta_Sans']">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1C1635] tracking-tight">
            Manajemen Akun
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Kelola akun Admin dan akses operasional outlet.
          </p>
        </div>

        <PrimaryButton
          icon={UserPlus}
          onClick={handleOpenAdd}
          className="self-start sm:self-auto"
        >
          Tambah Akun Admin
        </PrimaryButton>
      </div>

      {/* Ringkasan KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white/95 backdrop-blur-md rounded-2xl p-4 border border-white/80 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Total Admin</p>
            <p className="text-xl sm:text-2xl font-extrabold text-[#1C1635] mt-1 tabular-nums">
              {kpis.total}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#ECEAF8] text-[#6C47FF] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white/95 backdrop-blur-md rounded-2xl p-4 border border-white/80 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Akun Aktif</p>
            <p className="text-xl sm:text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
              {kpis.active}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white/95 backdrop-blur-md rounded-2xl p-4 border border-white/80 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Menunggu Aktivasi</p>
            <p className="text-xl sm:text-2xl font-extrabold text-amber-700 mt-1 tabular-nums">
              {kpis.pending}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white/95 backdrop-blur-md rounded-2xl p-4 border border-white/80 shadow-xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-slate-500">Akun Nonaktif</p>
            <p className="text-xl sm:text-2xl font-extrabold text-slate-700 mt-1 tabular-nums">
              {kpis.inactive}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
            <UserX className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Pencarian & Filter */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl p-3.5 sm:p-4 border border-white/80 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, email, atau nomor HP..."
            className="w-full pl-10 pr-4 py-2 rounded-xl text-xs sm:text-sm bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6C47FF]/20 focus:border-[#6C47FF] text-[#1C1635]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-semibold text-slate-500">Status:</span>
            <CustomDropdown
              value={statusFilter}
              onChange={(v) => setStatusFilter(v as 'Semua' | AdminAccountStatus)}
              options={[
                { value: 'Semua', label: 'Semua Status' },
                { value: 'Active', label: 'Active' },
                { value: 'Pending', label: 'Pending' },
                { value: 'Inactive', label: 'Inactive' },
              ]}
              compact
              className="w-36"
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-semibold text-slate-500">Outlet:</span>
            <CustomDropdown
              value={outletFilter}
              onChange={setOutletFilter}
              options={outletFilterOptions}
              compact
              className="w-44"
            />
          </div>

          {isFiltered && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer shrink-0 text-[11px] font-semibold"
              title="Reset Filter"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Daftar Akun */}
      {filteredAccounts.length === 0 ? (
        <div className="bg-white/95 rounded-3xl border border-slate-200/80 p-10 text-center space-y-2">
          <p className="text-sm font-bold text-[#1C1635]">Tidak ada akun Admin yang sesuai</p>
          <p className="text-xs text-slate-500">
            Ubah kata kunci pencarian atau reset filter untuk melihat seluruh akun.
          </p>
          {isFiltered && (
            <div className="pt-2">
              <PrimaryButton variant="outline" size="sm" onClick={handleResetFilters}>
                Reset Filter
              </PrimaryButton>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white/95 backdrop-blur-md rounded-3xl border border-white/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3.5 px-5">Nama &amp; Kontak</th>
                    <th className="py-3.5 px-4">Penempatan Outlet</th>
                    <th className="py-3.5 px-4">Status Akun</th>
                    <th className="py-3.5 px-4">Terakhir Login</th>
                    <th className="py-3.5 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAccounts.map((acc) => {
                    const badge = STATUS_BADGE_MAP[acc.status];
                    return (
                      <tr key={acc.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#1C1635] text-xs sm:text-sm">
                              {acc.name}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ECEAF8] text-[#6C47FF]">
                              {acc.role}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1">
                            <span className="inline-flex items-center gap-1">
                              <Mail className="w-3 h-3 text-slate-400" />
                              {acc.email}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3 text-slate-400" />
                              {acc.phone}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1.5 text-slate-700 font-semibold">
                            <Store className="w-3.5 h-3.5 text-[#6C47FF]" />
                            {acc.outletName}
                          </span>
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.bg} ${badge.text} ${badge.border}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                            <span>{badge.label}</span>
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-slate-500">
                          {formatLastLogin(acc.lastLoginAt)}
                        </td>

                        <td className="py-3.5 px-5">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(acc)}
                              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => requestStatusChange(acc)}
                              className={`px-2.5 py-1.5 rounded-xl font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors border ${
                                acc.status === 'Active'
                                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200'
                                  : 'bg-[#ECEAF8] hover:bg-[#DFDAF8] text-[#6C47FF] border-[#6C47FF]/20'
                              }`}
                            >
                              {acc.status === 'Active' ? (
                                <Power className="w-3 h-3" />
                              ) : (
                                <CheckCircle2 className="w-3 h-3" />
                              )}
                              <span>{getStatusActionLabel(acc.status)}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filteredAccounts.map((acc) => {
              const badge = STATUS_BADGE_MAP[acc.status];
              return (
                <div
                  key={acc.id}
                  className="bg-white/95 backdrop-blur-md rounded-2xl p-4 border border-white/80 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-[#1C1635]">{acc.name}</h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ECEAF8] text-[#6C47FF]">
                          {acc.role}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">{acc.email}</p>
                      <p className="text-xs text-slate-500">{acc.phone}</p>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${badge.bg} ${badge.text} ${badge.border}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                      <span>{badge.label}</span>
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 bg-slate-50 rounded-xl p-2.5 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-[#1C1635]">
                      <Store className="w-3.5 h-3.5 text-[#6C47FF]" />
                      <span>{acc.outletName}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Terakhir login: {formatLastLogin(acc.lastLoginAt)}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(acc)}
                      className="flex-1 py-2 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => requestStatusChange(acc)}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer border ${
                        acc.status === 'Active'
                          ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200'
                          : 'bg-[#ECEAF8] hover:bg-[#DFDAF8] text-[#6C47FF] border-[#6C47FF]/20'
                      }`}
                    >
                      {acc.status === 'Active' ? (
                        <Power className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      <span>{getStatusActionLabel(acc.status)}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Modal Tambah / Edit Akun */}
      <AccountFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingAccount(null);
        }}
        accountToEdit={editingAccount}
        outlets={outlets}
        onSave={handleSaveAccount}
      />

      {/* Konfirmasi Perubahan Status Akun */}
      <ConfirmDialog
        isOpen={Boolean(statusConfirmTarget)}
        minimal
        title={
          statusConfirmTarget?.nextStatus === 'Inactive'
            ? 'Anda yakin ingin menonaktifkan akun ini?'
            : 'Anda yakin ingin mengaktifkan akun ini?'
        }
        variant={statusConfirmTarget?.nextStatus === 'Inactive' ? 'warning' : 'primary'}
        confirmLabel={
          statusConfirmTarget ? getStatusActionLabel(statusConfirmTarget.account.status) : 'Konfirmasi'
        }
        onCancel={() => setStatusConfirmTarget(null)}
        onConfirm={handleConfirmStatusChange}
      />
    </div>
  );
};

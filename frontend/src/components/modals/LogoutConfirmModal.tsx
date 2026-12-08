import React from 'react';
import { ConfirmDialog } from '../common/ConfirmDialog';

export interface LogoutConfirmModalProps {
  isOpen: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const LogoutConfirmModal: React.FC<LogoutConfirmModalProps> = ({
  isOpen,
  onCancel,
  onConfirm,
}) => {
  return (
    <ConfirmDialog
      isOpen={isOpen}
      variant="danger"
      title="Yakin ingin keluar dari akun?"
      message="Sesi aktif Anda akan diakhiri dan Anda harus masuk kembali untuk mengakses POS Kiyaku."
      confirmLabel="Keluar"
      cancelLabel="Batal"
      zIndexClass="z-[70]"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
};

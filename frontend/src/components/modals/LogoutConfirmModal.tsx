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
      variant="primary"
      minimal
      title="Anda yakin ingin keluar?"
      confirmLabel="Keluar"
      cancelLabel="Batal"
      zIndexClass="z-[70]"
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
};

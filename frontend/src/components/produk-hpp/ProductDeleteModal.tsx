import React, { useState } from 'react';
import { ProductItem } from '../../data/productHppData';
import { ProductUsageInfo } from '../../data/productStore';
import { ConfirmDialog } from '../common/ConfirmDialog';

interface ProductDeleteModalProps {
  product: ProductItem | null;
  usageInfo?: ProductUsageInfo;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (productId: string) => Promise<boolean | void> | boolean | void;
  onDeactivate?: (productId: string) => Promise<boolean | void> | boolean | void;
}

export const ProductDeleteModal: React.FC<ProductDeleteModalProps> = ({
  product,
  usageInfo,
  isOpen,
  onClose,
  onConfirm,
  onDeactivate,
}) => {
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen || !product) return null;

  const isUsed = Boolean(usageInfo?.isUsed);
  const txCount = usageInfo?.transactionCount || 0;
  const isProductActive = product.isActive !== false;

  const handleConfirmDelete = async () => {
    if (isProcessing || isUsed) return;
    setIsProcessing(true);
    try {
      const result = await onConfirm(product.id);
      if (result !== false) {
        onClose();
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDeactivate = async () => {
    if (isProcessing || !onDeactivate) return;
    setIsProcessing(true);
    try {
      const result = await onDeactivate(product.id);
      if (result !== false) {
        onClose();
      }
    } finally {
      setIsProcessing(false);
    }
  };

  if (isUsed) {
    return (
      <ConfirmDialog
        isOpen={isOpen}
        variant="warning"
        title="Data tidak dapat dihapus"
        itemName={product.name}
        message={`Produk masih memiliki ${txCount} riwayat transaksi penjualan. Untuk menjaga riwayat transaksi dan laporan keuangan tetap akurat, produk ini tidak dapat dihapus.${
          isProductActive
            ? ' Gunakan fitur Nonaktifkan jika produk sudah tidak digunakan lagi.'
            : ' Produk ini sudah berstatus Nonaktif dan tetap disimpan untuk kebutuhan historis.'
        }`}
        confirmLabel="Nonaktifkan Produk"
        cancelLabel="Tutup"
        hideConfirmButton={!isProductActive || !onDeactivate}
        isLoading={isProcessing}
        onCancel={onClose}
        onConfirm={handleDeactivate}
      />
    );
  }

  return (
    <ConfirmDialog
      isOpen={isOpen}
      variant="danger"
      title="Hapus produk ini?"
      itemName={product.name}
      message="Produk belum memiliki riwayat transaksi sehingga aman dihapus dari daftar produk."
      confirmLabel="Ya, hapus"
      cancelLabel="Batal"
      isLoading={isProcessing}
      secondaryAction={
        isProductActive && onDeactivate
          ? {
              label: 'Nonaktifkan Saja',
              onClick: handleDeactivate,
            }
          : undefined
      }
      onCancel={onClose}
      onConfirm={handleConfirmDelete}
    />
  );
};

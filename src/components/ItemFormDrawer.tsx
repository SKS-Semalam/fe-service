import { useState } from 'react';
import { X } from 'lucide-react';
import type { Item, ItemPayload } from '@/types/api';
import { ItemForm } from './ItemForm';

interface ItemFormDrawerProps {
  open: boolean;
  item: Item | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: ItemPayload, approveAfterSave?: boolean) => Promise<void>;
}

export function ItemFormDrawer({
  open,
  item,
  isSubmitting,
  onClose,
  onSubmit,
}: ItemFormDrawerProps) {
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  if (!open) return null;

  const isEditMode = Boolean(item);
  const isLocked = item ? item.status !== 'pending' : false;

  const handleClose = () => {
    if (isSubmitting) return;
    if (hasUnsavedChanges) {
      const confirmed = window.confirm(
        'Ada perubahan yang belum disimpan. Yakin ingin menutup formulir ini?'
      );
      if (!confirmed) return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[1px]"
        onClick={handleClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        className="relative z-10 flex h-full w-full flex-col bg-white shadow-xl sm:max-w-[480px]"
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
          <div>
            <h2
              id="drawer-title"
              className="text-[18px] font-semibold leading-6 text-[#0F172A]"
            >
              {isEditMode
                ? isLocked
                  ? 'Detail Barang'
                  : 'Validasi & Edit Barang'
                : 'Tambah Barang Manual'}
            </h2>
            <p className="mt-0.5 text-[12px] text-[#64748B]">
              {isEditMode
                ? 'Periksa kecocokan data ekstraksi AI dengan pesan asli pelanggan.'
                : 'Barang baru akan berstatus Menunggu Validasi dan dinilai risikonya oleh ML.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Tutup panel"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F5F7FA] hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          <ItemForm
            item={item}
            isSubmitting={isSubmitting}
            onDirtyChange={setHasUnsavedChanges}
            onCancel={handleClose}
            onSubmit={onSubmit}
          />
        </div>
      </div>
    </div>
  );
}

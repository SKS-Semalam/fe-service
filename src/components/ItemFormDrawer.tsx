import { useCallback, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Item, ItemPayload } from '@/types/api';
import { ConfirmDialog } from './ConfirmDialog';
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
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);

  const handleClose = useCallback(() => {
    if (isSubmitting) return;
    if (hasUnsavedChanges) {
      setDiscardDialogOpen(true);
      return;
    }
    onClose();
  }, [hasUnsavedChanges, isSubmitting, onClose]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !discardDialogOpen) {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, discardDialogOpen, handleClose]);

  if (!open) return null;

  const isEditMode = Boolean(item);
  const isLocked = item ? item.status !== 'pending' : false;

  return (
    <>
      <div className="fixed inset-0 z-40 flex justify-end">
        <div
          className="fixed inset-0 bg-[#111827]/45 backdrop-blur-[1px]"
          onClick={handleClose}
        />

        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-title"
          className="relative z-10 flex h-full w-full flex-col bg-white shadow-xl sm:max-w-[480px]"
        >
          <div className="flex items-center justify-between border-b border-[#111827]/[0.08] px-6 py-4">
            <div>
              <h2
                id="drawer-title"
                className="text-[18px] font-semibold leading-6 tracking-[-0.01em] text-[#111827]"
              >
                {isEditMode
                  ? isLocked
                    ? 'Detail Barang'
                    : 'Validasi & Edit Barang'
                  : 'Tambah Barang Manual'}
              </h2>
              <p className="mt-0.5 text-[12px] text-[#6B7487]">
                {isEditMode
                  ? 'Periksa kecocokan data ekstraksi AI dengan pesan asli pelanggan.'
                  : 'Barang baru akan berstatus Menunggu Validasi dan dinilai risikonya oleh ML.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Tutup panel"
              className="rounded-lg p-1.5 text-[#6B7487] hover:bg-[#F5F7FA] hover:text-[#111827]"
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

      <ConfirmDialog
        open={discardDialogOpen}
        title="Buang perubahan?"
        description="Ada perubahan pada formulir yang belum disimpan. Yakin ingin menutup panel ini?"
        confirmLabel="Tutup panel"
        cancelLabel="Lanjut mengedit"
        variant="warning"
        onConfirm={() => {
          setDiscardDialogOpen(false);
          setHasUnsavedChanges(false);
          onClose();
        }}
        onCancel={() => setDiscardDialogOpen(false)}
      />
    </>
  );
}

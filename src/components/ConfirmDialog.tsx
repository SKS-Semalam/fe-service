import React, { useEffect } from 'react';
import { AlertTriangle, Loader2, ShieldAlert, Trash2, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Batal',
  variant = 'danger',
  isLoading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isLoading, onCancel]);

  if (!open) return null;

  const iconBg =
    variant === 'danger'
      ? 'bg-[#FEF0F0] text-[#B91C1C]'
      : variant === 'warning'
      ? 'bg-[#FFF7DC] text-[#855E00]'
      : 'bg-[#EEF4FF] text-[#0E3E81]';

  const btnStyle =
    variant === 'danger'
      ? 'bg-[#B91C1C] hover:bg-[#991B1B] text-white'
      : variant === 'warning'
      ? 'bg-[#B91C1C] hover:bg-[#991B1B] text-white'
      : 'bg-[#0E3E81] hover:bg-[#0A2E61] text-white';

  const Icon =
    variant === 'danger' ? Trash2 : variant === 'warning' ? ShieldAlert : AlertTriangle;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) {
          onCancel();
        }
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-[#111827]/[0.08] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${iconBg}`}>
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <h3
                id="confirm-dialog-title"
                className="text-[16px] font-semibold leading-6 text-[#111827]"
              >
                {title}
              </h3>
              <div className="mt-2 text-[14px] leading-[22px] text-[#6B7487]">
                {description}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            aria-label="Tutup dialog"
            className="rounded-md p-1 text-[#6B7487] hover:bg-[#F5F7FA] hover:text-[#111827]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="inline-flex h-9 items-center justify-center rounded-[8px] border border-[#111827]/[0.10] bg-white px-4 text-[13px] font-medium text-[#111827] hover:bg-[#F5F7FA] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`inline-flex h-9 items-center justify-center gap-2 rounded-[8px] px-4 text-[13px] font-medium transition-colors disabled:opacity-60 ${btnStyle}`}
          >
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Check,
  Eye,
  EyeOff,
  Loader2,
  MessageSquareText,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { Item, ItemPayload } from '@/types/api';
import {
  itemFormSchema,
  KATEGORI_PRESETS,
  SATUAN_OPTIONS,
  type ItemFormValues,
} from '@/schemas/itemSchema';
import { ApiClientError } from '@/services/api';
import { formatExactWIB, maskPhoneNumber } from '@/utils/format';
import { RiskBadge, SourceTag, StatusBadge } from './Badges';

interface ItemFormDrawerProps {
  open: boolean;
  item: Item | null; // null = create mode, Item = edit/detail mode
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
  const isEditMode = Boolean(item);
  const isLocked = item ? item.status !== 'pending' : false;
  const [showPhone, setShowPhone] = useState(false);
  const [customCategory, setCustomCategory] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { errors, isDirty },
  } = useForm<ItemFormValues>({
    resolver: zodResolver(itemFormSchema),
    mode: 'onBlur',
    defaultValues: {
      nama_barang: '',
      kategori: 'Makanan',
      jumlah: 1,
      satuan: 'pcs',
      estimasi_nilai: 0,
      negara_tujuan: '',
      catatan_admin: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    setShowPhone(false);

    if (item) {
      const isPreset = KATEGORI_PRESETS.includes(
        item.kategori as (typeof KATEGORI_PRESETS)[number]
      );
      setCustomCategory(!isPreset);
      reset({
        nama_barang: item.nama_barang,
        kategori: item.kategori,
        jumlah: item.jumlah,
        satuan: item.satuan,
        estimasi_nilai: item.estimasi_nilai,
        negara_tujuan: item.negara_tujuan ?? '',
        catatan_admin: item.catatan_admin ?? '',
      });
    } else {
      setCustomCategory(false);
      reset({
        nama_barang: '',
        kategori: 'Makanan',
        jumlah: 1,
        satuan: 'pcs',
        estimasi_nilai: 0,
        negara_tujuan: '',
        catatan_admin: '',
      });
    }
  }, [open, item, reset]);

  const handleClose = () => {
    if (isSubmitting) return;
    if (isDirty && !isLocked) {
      const confirmed = window.confirm(
        'Ada perubahan yang belum disimpan. Yakin ingin menutup formulir ini?'
      );
      if (!confirmed) return;
    }
    onClose();
  };

  const submitWith = (approveAfterSave: boolean) =>
    handleSubmit(async (values) => {
      const payload: ItemPayload = {
        nama_barang: values.nama_barang,
        kategori: values.kategori,
        jumlah: Number(values.jumlah),
        satuan: values.satuan,
        estimasi_nilai: Number(values.estimasi_nilai),
        negara_tujuan: values.negara_tujuan || null,
        catatan_admin: values.catatan_admin || null,
      };

      try {
        await onSubmit(payload, approveAfterSave);
      } catch (err) {
        if (err instanceof ApiClientError && err.details?.length) {
          for (const detail of err.details) {
            if (detail.field in values) {
              setError(detail.field as keyof ItemFormValues, {
                type: 'server',
                message: detail.message,
              });
            }
          }
        }
      }
    });

  const currentCategory = watch('kategori');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[1px]"
        onClick={handleClose}
      />

      {/* Drawer Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        className="relative z-10 flex h-full w-full flex-col bg-white shadow-xl sm:max-w-[480px]"
      >
        {/* Header */}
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

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Verification Block (Edit/Detail Mode Only) */}
          {item && (
            <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F7F9FC] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusBadge status={item.status} />
                  <RiskBadge
                    riskLevel={item.risk_level}
                    riskScore={item.risk_score}
                    showScore
                  />
                </div>
                <SourceTag source={item.source} />
              </div>

              {item.is_dangerous && (
                <div className="flex items-start gap-2 rounded-[8px] border border-[#B91C1C]/30 bg-[#FEF0F0] p-3 text-[12px] text-[#B91C1C]">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    <strong>Peringatan Barang Berbahaya:</strong> Model ML menandai item ini berisiko tinggi. Pastikan kepatuhan kepabeanan sebelum menyetujui.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-[12px]">
                <div>
                  <span className="text-[#64748B]">Diterima</span>
                  <p className="font-medium text-[#0F172A] mt-0.5">
                    {formatExactWIB(item.created_at)}
                  </p>
                </div>
                <div>
                  <span className="text-[#64748B]">No. WhatsApp Pelanggan</span>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span className="font-medium text-[#0F172A]">
                      {showPhone
                        ? item.customer_phone || '-'
                        : maskPhoneNumber(item.customer_phone)}
                    </span>
                    {item.customer_phone && (
                      <button
                        type="button"
                        onClick={() => setShowPhone((v) => !v)}
                        aria-label={showPhone ? 'Sembunyikan nomor' : 'Tampilkan nomor'}
                        className="text-[#0E3E81] hover:underline inline-flex items-center gap-0.5"
                      >
                        {showPhone ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {item.original_message && (
                <div className="rounded-[8px] border border-[#E2E8F0] bg-white p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                    <MessageSquareText className="h-3.5 w-3.5 text-[#0E3E81]" />
                    Pesan Asli WhatsApp
                  </div>
                  <p className="mt-1.5 text-[13px] leading-5 text-[#0F172A] italic">
                    “{item.original_message}”
                  </p>
                </div>
              )}
            </div>
          )}

          {isLocked && (
            <div className="rounded-[8px] border border-[#E2E8F0] bg-[#FFF7DC] px-3.5 py-2.5 text-[12px] text-[#855E00]">
              Item berstatus <strong>{item?.status === 'approved' ? 'Disetujui' : 'Dihapus'}</strong> tidak dapat diedit. Jika perlu koreksi, hapus item dan buat ulang.
            </div>
          )}

          {/* Form Fields */}
          <form id="item-form" onSubmit={submitWith(false)} className="space-y-4">
            {/* Nama Barang */}
            <div>
              <label
                htmlFor="nama_barang"
                className="block text-[13px] font-medium text-[#0F172A]"
              >
                Nama Barang <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="nama_barang"
                type="text"
                disabled={isLocked || isSubmitting}
                aria-describedby={errors.nama_barang ? 'err-nama_barang' : undefined}
                placeholder="Contoh: Kimchi 1kg"
                {...register('nama_barang')}
                className="mt-1.5 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA] disabled:text-[#64748B]"
              />
              {errors.nama_barang && (
                <p id="err-nama_barang" className="mt-1 text-[12px] text-[#B91C1C]">
                  {errors.nama_barang.message}
                </p>
              )}
            </div>

            {/* Kategori */}
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="kategori"
                  className="block text-[13px] font-medium text-[#0F172A]"
                >
                  Kategori <span className="text-[#B91C1C]">*</span>
                </label>
                {!isLocked && (
                  <button
                    type="button"
                    onClick={() => setCustomCategory((v) => !v)}
                    className="text-[12px] font-medium text-[#0E3E81] hover:underline"
                  >
                    {customCategory ? 'Pilih dari daftar' : 'Tulis kategori lain'}
                  </button>
                )}
              </div>
              {customCategory ? (
                <input
                  id="kategori"
                  type="text"
                  disabled={isLocked || isSubmitting}
                  aria-describedby={errors.kategori ? 'err-kategori' : undefined}
                  placeholder="Masukkan kategori barang"
                  {...register('kategori')}
                  className="mt-1.5 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[14px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
                />
              ) : (
                <select
                  id="kategori"
                  disabled={isLocked || isSubmitting}
                  aria-describedby={errors.kategori ? 'err-kategori' : undefined}
                  value={currentCategory}
                  {...register('kategori')}
                  className="mt-1.5 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[14px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
                >
                  {KATEGORI_PRESETS.map((kat) => (
                    <option key={kat} value={kat}>
                      {kat}
                    </option>
                  ))}
                </select>
              )}
              {errors.kategori && (
                <p id="err-kategori" className="mt-1 text-[12px] text-[#B91C1C]">
                  {errors.kategori.message}
                </p>
              )}
            </div>

            {/* Jumlah & Satuan */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="jumlah"
                  className="block text-[13px] font-medium text-[#0F172A]"
                >
                  Jumlah <span className="text-[#B91C1C]">*</span>
                </label>
                <input
                  id="jumlah"
                  type="number"
                  min={1}
                  step={1}
                  disabled={isLocked || isSubmitting}
                  aria-describedby={errors.jumlah ? 'err-jumlah' : undefined}
                  {...register('jumlah')}
                  className="mt-1.5 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[14px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
                />
                {errors.jumlah && (
                  <p id="err-jumlah" className="mt-1 text-[12px] text-[#B91C1C]">
                    {errors.jumlah.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="satuan"
                  className="block text-[13px] font-medium text-[#0F172A]"
                >
                  Satuan <span className="text-[#B91C1C]">*</span>
                </label>
                <select
                  id="satuan"
                  disabled={isLocked || isSubmitting}
                  aria-describedby={errors.satuan ? 'err-satuan' : undefined}
                  {...register('satuan')}
                  className="mt-1.5 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[14px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
                >
                  {SATUAN_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                {errors.satuan && (
                  <p id="err-satuan" className="mt-1 text-[12px] text-[#B91C1C]">
                    {errors.satuan.message}
                  </p>
                )}
              </div>
            </div>

            {/* Estimasi Nilai (IDR) */}
            <div>
              <label
                htmlFor="estimasi_nilai"
                className="block text-[13px] font-medium text-[#0F172A]"
              >
                Estimasi Nilai (Rp) <span className="text-[#B91C1C]">*</span>
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-medium text-[#64748B]">
                  Rp
                </span>
                <input
                  id="estimasi_nilai"
                  type="text"
                  inputMode="numeric"
                  disabled={isLocked || isSubmitting}
                  aria-describedby={errors.estimasi_nilai ? 'err-estimasi_nilai' : undefined}
                  placeholder="450000"
                  {...register('estimasi_nilai')}
                  className="w-full rounded-[8px] border border-[#E2E8F0] bg-white py-2.5 pl-10 pr-3.5 text-[14px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
                />
              </div>
              {errors.estimasi_nilai && (
                <p id="err-estimasi_nilai" className="mt-1 text-[12px] text-[#B91C1C]">
                  {errors.estimasi_nilai.message}
                </p>
              )}
            </div>

            {/* Negara Tujuan */}
            <div>
              <label
                htmlFor="negara_tujuan"
                className="block text-[13px] font-medium text-[#0F172A]"
              >
                Negara Tujuan (Opsional)
              </label>
              <select
                id="negara_tujuan"
                disabled={isLocked || isSubmitting}
                aria-describedby={errors.negara_tujuan ? 'err-negara_tujuan' : undefined}
                {...register('negara_tujuan')}
                className="mt-1.5 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[14px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
              >
                <option value="">Belum ditentukan</option>
                <option value="KR">Korea Selatan (KR)</option>
                <option value="MY">Malaysia (MY)</option>
                <option value="SG">Singapura (SG)</option>
                <option value="JP">Jepang (JP)</option>
                <option value="TW">Taiwan (TW)</option>
              </select>
              {errors.negara_tujuan && (
                <p id="err-negara_tujuan" className="mt-1 text-[12px] text-[#B91C1C]">
                  {errors.negara_tujuan.message}
                </p>
              )}
            </div>

            {/* Catatan Admin */}
            <div>
              <label
                htmlFor="catatan_admin"
                className="block text-[13px] font-medium text-[#0F172A]"
              >
                Catatan Admin (Opsional)
              </label>
              <textarea
                id="catatan_admin"
                rows={3}
                disabled={isLocked || isSubmitting}
                aria-describedby={errors.catatan_admin ? 'err-catatan_admin' : undefined}
                placeholder="Catatan internal untuk proses validasi atau manifes..."
                {...register('catatan_admin')}
                className="mt-1.5 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[14px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
              />
              {errors.catatan_admin && (
                <p id="err-catatan_admin" className="mt-1 text-[12px] text-[#B91C1C]">
                  {errors.catatan_admin.message}
                </p>
              )}
            </div>
          </form>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E2E8F0] bg-[#F7F9FC] px-6 py-4">
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="rounded-[8px] border border-[#E2E8F0] bg-white px-4 py-2 text-[13px] font-medium text-[#0F172A] hover:bg-[#F5F7FA] disabled:opacity-50"
          >
            {isLocked ? 'Tutup' : 'Batal'}
          </button>

          {!isLocked && (
            <>
              <button
                type="submit"
                form="item-form"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-[8px] border border-[#0E3E81] bg-white px-4 py-2 text-[13px] font-medium text-[#0E3E81] hover:bg-[#EEF4FF] disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSubmitting ? 'Menyimpan…' : 'Simpan'}
              </button>

              {isEditMode && item?.status === 'pending' && (
                <button
                  type="button"
                  onClick={submitWith(true)}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-[8px] bg-[#0E3E81] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#0A2E61] disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  Simpan & Setujui
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

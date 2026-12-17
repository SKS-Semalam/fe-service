import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  Loader2,
  MessageSquareText,
  ShieldAlert,
} from 'lucide-react';
import type { Item, ItemPayload } from '@/types/api';
import {
  DESTINATION_COUNTRIES,
  itemFormSchema,
  KATEGORI_PRESETS,
  SATUAN_OPTIONS,
  type ItemFormValues,
} from '@/schemas/itemSchema';
import { ApiClientError, fetchOrders } from '@/services/api';
import { formatExactWIB, formatIDRWithDecimals, maskPhoneNumber } from '@/utils/format';
import { RiskBadge, SourceTag, StatusBadge } from './Badges';

interface ItemFormProps {
  item: Item | null;
  isSubmitting: boolean;
  formId?: string;
  onDirtyChange?: (dirty: boolean) => void;
  onCancel: () => void;
  onSubmit: (payload: ItemPayload, approveAfterSave?: boolean) => Promise<void>;
}

export function ItemForm({
  item,
  isSubmitting,
  formId = 'item-form',
  onDirtyChange,
  onCancel,
  onSubmit,
}: ItemFormProps) {
  const isEditMode = Boolean(item);
  const isLocked = item ? item.status !== 'pending' : false;
  const [showPhone, setShowPhone] = useState(false);
  const [customCategory, setCustomCategory] = useState(false);

  const { data: ordersRes, isLoading: isOrdersLoading } = useQuery({
    queryKey: ['orders', 'item-form-select', 'open'],
    queryFn: () => fetchOrders({ status: 'open', limit: 50, page: 1 }),
  });
  const availableOrders = (ordersRes?.data ?? []).filter((o) => o.status !== 'closed');
  const noOrdersAvailable = !isEditMode && !isOrdersLoading && availableOrders.length === 0;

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
      order_id: '',
      nama_barang: '',
      kategori: 'Makanan',
      jumlah: 1,
      satuan: 'pcs',
      estimasi_nilai: 0,
      declared_value: null,
      brand_info: '',
      negara_tujuan: '',
      catatan_admin: '',
    },
  });

  useEffect(() => {
    onDirtyChange?.(isDirty && !isLocked);
  }, [isDirty, isLocked, onDirtyChange]);

  useEffect(() => {
    setShowPhone(false);
    if (item) {
      const isPreset = KATEGORI_PRESETS.includes(
        item.kategori as (typeof KATEGORI_PRESETS)[number]
      );
      setCustomCategory(!isPreset);
      reset({
        order_id: item.order_id ?? '',
        nama_barang: item.nama_barang,
        kategori: item.kategori,
        jumlah: item.jumlah,
        satuan: item.satuan,
        estimasi_nilai: item.estimasi_nilai,
        declared_value: item.declared_value ?? null,
        brand_info: item.brand_info ?? '',
        negara_tujuan: item.negara_tujuan ?? '',
        catatan_admin: item.catatan_admin ?? '',
      });
    } else {
      setCustomCategory(false);
      reset({
        order_id: '',
        nama_barang: '',
        kategori: 'Makanan',
        jumlah: 1,
        satuan: 'pcs',
        estimasi_nilai: 0,
        declared_value: null,
        brand_info: '',
        negara_tujuan: '',
        catatan_admin: '',
      });
    }
  }, [item, reset]);

  const submitWith = (approveAfterSave: boolean) =>
    handleSubmit(async (values) => {
      if (!isEditMode && !values.order_id) {
        setError('order_id', {
          type: 'manual',
          message: 'Order wajib dipilih untuk penambahan barang manual.',
        });
        return;
      }

      const payload: ItemPayload = {
        order_id: values.order_id || null,
        nama_barang: values.nama_barang,
        kategori: values.kategori,
        jumlah: Number(values.jumlah),
        satuan: values.satuan,
        estimasi_nilai: Number(values.estimasi_nilai),
        declared_value:
          values.declared_value !== null && values.declared_value !== undefined
            ? Number(values.declared_value)
            : null,
        brand_info: values.brand_info || null,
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
  const rawNilai = watch('estimasi_nilai');
  const catatanValue = watch('catatan_admin') ?? '';
  const parsedNilai = Number(String(rawNilai).replace(/\./g, '').replace(/,/g, ''));

  return (
    <div className="space-y-5">
      {/* Verification Block (Edit/Detail Mode Only) */}
      {item && (
        <div className="rounded-[12px] border border-[#111827]/[0.08] bg-[#F7F9FC] p-4 space-y-3">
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
              <span className="text-[#6B7487]">Diterima</span>
              <p className="font-medium text-[#111827] mt-0.5">
                {formatExactWIB(item.created_at)}
              </p>
            </div>
            <div>
              <span className="text-[#6B7487]">No. WhatsApp Pelanggan</span>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span className="font-medium text-[#111827]">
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
            <div className="rounded-[8px] border border-[#111827]/[0.08] bg-white p-3">
              <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#6B7487]">
                <MessageSquareText className="h-3.5 w-3.5 text-[#0E3E81]" strokeWidth={1.5} />
                Pesan asli WhatsApp
              </div>
              <p className="mt-1.5 text-[13px] leading-5 text-[#111827]">
                “{item.original_message}”
              </p>
            </div>
          )}
        </div>
      )}

      {isLocked && (
        <div className="rounded-[8px] border border-[#111827]/[0.08] bg-[#FFF7DC] px-3.5 py-2.5 text-[12px] text-[#855E00]">
          Item berstatus{' '}
          <strong>{item?.status === 'approved' ? 'Disetujui' : 'Dihapus'}</strong> tidak dapat
          diedit. Jika perlu koreksi, hapus item dan buat ulang.
        </div>
      )}

      {/* Form Fields */}
      <form id={formId} onSubmit={submitWith(false)} className="space-y-4">
        {noOrdersAvailable && (
          <div className="rounded-[8px] border border-[#F4B400]/50 bg-[#FFF7DC] p-3.5 text-[12px] text-[#855E00]">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-1.5">
                <p className="font-semibold">
                  Belum ada Order yang tersedia
                </p>
                <p>
                  Buat Order terlebih dahulu sebelum menambah barang manual agar barang dapat divalidasi dan diekspor ke manifes.
                </p>
                <Link
                  to="/orders"
                  className="inline-flex items-center rounded-[6px] bg-[#0E3E81] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#0A2E61]"
                >
                  Buat Order Sekarang →
                </Link>
              </div>
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor="order_id"
            className="block text-[13px] font-medium text-[#111827]"
          >
            Hubungkan ke Order{' '}
            {!isEditMode ? <span className="text-[#B91C1C]">*</span> : '(Opsional)'}
          </label>
          <select
            id="order_id"
            disabled={isLocked || isSubmitting || isOrdersLoading || noOrdersAvailable}
            aria-describedby={errors.order_id ? 'err-order_id' : undefined}
            {...register('order_id')}
            className="mt-1.5 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] transition-none focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
          >
            <option value="">
              {isOrdersLoading
                ? 'Memuat daftar order…'
                : isEditMode
                ? 'Tanpa Order (tidak ikut ekspor manifes)'
                : 'Pilih Order…'}
            </option>
            {availableOrders.map((o) => (
              <option key={o.id} value={o.id}>
                {o.hawb || o.package_ref || `ORD-${o.id.slice(0, 8).toUpperCase()}`}
                {o.consignee_name ? ` — ${o.consignee_name}` : ''}
              </option>
            ))}
          </select>
          {errors.order_id && (
            <p id="err-order_id" className="mt-1 text-[12px] text-[#B91C1C]">
              {errors.order_id.message}
            </p>
          )}
          <p className="mt-1 text-[11px] text-[#6B7487]">
            Pilih Order agar barang ini bisa diekspor ke manifes setelah disetujui.
          </p>
        </div>

        <div>
          <label
            htmlFor="nama_barang"
            className="block text-[13px] font-medium text-[#111827]"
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
            className="mt-1.5 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] placeholder:text-[#6B7487] focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA] disabled:text-[#6B7487]"
          />
          {errors.nama_barang && (
            <p id="err-nama_barang" className="mt-1 text-[12px] text-[#B91C1C]">
              {errors.nama_barang.message}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="kategori"
              className="block text-[13px] font-medium text-[#111827]"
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
              className="mt-1.5 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] transition-none focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
            />
          ) : (
            <select
              id="kategori"
              disabled={isLocked || isSubmitting}
              aria-describedby={errors.kategori ? 'err-kategori' : undefined}
              value={currentCategory}
              {...register('kategori')}
              className="mt-1.5 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] transition-none focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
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

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="jumlah"
              className="block text-[13px] font-medium text-[#111827]"
            >
              Jumlah <span className="text-[#B91C1C]">*</span>
            </label>
            <input
              id="jumlah"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              disabled={isLocked || isSubmitting}
              aria-describedby={errors.jumlah ? 'err-jumlah' : undefined}
              onKeyDown={(e) => {
                if (['e', 'E', '+', '-', '.', ','].includes(e.key)) {
                  e.preventDefault();
                }
              }}
              onInput={(e) => {
                e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '');
              }}
              {...register('jumlah')}
              className="mt-1.5 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] transition-none focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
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
              className="block text-[13px] font-medium text-[#111827]"
            >
              Satuan <span className="text-[#B91C1C]">*</span>
            </label>
            <select
              id="satuan"
              disabled={isLocked || isSubmitting}
              aria-describedby={errors.satuan ? 'err-satuan' : undefined}
              {...register('satuan')}
              className="mt-1.5 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] transition-none focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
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

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="estimasi_nilai"
              className="block text-[13px] font-medium text-[#111827]"
            >
              Estimasi Nilai (Rp) <span className="text-[#B91C1C]">*</span>
            </label>
            {Number.isFinite(parsedNilai) && parsedNilai >= 0 && (
              <span className="text-[12px] font-medium text-[#0E3E81]">
                {formatIDRWithDecimals(parsedNilai)}
              </span>
            )}
          </div>
          <div className="relative mt-1.5">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-medium text-[#6B7487]">
              Rp
            </span>
            <input
              id="estimasi_nilai"
              type="text"
              inputMode="numeric"
              disabled={isLocked || isSubmitting}
              aria-describedby={errors.estimasi_nilai ? 'err-estimasi_nilai' : undefined}
              placeholder="450000"
              onInput={(e) => {
                e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '');
              }}
              {...register('estimasi_nilai')}
              className="w-full rounded-[8px] border border-[#111827]/[0.08] bg-white py-2.5 pl-10 pr-10 text-[14px] text-[#111827] focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
            />
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] font-medium text-[#6B7487]">
              ,00
            </span>
          </div>
          {errors.estimasi_nilai && (
            <p id="err-estimasi_nilai" className="mt-1 text-[12px] text-[#B91C1C]">
              {errors.estimasi_nilai.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="brand_info"
              className="block text-[13px] font-medium text-[#111827]"
            >
              Merek / Info Tambahan (Opsional)
            </label>
            <input
              id="brand_info"
              type="text"
              disabled={isLocked || isSubmitting}
              aria-describedby={errors.brand_info ? 'err-brand_info' : undefined}
              placeholder="Contoh: Samsung, Bibigo"
              {...register('brand_info')}
              className="mt-1.5 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] transition-none focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
            />
            {errors.brand_info && (
              <p id="err-brand_info" className="mt-1 text-[12px] text-[#B91C1C]">
                {errors.brand_info.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="declared_value"
              className="block text-[13px] font-medium text-[#111827]"
            >
              Nilai Deklarasi Customs (Opsional)
            </label>
            <input
              id="declared_value"
              type="text"
              inputMode="numeric"
              disabled={isLocked || isSubmitting}
              aria-describedby={errors.declared_value ? 'err-declared_value' : undefined}
              placeholder="Contoh: 450000"
              onInput={(e) => {
                e.currentTarget.value = e.currentTarget.value.replace(/\D/g, '');
              }}
              {...register('declared_value')}
              className="mt-1.5 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] transition-none focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
            />
            {errors.declared_value && (
              <p id="err-declared_value" className="mt-1 text-[12px] text-[#B91C1C]">
                {errors.declared_value.message}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="negara_tujuan"
            className="block text-[13px] font-medium text-[#111827]"
          >
            Negara Tujuan (Opsional)
          </label>
          <select
            id="negara_tujuan"
            disabled={isLocked || isSubmitting}
            aria-describedby={errors.negara_tujuan ? 'err-negara_tujuan' : undefined}
            {...register('negara_tujuan')}
            className="mt-1.5 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] transition-none focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
          >
            <option value="">Belum ditentukan</option>
            {DESTINATION_COUNTRIES.map((country) => (
              <option key={country.code} value={country.code}>
                {country.label} ({country.code})
              </option>
            ))}
          </select>
          {errors.negara_tujuan && (
            <p id="err-negara_tujuan" className="mt-1 text-[12px] text-[#B91C1C]">
              {errors.negara_tujuan.message}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="catatan_admin"
              className="block text-[13px] font-medium text-[#111827]"
            >
              Catatan Admin (Opsional)
            </label>
            <span className="text-[11px] text-[#6B7487]">
              {catatanValue.length} / 500
            </span>
          </div>
          <textarea
            id="catatan_admin"
            rows={3}
            disabled={isLocked || isSubmitting}
            aria-describedby={errors.catatan_admin ? 'err-catatan_admin' : undefined}
            placeholder="Catatan internal untuk proses validasi atau manifes..."
            {...register('catatan_admin')}
            className="mt-1.5 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white px-3.5 py-2.5 text-[14px] text-[#111827] placeholder:text-[#6B7487] focus:border-[#0E3E81] focus:outline-none disabled:bg-[#F5F7FA]"
          />
          {errors.catatan_admin && (
            <p id="err-catatan_admin" className="mt-1 text-[12px] text-[#B91C1C]">
              {errors.catatan_admin.message}
            </p>
          )}
        </div>

        {/* Inline Actions (used when rendered as full page or inside drawer) */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#111827]/[0.08] pt-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-[8px] border border-[#111827]/[0.08] bg-white px-4 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#F5F7FA] disabled:opacity-50"
          >
            {isLocked ? 'Tutup' : 'Batal'}
          </button>

          {!isLocked && (
            <>
              <button
                type="submit"
                disabled={isSubmitting || noOrdersAvailable}
                className="inline-flex items-center gap-2 rounded-[8px] border border-[#0E3E81] bg-white px-4 py-2 text-[13px] font-medium text-[#0E3E81] hover:bg-[#EEF4FF] disabled:cursor-not-allowed disabled:opacity-60"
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
                  Simpan &amp; Setujui
                </button>
              )}
            </>
          )}
        </div>
      </form>
    </div>
  );
}

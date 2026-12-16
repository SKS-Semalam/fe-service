import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  PackageOpen,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ItemPayload } from '@/types/api';
import {
  ApiClientError,
  approveItem,
  deleteItem,
  fetchItemById,
  fetchItems,
  updateItem,
} from '@/services/api';
import { formatExactWIB, formatIDR, maskPhoneNumber } from '@/utils/format';
import { useToast } from '@/contexts/ToastContext';
import { RiskBadge, StatusBadge } from '@/components/Badges';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ItemFormDrawer } from '@/components/ItemFormDrawer';

const HIGH_RISK_CHECKLIST = [
  'Verifikasi rincian barang, komposisi, dan kesesuaian kategori.',
  'Periksa aturan kepabeanan & izin angkut negara tujuan.',
  'Pastikan catatan hasil tinjauan terdokumentasi dengan jelas.',
];

export function ValidationPage() {
  const { id: routeId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [showPhone, setShowPhone] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<boolean[]>([false, false, false]);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Fetch pending queue sorted by attention (high risk + pending first)
  const {
    data: queueData,
    isLoading: isQueueLoading,
    isError: isQueueError,
    refetch: refetchQueue,
  } = useQuery({
    queryKey: ['items', 'validation-queue'],
    queryFn: () => fetchItems({ status: 'pending', sort: 'attention', limit: 20, page: 1 }),
    refetchInterval: 15000,
  });

  const queueItems = queueData?.data ?? [];
  const activeId = routeId || queueItems[0]?.id;

  const {
    data: itemRes,
    isLoading: isItemLoading,
    isError: isItemError,
    refetch: refetchItem,
  } = useQuery({
    queryKey: ['item', activeId],
    queryFn: () => fetchItemById(activeId!),
    enabled: Boolean(activeId),
  });

  const item = itemRes?.data ?? queueItems.find((q) => q.id === activeId) ?? null;

  // Reset checklist when switching item
  useEffect(() => {
    setCheckedSteps([false, false, false]);
    setShowPhone(false);
    setRejectReason('');
  }, [activeId]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['items'] });
    if (activeId) {
      queryClient.invalidateQueries({ queryKey: ['item', activeId] });
    }
  };

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ItemPayload }) =>
      updateItem(id, payload),
    onSuccess: () => {
      invalidateAll();
      setEditDrawerOpen(false);
      showToast({
        type: 'success',
        title: 'Barang diperbarui',
        description: 'Perubahan data dan penilaian risiko telah disimpan.',
      });
    },
    onError: (err) => {
      if (!(err instanceof ApiClientError && err.details?.length)) {
        showToast({
          type: 'error',
          title: 'Gagal memperbarui barang',
          description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
        });
      }
    },
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, confirmHighRisk }: { id: string; confirmHighRisk: boolean }) =>
      approveItem(id, confirmHighRisk),
    onSuccess: (res) => {
      invalidateAll();
      setApproveDialogOpen(false);
      showToast({
        type: 'success',
        title: 'Barang disetujui administrator',
        description: `"${res.data.nama_barang}" siap diekspor ke manifes.`,
      });
      if (routeId) {
        navigate('/barang/validasi');
      }
    },
    onError: (err) => {
      showToast({
        type: 'error',
        title: 'Keputusan tidak tersimpan',
        description: err instanceof Error ? err.message : 'Gagal menyetujui barang.',
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => deleteItem(id),
    onSuccess: () => {
      invalidateAll();
      setRejectDialogOpen(false);
      setRejectReason('');
      showToast({
        type: 'success',
        title: 'Barang ditolak & dihapus',
        description: 'Item telah dipindahkan ke status Dihapus.',
      });
      if (routeId) {
        navigate('/barang/validasi');
      }
    },
    onError: (err) => {
      showToast({
        type: 'error',
        title: 'Gagal menolak barang',
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    },
  });

  const isLoading = isQueueLoading || (Boolean(activeId) && isItemLoading && !item);
  const allChecked = checkedSteps.every(Boolean);
  const isHighRisk = item?.risk_level === 'high';
  const isPending = item?.status === 'pending';

  const toggleStep = (index: number) => {
    setCheckedSteps((prev) => prev.map((v, i) => (i === index ? !v : v)));
  };

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="h-5 w-44 rounded bg-[#ECEFF4]" />
        <div className="h-16 rounded-[12px] bg-white border border-[#111827]/[0.08]" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="h-80 rounded-[12px] bg-white border border-[#111827]/[0.08] lg:col-span-2" />
          <div className="h-80 rounded-[12px] bg-white border border-[#111827]/[0.08]" />
        </div>
      </div>
    );
  }

  if (isQueueError || isItemError) {
    return (
      <div className="space-y-4">
        <Link
          to="/barang"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0E3E81] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Data Barang
        </Link>
        <div className="rounded-[12px] border border-[#B91C1C]/30 bg-[#FEF0F0] p-6 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-[#B91C1C]" />
          <p className="mt-2 text-[15px] font-semibold text-[#B91C1C]">
            Gagal memuat data validasi barang.
          </p>
          <button
            type="button"
            onClick={() => {
              refetchQueue();
              if (activeId) refetchItem();
            }}
            className="mt-4 rounded-[8px] bg-[#B91C1C] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#991B1B]"
          >
            Coba lagi
          </button>
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="space-y-5">
        <Link
          to="/barang"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0E3E81] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Data Barang
        </Link>
        <div className="flex flex-col items-center justify-center rounded-[12px] border border-[#111827]/[0.08] bg-white px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF8EF] text-[#0F6B34]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-[18px] font-semibold text-[#111827]">
            Semua barang sudah divalidasi!
          </h2>
          <p className="mt-1 max-w-md text-[14px] text-[#6B7487]">
            Tidak ada barang berstatus Menunggu Validasi saat ini.
          </p>
          <div className="mt-5 flex gap-3">
            <Link
              to="/barang/masuk"
              className="rounded-[8px] border border-[#111827]/[0.08] bg-white px-4 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#F5F7FA]"
            >
              Lihat Barang Masuk
            </Link>
            <Link
              to="/ekspor"
              className="rounded-[8px] bg-[#0E3E81] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#0A2E61]"
            >
              Ke Laporan &amp; Ekspor
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const shortCode = `GS-${item.id.slice(0, 8).toUpperCase()}`;

  return (
    <div className="space-y-5">
      {/* Back link + Queue Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/barang"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0E3E81] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Data Barang
        </Link>

        {queueItems.length > 1 && (
          <div className="flex w-full sm:w-auto flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 text-[12px]">
            <span className="text-[#6B7487]">
              Antrean validasi ({queueItems.length}):
            </span>
            <select
              aria-label="Pilih barang dari antrean validasi"
              value={item.id}
              onChange={(e) => navigate(`/barang/validasi/${e.target.value}`)}
              className="w-full sm:w-auto rounded-[8px] border border-[#111827]/[0.08] bg-white px-3 py-1.5 text-[12px] font-medium text-[#111827] focus:border-[#0E3E81] focus:outline-none"
            >
              {queueItems.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.nama_barang} ({q.risk_level === 'high' ? 'Risiko Tinggi' : q.risk_level || 'Pending'})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Page Heading */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[26px] font-bold leading-8 tracking-[-0.02em] text-[#111827]">
            Validasi Barang
          </h1>
          <p className="mt-1 text-[13.5px] text-[#6B7487]">
            {shortCode} · Tinjau barang yang dikirim sebelum mengambil keputusan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <RiskBadge riskLevel={item.risk_level} riskScore={item.risk_score} showScore />
          <StatusBadge status={item.status} />
        </div>
      </div>

      {/* 2-Column Main Content */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left Column (2/3) */}
        <div className="space-y-5 lg:col-span-2">
          {/* Card 1: Item Summary */}
          <div className="rounded-[12px] border border-[#111827]/[0.08] bg-white p-6 space-y-5">
            <div>
              <h2 className="text-[22px] font-semibold leading-[30px] text-[#111827]">
                {item.nama_barang}
              </h2>
              <p className="mt-1 text-[14px] text-[#6B7487]">
                {item.catatan_admin ||
                  `Kategori ${item.kategori} dengan estimasi nilai ${formatIDR(item.estimasi_nilai)}.`}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-[#111827]/[0.08] pt-4 sm:grid-cols-2">
              <div>
                <span className="text-[12px] text-[#6B7487]">Jumlah &amp; Nilai</span>
                <p className="mt-0.5 text-[14px] font-semibold text-[#111827]">
                  {item.jumlah} {item.satuan} · {formatIDR(item.estimasi_nilai)}
                </p>
              </div>
              <div>
                <span className="text-[12px] text-[#6B7487]">Tanggal diterima</span>
                <p className="mt-0.5 text-[14px] font-semibold text-[#111827]">
                  {formatExactWIB(item.created_at)}
                </p>
              </div>
              <div>
                <span className="text-[12px] text-[#6B7487]">Kategori &amp; Tujuan</span>
                <p className="mt-0.5 text-[14px] font-semibold text-[#111827]">
                  {item.kategori}
                  {item.negara_tujuan ? ` · Tujuan ${item.negara_tujuan}` : ''}
                </p>
              </div>
              <div>
                <span className="text-[12px] text-[#6B7487]">Nomor WhatsApp</span>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className="text-[14px] font-semibold text-[#111827]">
                    {showPhone
                      ? item.customer_phone || '-'
                      : maskPhoneNumber(item.customer_phone)}
                  </span>
                  {item.customer_phone && (
                    <button
                      type="button"
                      onClick={() => setShowPhone((v) => !v)}
                      aria-label={showPhone ? 'Sembunyikan nomor' : 'Tampilkan nomor'}
                      className="text-[#0E3E81] hover:opacity-80"
                    >
                      {showPhone ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="border-t border-[#111827]/[0.08] pt-3 text-[12px] font-medium text-[#6B7487]">
              SUMBER / {item.source === 'whatsapp' ? 'Pengiriman WhatsApp' : 'Input Manual Admin'} · {shortCode}
            </div>
          </div>

          {/* Card 2: Pesan WhatsApp asli */}
          <div className="rounded-[12px] border border-[#111827]/[0.08] bg-white p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[16px] font-semibold text-[#111827]">
                Pesan WhatsApp asli
              </h3>
              <span className="text-[12px] text-[#6B7487]">
                {formatExactWIB(item.created_at)}
              </span>
            </div>

            {item.original_message ? (
              <div className="rounded-[8px] bg-[#F7F9FC] p-4 text-[14px] leading-[22px] text-[#111827]">
                “{item.original_message}”
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-[8px] bg-[#F7F9FC] p-4 text-[13px] text-[#6B7487]">
                <PackageOpen className="h-4 w-4 shrink-0" />
                <span>Barang ini didaftarkan langsung secara manual oleh administrator.</span>
              </div>
            )}

            <p className="text-[12px] text-[#6B7487]">
              Pesan asli disimpan untuk peninjauan administrator terhadap hasil ekstraksi AI.
            </p>
          </div>

          {/* Card 3: Riwayat validasi */}
          <div className="rounded-[12px] border border-[#111827]/[0.08] bg-white p-6 space-y-4">
            <h3 className="text-[16px] font-semibold text-[#111827]">
              Riwayat validasi
            </h3>

            <div className="space-y-4 text-[13px]">
              <div className="flex items-start gap-3">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#0E3E81]" />
                <div>
                  <p className="font-semibold text-[#111827]">
                    Barang diterima melalui {item.source === 'whatsapp' ? 'WhatsApp' : 'Input Manual'}
                  </p>
                  <p className="text-[12px] text-[#6B7487]">
                    {formatExactWIB(item.created_at)} · Penerimaan sistem
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                    isHighRisk ? 'bg-[#B91C1C]' : 'bg-[#F4B400]'
                  }`}
                />
                <div>
                  <p className="font-semibold text-[#111827]">
                    AI menilai potensi risiko ({item.risk_level ?? 'belum dinilai'}) — belum ada keputusan
                  </p>
                  <p className="text-[12px] text-[#6B7487]">
                    Skor risiko ML: {typeof item.risk_score === 'number' ? item.risk_score.toFixed(2) : '-'}
                    {item.risk_model_version ? ` · Model ${item.risk_model_version}` : ' · Analisis pendukung'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                    item.status === 'approved'
                      ? 'bg-[#16A34A]'
                      : item.status === 'deleted'
                      ? 'bg-[#B91C1C]'
                      : 'bg-[#0E3E81]'
                  }`}
                />
                <div>
                  <p className="font-semibold text-[#111827]">
                    {item.status === 'approved'
                      ? 'Disetujui administrator'
                      : item.status === 'deleted'
                      ? 'Ditolak / dihapus administrator'
                      : 'Menunggu validasi administrator'}
                  </p>
                  <p className="text-[12px] text-[#6B7487]">
                    {item.approved_at
                      ? formatExactWIB(item.approved_at)
                      : 'Belum ada persetujuan atau penolakan'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (1/3) */}
        <div className="space-y-5">
          {/* Card 1: Penilaian Risiko AI */}
          <div className="rounded-[12px] border border-[#0E3E81]/30 bg-white p-5 space-y-4">
            <div className="flex items-center gap-3 rounded-[8px] bg-[#0E3E81] px-4 py-3 text-white">
              <ShieldCheck className="h-5 w-5 shrink-0 text-[#F4B400]" />
              <div>
                <p className="text-[14px] font-semibold leading-tight">
                  Penilaian Risiko AI
                </p>
                <p className="text-[11px] font-semibold tracking-wider text-[#F4B400]">
                  HANYA REKOMENDASI
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <RiskBadge riskLevel={item.risk_level} riskScore={item.risk_score} showScore />
              <span
                className={`text-[12px] font-medium ${
                  isHighRisk ? 'text-[#B91C1C]' : 'text-[#6B7487]'
                }`}
              >
                {isHighRisk
                  ? 'Perlu tinjauan manual tambahan'
                  : 'Risiko standar terdeteksi'}
              </span>
            </div>

            <div className="space-y-2 text-[13px]">
              <p className="font-semibold text-[#111827]">Alasan barang ditandai</p>
              <ul className="list-disc space-y-1.5 pl-4 text-[#6B7487]">
                {item.risk_reason && (
                  <li className="text-[#111827]">{item.risk_reason}</li>
                )}
                {isHighRisk ? (
                  <>
                    {!item.risk_reason && (
                      <li>
                        Potensi kargo berbahaya: kategori <strong>{item.kategori}</strong> atau kata kunci terlarang terdeteksi model ML.
                      </li>
                    )}
                    <li>
                      Dokumen pendukung atau izin angkut khusus perlu diverifikasi sebelum pengiriman.
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      Komoditas <strong>{item.nama_barang}</strong> berada pada kategori {item.kategori}.
                    </li>
                    <li>
                      Pastikan jumlah ({item.jumlah} {item.satuan}) dan estimasi nilai ({formatIDR(item.estimasi_nilai)}) sesuai pesan pelanggan.
                    </li>
                  </>
                )}
              </ul>
            </div>

            <div className="space-y-1 text-[13px]">
              <p className="font-semibold text-[#0E3E81]">
                Langkah berikutnya yang disarankan
              </p>
              <p className="text-[#6B7487]">
                {isHighRisk
                  ? 'Konfirmasi ulang isi paket dan persyaratan pengiriman ke pelanggan sebelum menyetujui.'
                  : 'Setujui barang jika seluruh data ekstraksi sudah sesuai.'}
              </p>
            </div>

            <div className="rounded-[8px] border border-[#111827]/[0.08] bg-[#F7F9FC] p-3.5 text-[12px]">
              <p className="font-semibold text-[#0E3E81]">
                AI tidak pernah menyetujui barang secara otomatis.
              </p>
              <p className="mt-0.5 text-[#6B7487]">
                Setiap barang harus divalidasi manual oleh administrator.
              </p>
            </div>
          </div>

          {/* Card 2: Tinjauan wajib risiko tinggi */}
          <div className="rounded-[12px] border border-[#111827]/[0.08] bg-white p-5 space-y-3">
            <div>
              <h3 className="text-[16px] font-semibold text-[#111827]">
                {isHighRisk ? 'Tinjauan wajib risiko tinggi' : 'Checklist validasi'}
              </h3>
              <p className="mt-0.5 text-[12px] text-[#6B7487]">
                Selesaikan sebelum mengonfirmasi persetujuan.
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              {HIGH_RISK_CHECKLIST.map((label, idx) => (
                <label
                  key={idx}
                  className="flex cursor-pointer items-start gap-2.5 rounded-[8px] p-2 hover:bg-[#F7F9FC]"
                >
                  <input
                    type="checkbox"
                    checked={checkedSteps[idx]}
                    disabled={!isPending}
                    onChange={() => toggleStep(idx)}
                    className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#0E3E81] focus:ring-[#0E3E81]"
                  />
                  <span className="text-[13px] leading-5 text-[#111827]">{label}</span>
                </label>
              ))}
            </div>

            <p className="border-t border-[#111827]/[0.08] pt-3 text-[12px] text-[#6B7487]">
              {isPending && !allChecked ? (
                <span className="font-medium text-[#9A6A00]">
                  Centang seluruh checklist di atas untuk mengaktifkan tombol Setujui Barang.
                </span>
              ) : (
                'Administrator tetap bertanggung jawab atas keputusan akhir.'
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Sticky Action Bar */}
      <div className="flex flex-col gap-3 rounded-[12px] border border-[#111827]/[0.08] bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[13px] font-semibold text-[#0E3E81]">
            Validasi manual administrator diperlukan
          </p>
          <p className="text-[12px] text-[#6B7487]">
            {isPending && !allChecked
              ? 'Selesaikan seluruh checklist validasi sebelum menyetujui barang.'
              : 'Saran AI tidak pernah mengubah status validasi barang.'}
          </p>
        </div>

        {isPending ? (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
            <button
              type="button"
              onClick={() => setEditDrawerOpen(true)}
              className="inline-flex h-10 w-full sm:w-auto items-center justify-center rounded-[8px] border border-[#111827]/[0.08] bg-white px-5 text-[13px] font-medium text-[#111827] hover:bg-[#F5F7FA]"
            >
              Ubah Barang
            </button>
            <button
              type="button"
              onClick={() => setRejectDialogOpen(true)}
              className="inline-flex h-10 w-full sm:w-auto items-center justify-center rounded-[8px] border border-[#B91C1C] bg-white px-5 text-[13px] font-medium text-[#B91C1C] hover:bg-[#FEF0F0]"
            >
              Tolak Barang
            </button>
            <button
              type="button"
              disabled={!allChecked}
              onClick={() => setApproveDialogOpen(true)}
              title={!allChecked ? 'Centang semua checklist validasi terlebih dahulu' : undefined}
              className="inline-flex h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-[8px] bg-[#0E3E81] px-6 text-[13px] font-medium text-white hover:bg-[#0A2E61] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              Setujui Barang
            </button>
          </div>
        ) : (
          <Link
            to="/barang/masuk"
            className="inline-flex h-10 items-center justify-center rounded-[8px] border border-[#111827]/[0.08] bg-white px-5 text-[13px] font-medium text-[#111827] hover:bg-[#F5F7FA]"
          >
            Kembali ke Daftar Barang
          </Link>
        )}
      </div>

      {/* Edit Drawer */}
      <ItemFormDrawer
        open={editDrawerOpen}
        item={item}
        isSubmitting={updateMutation.isPending}
        onClose={() => setEditDrawerOpen(false)}
        onSubmit={async (payload, approveAfterSave) => {
          const updated = await updateMutation.mutateAsync({ id: item.id, payload });
          if (approveAfterSave) {
            approveMutation.mutate({
              id: updated.data.id,
              confirmHighRisk: updated.data.risk_level === 'high',
            });
          }
        }}
      />

      {/* Confirm Approval Dialog (with Review Required vs Completed check for high risk) */}
      <ConfirmDialog
        open={approveDialogOpen}
        variant={isHighRisk ? 'warning' : 'primary'}
        title={
          isHighRisk
            ? allChecked
              ? 'Konfirmasi Persetujuan Risiko Tinggi'
              : 'Tinjauan Risiko Tinggi Belum Lengkap'
            : 'Setujui Barang Ini?'
        }
        description={
          <div className="space-y-2">
            <p>
              Barang <strong>{item.nama_barang}</strong> akan berstatus{' '}
              <strong>Disetujui</strong> dan siap diekspor ke manifes kargo.
            </p>
            {isHighRisk && !allChecked && (
              <div className="flex items-start gap-2 rounded-[8px] bg-[#FFF7DC] p-3 text-[12px] text-[#855E00]">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Catatan: Anda belum mencentang seluruh checklist tinjauan risiko tinggi. Pastikan kepatuhan kepabeanan sudah diperiksa sebelum menyetujui.
                </span>
              </div>
            )}
          </div>
        }
        confirmLabel="Ya, Setujui Barang"
        isLoading={approveMutation.isPending}
        onConfirm={() => {
          approveMutation.mutate({
            id: item.id,
            confirmHighRisk: isHighRisk,
          });
        }}
        onCancel={() => setApproveDialogOpen(false)}
      />

      {/* Confirm Rejection / Delete Dialog with Reason */}
      {rejectDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[12px] border border-[#111827]/[0.08] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[16px] font-semibold text-[#111827]">
                  Tolak &amp; Hapus Barang?
                </h3>
                <p className="mt-1 text-[13px] text-[#6B7487]">
                  Barang <strong>{item.nama_barang}</strong> akan ditandai sebagai{' '}
                  <strong>Dihapus</strong> dan tidak masuk ke ekspor manifes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectDialogOpen(false)}
                disabled={rejectMutation.isPending}
                className="rounded-md p-1 text-[#6B7487] hover:bg-[#F5F7FA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <label
                htmlFor="reject-reason"
                className="block text-[13px] font-medium text-[#111827]"
              >
                Alasan Penolakan (Opsional)
              </label>
              <textarea
                id="reject-reason"
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Contoh: Barang termasuk kategori terlarang tanpa izin SDS."
                className="mt-1.5 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white px-3 py-2 text-[13px] text-[#111827] placeholder:text-[#6B7487] focus:border-[#B91C1C] focus:outline-none"
              />
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setRejectDialogOpen(false)}
                disabled={rejectMutation.isPending}
                className="rounded-[8px] border border-[#111827]/[0.08] bg-white px-4 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#F5F7FA]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => rejectMutation.mutate(item.id)}
                disabled={rejectMutation.isPending}
                className="inline-flex items-center justify-center gap-2 rounded-[8px] bg-[#B91C1C] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#991B1B] disabled:opacity-60"
              >
                {rejectMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Tolak &amp; Hapus Barang
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

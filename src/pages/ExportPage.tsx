import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Loader2,
  X,
} from 'lucide-react';
import { ApiClientError, exportManifest, fetchAllItems, fetchItems } from '@/services/api';
import { COUNTRY_NAME_MAP } from '@/schemas/itemSchema';
import { formatExactWIB, formatIDR } from '@/utils/format';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';

interface ExportHistoryEntry {
  id: string;
  filename: string;
  formatLabel: string;
  count: number;
  exportedAt: string;
  author: string;
}

const HISTORY_STORAGE_KEY = 'go_saudagar_export_history';

function loadExportHistory(): ExportHistoryEntry[] {
  try {
    const raw = sessionStorage.getItem(HISTORY_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ExportHistoryEntry[]) : [];
  } catch {
    return [];
  }
}

export function ExportPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [format, setFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [template, setTemplate] = useState<'customs' | 'legacy'>('customs');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastExportedFile, setLastExportedFile] = useState<string | null>(null);
  const [history, setHistory] = useState<ExportHistoryEntry[]>(loadExportHistory);

  const { data: approvedData, isLoading } = useQuery({
    queryKey: ['items', 'export-summary'],
    queryFn: () => fetchAllItems({ status: 'approved' }),
    refetchInterval: 30000,
  });

  const { data: deletedData } = useQuery({
    queryKey: ['items', 'export-deleted-summary'],
    queryFn: () => fetchItems({ status: 'deleted', limit: 1, page: 1 }),
    refetchInterval: 30000,
  });

  const isDateRangeInvalid = Boolean(fromDate && toDate && fromDate > toDate);

  const { approvedItems, manualApprovedCount } = useMemo(() => {
    const raw = approvedData?.data ?? [];
    const dateMatched = raw.filter((item) => {
      if (!fromDate && !toDate) return true;
      if (!item.approved_at) return false;
      const d = item.approved_at.slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    });
    const withOrder = dateMatched.filter((item) => Boolean(item.order_id));
    const withoutOrderCount = dateMatched.length - withOrder.length;
    return { approvedItems: withOrder, manualApprovedCount: withoutOrderCount };
  }, [approvedData?.data, fromDate, toDate]);

  const approvedCount = approvedItems.length;
  const totalApprovedValue = useMemo(
    () => approvedItems.reduce((sum, item) => sum + item.estimasi_nilai, 0),
    [approvedItems]
  );
  const pendingCount = approvedData?.summary?.pending ?? 0;
  const deletedCount = deletedData?.meta?.total ?? 0;
  const excludedCount = pendingCount + deletedCount;

  const periodLabel =
    fromDate && toDate
      ? `${fromDate} – ${toDate}`
      : fromDate
      ? `Mulai ${fromDate}`
      : toDate
      ? `Sampai ${toDate}`
      : 'Semua periode';

  const formatLabel = format === 'xlsx' ? 'Excel (.xlsx)' : 'CSV (.csv)';

  const handleExport = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      const { blob, filename } = await exportManifest({
        format,
        template,
        from: fromDate || undefined,
        to: toDate || undefined,
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      const nowWIB =
        new Intl.DateTimeFormat('id-ID', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
          timeZone: 'Asia/Jakarta',
        }).format(new Date()) + ' WIB';

      const newEntry: ExportHistoryEntry = {
        id: `${Date.now()}`,
        filename,
        formatLabel,
        count: approvedCount,
        exportedAt: nowWIB,
        author: user?.username || 'Administrator',
      };

      const nextHistory = [newEntry, ...history].slice(0, 5);
      setHistory(nextHistory);
      sessionStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(nextHistory));

      setLastExportedFile(filename);
      setConfirmOpen(false);
      showToast({
        type: 'success',
        title: 'Berkas manifes siap diunduh',
        description: `File ${filename} berhasil dibuat (${approvedCount} data Disetujui).`,
      });
    } catch (err) {
      setConfirmOpen(false);
      const msg =
        err instanceof ApiClientError && err.code === 'NO_APPROVED_ITEMS'
          ? 'Tidak ada barang berstatus Disetujui pada rentang tanggal yang dipilih.'
          : err instanceof Error
          ? err.message
          : 'Gagal mengekspor data. Pilihan Anda tetap dipertahankan.';
      setExportError(msg);
      showToast({
        type: 'error',
        title: 'Ekspor gagal',
        description: msg,
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[30px] font-semibold leading-[38px] text-[#0F172A]">
            Laporan &amp; Ekspor
          </h1>
          <p className="mt-0.5 text-[14px] leading-[22px] text-[#64748B]">
            Siapkan barang disetujui untuk dokumen kepabeanan dan manifes kargo.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 self-start rounded-[6px] bg-[#EAF8EF] px-3 py-1.5 text-[12px] font-medium text-[#0F6B34] sm:self-auto">
          <Check className="h-3.5 w-3.5" />
          Disetujui
        </span>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left Card: Atur ekspor (2/3) */}
        <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 space-y-5 lg:col-span-2">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">Atur ekspor</h2>
            <p className="text-[12px] text-[#64748B]">
              Pilih periode persetujuan dan format berkas.
            </p>
          </div>

          {/* Navy Approved-only Banner */}
          <div className="rounded-[8px] bg-[#0E3E81] px-4 py-3.5 text-white">
            <p className="text-[12px] font-medium text-[#F4B400]">
              Hanya data disetujui &amp; terhubung order · Manifes kargo
            </p>
            <p className="mt-0.5 text-[13px] text-white/90">
              Ekspor hanya menyertakan barang berstatus Disetujui yang memiliki Order (HAWB/Consignee). Barang manual tanpa Order tidak ikut diekspor.
            </p>
          </div>

          {/* Template Selector */}
          <div>
            <label
              htmlFor="export-template"
              className="block text-[13px] font-medium text-[#0F172A]"
            >
              Template Manifes
            </label>
            <select
              id="export-template"
              value={template}
              onChange={(e) => setTemplate(e.target.value as 'customs' | 'legacy')}
              className="mt-1.5 h-[42px] w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3.5 text-[14px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none"
            >
              <option value="customs">Customs Manifest (Korea Customs · 29+ Kolom)</option>
              <option value="legacy">Tabel Ringkas (8 Kolom Sederhana)</option>
            </select>
          </div>

          {/* Date Range Inputs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="export-from"
                className="block text-[13px] font-medium text-[#0F172A]"
              >
                Tanggal disetujui · Dari
              </label>
              <input
                id="export-from"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="mt-1.5 h-[42px] w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3.5 text-[14px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="export-to"
                className="block text-[13px] font-medium text-[#0F172A]"
              >
                Tanggal disetujui · Sampai
              </label>
              <input
                id="export-to"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="mt-1.5 h-[42px] w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3.5 text-[14px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none"
              />
            </div>
          </div>

          {/* Format Selector Cards */}
          <div>
            <p className="mb-2 text-[13px] font-medium text-[#0F172A]">Format ekspor</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setFormat('xlsx')}
                className={`flex items-start justify-between gap-3 rounded-[10px] border p-4 text-left transition-colors ${
                  format === 'xlsx'
                    ? 'border-[#0E3E81] bg-[#EEF4FF]/40'
                    : 'border-[#E2E8F0] bg-white hover:bg-[#F7F9FC]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <FileSpreadsheet
                    className={`h-5 w-5 shrink-0 mt-0.5 ${
                      format === 'xlsx' ? 'text-[#0E3E81]' : 'text-[#64748B]'
                    }`}
                  />
                  <div>
                    <p
                      className={`text-[14px] font-semibold ${
                        format === 'xlsx' ? 'text-[#0E3E81]' : 'text-[#0F172A]'
                      }`}
                    >
                      Excel (.xlsx)
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#64748B]">
                      Buku kerja terformat untuk ditinjau
                    </p>
                  </div>
                </div>
                <span
                  className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    format === 'xlsx'
                      ? 'border-[#0E3E81] bg-[#0E3E81]'
                      : 'border-[#CBD5E1] bg-white'
                  }`}
                >
                  {format === 'xlsx' && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFormat('csv')}
                className={`flex items-start justify-between gap-3 rounded-[10px] border p-4 text-left transition-colors ${
                  format === 'csv'
                    ? 'border-[#0E3E81] bg-[#EEF4FF]/40'
                    : 'border-[#E2E8F0] bg-white hover:bg-[#F7F9FC]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <FileText
                    className={`h-5 w-5 shrink-0 mt-0.5 ${
                      format === 'csv' ? 'text-[#0E3E81]' : 'text-[#64748B]'
                    }`}
                  />
                  <div>
                    <p
                      className={`text-[14px] font-semibold ${
                        format === 'csv' ? 'text-[#0E3E81]' : 'text-[#0F172A]'
                      }`}
                    >
                      CSV (.csv)
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#64748B]">
                      Data teks biasa untuk diimpor
                    </p>
                  </div>
                </div>
                <span
                  className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    format === 'csv'
                      ? 'border-[#0E3E81] bg-[#0E3E81]'
                      : 'border-[#CBD5E1] bg-white'
                  }`}
                >
                  {format === 'csv' && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                </span>
              </button>
            </div>
          </div>

          <p className="text-[12px] text-[#64748B]">
            Mencakup detail barang, jumlah, estimasi nilai (Rp), status, dan tanggal persetujuan (nomor telepon pelanggan tidak disertakan).
          </p>

          {/* Feedback Banners (Error / Success / Disabled) */}
          {exportError && (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-[8px] border border-[#B91C1C]/30 bg-[#FEF0F0] p-3.5 text-[13px] text-[#B91C1C] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{exportError}</span>
              </div>
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="self-start rounded-[6px] bg-[#B91C1C] px-3 py-1 text-[12px] font-medium text-white hover:bg-[#991B1B] sm:self-auto"
              >
                Coba lagi
              </button>
            </div>
          )}

          {lastExportedFile && !exportError && (
            <div className="flex items-center gap-2.5 rounded-[8px] border border-[#12813D]/30 bg-[#EAF8EF] p-3.5 text-[13px] text-[#0F6B34]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Berkas berhasil diunduh: <strong>{lastExportedFile}</strong>
              </span>
            </div>
          )}

          {isDateRangeInvalid && (
            <div className="rounded-[8px] border border-[#B91C1C]/30 bg-[#FEF0F0] px-3.5 py-2.5 text-[12px] text-[#B91C1C]">
              Tanggal mulai tidak boleh lebih besar dari tanggal selesai.
            </div>
          )}

          {!isLoading && approvedCount === 0 && (
            <div className="rounded-[8px] border border-[#855E00]/20 bg-[#FFF7DC] px-3.5 py-2.5 text-[12px] text-[#855E00]">
              Ekspor dinonaktifkan: belum ada barang berstatus Disetujui yang terhubung ke Order.
              {manualApprovedCount > 0 && (
                <span>
                  {' '}({manualApprovedCount} barang Disetujui tanpa Order dikecualikan oleh aturan ekspor backend.)
                </span>
              )}
            </div>
          )}

          {/* Action Bar */}
          <div className="flex flex-col gap-3 border-t border-[#E2E8F0] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[12px] text-[#64748B]">
              Periksa detail ekspor sebelum mengonfirmasi.
            </span>

            <button
              type="button"
              disabled={isLoading || isExporting || approvedCount === 0 || isDateRangeInvalid}
              onClick={() => setConfirmOpen(true)}
              className="inline-flex h-[42px] items-center justify-center gap-2 rounded-[8px] bg-[#0E3E81] px-5 text-[13px] font-medium text-white hover:bg-[#0A2E61] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isExporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
              {isExporting ? 'Menyiapkan Berkas…' : 'Pratinjau & Ekspor'}
            </button>
          </div>
        </div>

        {/* Right Card: Ringkasan ekspor (1/3) */}
        <div className="relative rounded-[12px] border border-[#E2E8F0] bg-white p-6 space-y-5 h-fit">
          <span className="absolute left-6 top-0 h-[3px] w-7 rounded-b bg-[#F4B400]" />

          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Ringkasan ekspor
            </h2>
            <p className="mt-2 text-[30px] font-semibold leading-9 text-[#0F172A]">
              {isLoading ? '—' : approvedCount.toLocaleString('id-ID')}
            </p>
            <p className="mt-0.5 text-[12px] text-[#64748B]">
              Total data disetujui siap ekspor
            </p>
          </div>

          <div className="space-y-3 border-t border-[#E2E8F0] pt-4 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Status validasi</span>
              <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#EAF8EF] px-2.5 py-0.5 text-[12px] font-medium text-[#0F6B34]">
                <Check className="h-3 w-3" />
                Disetujui
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Periode persetujuan</span>
              <span className="font-semibold text-[#0F172A]">{periodLabel}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Template</span>
              <span className="font-semibold text-[#0F172A]">
                {template === 'customs' ? 'Korea Customs' : 'Tabel Ringkas'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#64748B]">Format berkas</span>
              <span className="font-semibold text-[#0F172A]">{formatLabel}</span>
            </div>
          </div>

          <div className="border-t border-[#E2E8F0] pt-4 text-[12px] text-[#64748B]">
            <p className="font-medium text-[#0F172A]">
              {excludedCount.toLocaleString('id-ID')} data dikecualikan:
            </p>
            <p className="mt-0.5">
              {pendingCount} Menunggu Validasi · {deletedCount} Dihapus
            </p>
          </div>

          <div className="rounded-[8px] bg-[#F7F9FC] p-4 text-[12px] leading-5">
            <p className="font-semibold text-[#0E3E81]">
              Untuk operasi kepabeanan dan kargo
            </p>
            <p className="mt-1 text-[#64748B]">
              Berkas ekspor ditujukan untuk dokumen kepabeanan dan manifes kargo. Periksa detail deklarasi sebelum dikirim.
            </p>
          </div>

          <p className="text-[12px] text-[#64748B]">
            Rekomendasi AI tidak membuat data layak diekspor. Persetujuan administrator diperlukan.
          </p>
        </div>
      </div>

      {/* Bottom Card: Ekspor terbaru */}
      <div className="overflow-hidden rounded-[12px] border border-[#E2E8F0] bg-white">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">Ekspor terbaru</h2>
          <span className="text-[12px] text-[#64748B]">Berkas buatan administrator</span>
        </div>

        {history.length === 0 ? (
          <div className="px-5 py-8 text-center text-[13px] text-[#64748B]">
            Belum ada riwayat ekspor pada sesi ini. Klik <strong>Ekspor Barang Disetujui</strong> untuk mengunduh manifes pertama.
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F7F9FC] text-[12px] font-medium text-[#64748B]">
                    <th className="px-5 py-3">Nama berkas</th>
                    <th className="px-4 py-3">Format</th>
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Diekspor pada</th>
                    <th className="px-4 py-3">Dibuat oleh</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-[13px]">
                  {history.map((entry) => (
                    <tr key={entry.id}>
                      <td className="px-5 py-3 font-medium text-[#0E3E81]">
                        {entry.filename}
                      </td>
                      <td className="px-4 py-3 text-[#0F172A]">{entry.formatLabel}</td>
                      <td className="px-4 py-3 text-[#0F172A]">
                        {entry.count.toLocaleString('id-ID')}
                      </td>
                      <td className="px-4 py-3 text-[#64748B]">{entry.exportedAt}</td>
                      <td className="px-4 py-3 text-[#0F172A]">{entry.author}</td>
                      <td className="px-5 py-3">
                        <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#EAF8EF] px-2.5 py-0.5 text-[12px] font-medium text-[#0F6B34]">
                          <Check className="h-3 w-3" />
                          Siap
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards (< 768px) */}
            <div className="divide-y divide-[#E2E8F0] md:hidden">
              {history.map((entry) => (
                <div key={entry.id} className="p-4 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="break-all text-[13px] font-semibold text-[#0E3E81]">
                      {entry.filename}
                    </p>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-[6px] bg-[#EAF8EF] px-2 py-0.5 text-[11px] font-medium text-[#0F6B34]">
                      <Check className="h-3 w-3" />
                      Siap
                    </span>
                  </div>
                  <p className="text-[12px] text-[#64748B]">
                    {entry.formatLabel} · {entry.count.toLocaleString('id-ID')} data · {entry.exportedAt}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="border-t border-[#E2E8F0] px-5 py-3 text-[12px] text-[#64748B]">
          Setiap berkas di riwayat ini hanya berisi data Disetujui.
        </div>
      </div>

      {/* Export Preview Modal before Confirmation */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="export-preview-title"
        >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-[12px] border border-[#E2E8F0] bg-white shadow-2xl">
            {/* Modal Header with Gold Accent */}
            <div className="relative border-b border-[#E2E8F0] px-6 py-5">
              <span className="absolute left-6 top-0 h-[4px] w-12 rounded-b bg-[#F4B400]" />
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3
                    id="export-preview-title"
                    className="text-[20px] font-semibold text-[#0F172A]"
                  >
                    Pratinjau Manifes Ekspor
                  </h3>
                  <p className="mt-0.5 text-[13px] text-[#64748B]">
                    Periksa kolom dan data barang berstatus Disetujui sebelum mengunduh berkas.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#EAF8EF] px-2.5 py-1 text-[12px] font-medium text-[#0F6B34]">
                    <Check className="h-3.5 w-3.5" />
                    {formatLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(false)}
                    disabled={isExporting}
                    aria-label="Tutup pratinjau"
                    className="rounded-md p-1.5 text-[#64748B] hover:bg-[#F5F7FA] hover:text-[#0F172A]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* 3 Summary Cards */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-[10px] border border-[#111827]/[0.08] bg-[#F5F7FA] px-4 py-3">
                  <p className="text-[12px] font-medium text-[#6B7487]">
                    Total data disetujui
                  </p>
                  <p className="mt-1 text-[18px] font-medium tabular-nums text-[#111827]">
                    {approvedCount.toLocaleString('id-ID')} item
                  </p>
                </div>
                <div className="rounded-[10px] border border-[#111827]/[0.08] bg-[#F5F7FA] px-4 py-3">
                  <p className="text-[12px] font-medium text-[#6B7487]">
                    Periode persetujuan
                  </p>
                  <p className="mt-1 text-[15px] font-medium text-[#111827]">
                    {periodLabel}
                  </p>
                </div>
                <div className="rounded-[10px] border border-[#111827]/[0.08] bg-[#F5F7FA] px-4 py-3">
                  <p className="text-[12px] font-medium text-[#6B7487]">
                    Total estimasi nilai
                  </p>
                  <p className="mt-1 text-[18px] font-medium tabular-nums text-[#0E3E81]">
                    {formatIDR(totalApprovedValue)}
                  </p>
                </div>
              </div>
            </div>

            {/* Preview Table */}
            <div className="flex-1 overflow-auto px-6 py-4">
              {approvedItems.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-[#6B7487]">
                  Tidak ada barang berstatus Disetujui pada periode yang dipilih.
                </div>
              ) : (
                <>
                  <div className="hidden md:block overflow-x-auto rounded-[10px] border border-[#111827]/[0.08]">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-[#111827]/[0.08] bg-[#F5F7FA] text-[12px] font-medium text-[#6B7487]">
                          <th className="px-3.5 py-2.5">No</th>
                          <th className="px-3.5 py-2.5">Nama barang</th>
                          <th className="px-3.5 py-2.5">Kategori</th>
                          <th className="px-3.5 py-2.5">Tujuan</th>
                          <th className="px-3.5 py-2.5">Jumlah</th>
                          <th className="px-3.5 py-2.5">Satuan</th>
                          <th className="px-3.5 py-2.5 text-right">Estimasi nilai (Rp)</th>
                          <th className="px-3.5 py-2.5">Status</th>
                          <th className="px-3.5 py-2.5">Tanggal disetujui</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0] text-[13px]">
                        {approvedItems.map((item, idx) => (
                          <tr key={item.id} className="hover:bg-[#F7F9FC]/60">
                            <td className="px-3.5 py-2.5 text-[#64748B]">{idx + 1}</td>
                            <td className="px-3.5 py-2.5 font-medium text-[#0F172A]">
                              {item.nama_barang}
                            </td>
                            <td className="px-3.5 py-2.5 text-[#0F172A]">{item.kategori}</td>
                            <td className="px-3.5 py-2.5 text-[#0E3E81] font-medium">
                              {item.negara_tujuan
                                ? `${COUNTRY_NAME_MAP[item.negara_tujuan] || item.negara_tujuan} (${item.negara_tujuan})`
                                : '-'}
                            </td>
                            <td className="px-3.5 py-2.5 text-[#0F172A]">{item.jumlah}</td>
                            <td className="px-3.5 py-2.5 text-[#0F172A]">{item.satuan}</td>
                            <td className="px-3.5 py-2.5 text-right font-medium text-[#0F172A] whitespace-nowrap">
                              {formatIDR(item.estimasi_nilai)}
                            </td>
                            <td className="px-3.5 py-2.5">
                              <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#EAF8EF] px-2 py-0.5 text-[11px] font-medium text-[#0F6B34]">
                                Disetujui
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 text-[12px] text-[#64748B] whitespace-nowrap">
                              {formatExactWIB(item.approved_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Preview Cards */}
                  <div className="space-y-2.5 md:hidden">
                    {approvedItems.map((item, idx) => (
                      <div
                        key={item.id}
                        className="rounded-[10px] border border-[#E2E8F0] p-3.5 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[13px] font-semibold text-[#0F172A]">
                            {idx + 1}. {item.nama_barang}
                          </span>
                          <span className="rounded-[6px] bg-[#EAF8EF] px-2 py-0.5 text-[11px] font-medium text-[#0F6B34]">
                            Disetujui
                          </span>
                        </div>
                        <p className="text-[12px] text-[#64748B]">
                          {item.kategori} · {item.jumlah} {item.satuan} ·{' '}
                          <strong className="text-[#0F172A]">
                            {formatIDR(item.estimasi_nilai)}
                          </strong>
                        </p>
                        <p className="text-[11px] text-[#64748B]">
                          Disetujui: {formatExactWIB(item.approved_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex flex-col gap-3 border-t border-[#E2E8F0] bg-[#F7F9FC] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-[12px] text-[#64748B]">
                Nomor telepon pelanggan tidak dimasukkan ke dalam berkas ekspor demi privasi.
              </span>
              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  disabled={isExporting}
                  className="rounded-[8px] border border-[#E2E8F0] bg-white px-4 py-2 text-[13px] font-medium text-[#0F172A] hover:bg-[#F5F7FA] disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleExport}
                  disabled={isExporting || approvedItems.length === 0}
                  className="inline-flex items-center gap-2 rounded-[8px] bg-[#0E3E81] px-5 py-2 text-[13px] font-medium text-white hover:bg-[#0A2E61] disabled:opacity-50"
                >
                  {isExporting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  {isExporting
                    ? 'Mengunduh…'
                    : `Konfirmasi & Unduh ${format.toUpperCase()}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

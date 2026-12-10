import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
} from 'lucide-react';
import { ApiClientError, exportManifest, fetchItems } from '@/services/api';
import { formatExactWIB, formatIDR } from '@/utils/format';
import { useToast } from '@/contexts/ToastContext';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { StatusBadge } from '@/components/Badges';

export function ExportPage() {
  const { showToast } = useToast();
  const [format, setFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastExportedFile, setLastExportedFile] = useState<string | null>(null);

  const { data: approvedData, isLoading } = useQuery({
    queryKey: ['items', 'export-preview'],
    queryFn: () => fetchItems({ status: 'approved', limit: 10, page: 1 }),
    refetchInterval: 30000,
  });

  const approvedCount = approvedData?.summary?.approved ?? 0;
  const previewItems = approvedData?.data ?? [];

  const handleExport = async () => {
    setIsExporting(true);
    setExportError(null);
    try {
      const { blob, filename } = await exportManifest({
        format,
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

      setLastExportedFile(filename);
      setConfirmOpen(false);
      showToast({
        type: 'success',
        title: 'Manifes berhasil diunduh',
        description: `File ${filename} siap digunakan untuk deklarasi kepabeanan.`,
      });
    } catch (err) {
      setConfirmOpen(false);
      const msg =
        err instanceof ApiClientError && err.code === 'NO_APPROVED_ITEMS'
          ? 'Tidak ada barang berstatus Disetujui pada rentang tanggal yang dipilih.'
          : err instanceof Error
          ? err.message
          : 'Gagal mengekspor data. Silakan coba lagi.';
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
    <div className="space-y-6">
      {/* Page Heading */}
      <div>
        <h1 className="text-[24px] sm:text-[30px] font-semibold leading-tight text-[#0F172A]">
          Laporan & Ekspor Manifes
        </h1>
        <p className="mt-1 text-[14px] text-[#64748B]">
          Unduh daftar barang berstatus <strong>Disetujui</strong> dalam format Excel (.xlsx) atau CSV (.csv). Nomor telepon pelanggan tidak disertakan demi privasi.
        </p>
      </div>

      {/* Export Config Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 space-y-5 lg:col-span-2">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Pengaturan Ekspor
            </h2>
            <p className="text-[12px] text-[#64748B]">
              Pilih format file dan rentang tanggal persetujuan (opsional).
            </p>
          </div>

          {/* Format Selector */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setFormat('xlsx')}
              className={`flex items-start gap-3 rounded-[10px] border p-4 text-left transition-colors ${
                format === 'xlsx'
                  ? 'border-[#0E3E81] bg-[#EEF4FF]'
                  : 'border-[#E2E8F0] bg-white hover:bg-[#F7F9FC]'
              }`}
            >
              <FileSpreadsheet
                className={`h-5 w-5 shrink-0 mt-0.5 ${
                  format === 'xlsx' ? 'text-[#0E3E81]' : 'text-[#64748B]'
                }`}
              />
              <div>
                <p className="text-[14px] font-semibold text-[#0F172A]">
                  Excel (.xlsx)
                </p>
                <p className="mt-0.5 text-[12px] text-[#64748B]">
                  Rapi untuk manifes kargo & lampiran deklarasi kepabeanan
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFormat('csv')}
              className={`flex items-start gap-3 rounded-[10px] border p-4 text-left transition-colors ${
                format === 'csv'
                  ? 'border-[#0E3E81] bg-[#EEF4FF]'
                  : 'border-[#E2E8F0] bg-white hover:bg-[#F7F9FC]'
              }`}
            >
              <FileText
                className={`h-5 w-5 shrink-0 mt-0.5 ${
                  format === 'csv' ? 'text-[#0E3E81]' : 'text-[#64748B]'
                }`}
              />
              <div>
                <p className="text-[14px] font-semibold text-[#0F172A]">
                  CSV (UTF-8)
                </p>
                <p className="mt-0.5 text-[12px] text-[#64748B]">
                  Ringan & kompatibel dengan berbagai aplikasi spreadsheet
                </p>
              </div>
            </button>
          </div>

          {/* Optional Date Range */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="export-from"
                className="block text-[13px] font-medium text-[#0F172A]"
              >
                Dari Tanggal Disetujui (Opsional)
              </label>
              <input
                id="export-from"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="mt-1.5 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3.5 py-2 text-[14px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="export-to"
                className="block text-[13px] font-medium text-[#0F172A]"
              >
                Sampai Tanggal Disetujui (Opsional)
              </label>
              <input
                id="export-to"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="mt-1.5 w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3.5 py-2 text-[14px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none"
              />
            </div>
          </div>

          {exportError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[8px] border border-[#B91C1C]/30 bg-[#FEF0F0] p-3.5 text-[13px] text-[#B91C1C]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{exportError}</span>
            </div>
          )}

          {lastExportedFile && !exportError && (
            <div className="flex items-center gap-2.5 rounded-[8px] border border-[#12813D]/30 bg-[#EAF8EF] p-3.5 text-[13px] text-[#0F6B34]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                File terakhir diunduh: <strong>{lastExportedFile}</strong>
              </span>
            </div>
          )}

          <div className="flex items-center justify-end pt-2">
            <button
              type="button"
              disabled={isLoading || isExporting || approvedCount === 0}
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center gap-2 rounded-[8px] bg-[#0E3E81] px-5 py-2.5 text-[14px] font-medium text-white hover:bg-[#0A2E61] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isExporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {isExporting
                ? 'Menyiapkan File…'
                : `Unduh Manifes (${format.toUpperCase()})`}
            </button>
          </div>
        </div>

        {/* Summary Card */}
        <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 space-y-4 h-fit">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">
            Kesiapan Manifes
          </h2>
          <div className="rounded-[10px] bg-[#F7F9FC] p-4">
            <p className="text-[12px] font-medium text-[#64748B]">
              Total Barang Disetujui
            </p>
            <p className="mt-1 text-[28px] font-semibold text-[#0F172A]">
              {isLoading ? '—' : approvedCount}
            </p>
          </div>

          {!isLoading && approvedCount === 0 && (
            <div className="rounded-[8px] border border-[#855E00]/20 bg-[#FFF7DC] p-3 text-[12px] text-[#855E00]">
              Belum ada barang disetujui. Setujui minimal satu barang di halaman Data Barang sebelum mengekspor.
            </div>
          )}

          <p className="text-[12px] leading-5 text-[#64748B]">
            Kolom ekspor meliputi: No, Nama Barang, Kategori, Jumlah, Satuan, Estimasi Nilai (Rp), Status, dan Tanggal Disetujui.
          </p>
        </div>
      </div>

      {/* Preview Table of Approved Items */}
      <div className="rounded-[12px] border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="border-b border-[#E2E8F0] px-5 py-4">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">
            Pratinjau Barang Disetujui (10 Terbaru)
          </h2>
        </div>
        {isLoading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-[8px] bg-[#F5F7FA]" />
            ))}
          </div>
        ) : previewItems.length === 0 ? (
          <div className="p-8 text-center text-[14px] text-[#64748B]">
            Belum ada barang berstatus Disetujui.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F7F9FC] text-[12px] font-semibold uppercase tracking-wide text-[#64748B]">
                  <th className="px-4 py-3">Nama Barang</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Jumlah</th>
                  <th className="px-4 py-3 text-right">Estimasi Nilai</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Tanggal Disetujui</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-[14px]">
                {previewItems.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">
                      {item.nama_barang}
                    </td>
                    <td className="px-4 py-3 text-[#0F172A]">{item.kategori}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-[#0F172A]">
                      {item.jumlah} {item.satuan}
                    </td>
                    <td className="px-4 py-3 text-right font-medium whitespace-nowrap text-[#0F172A]">
                      {formatIDR(item.estimasi_nilai)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3 text-[13px] text-[#64748B] whitespace-nowrap">
                      {formatExactWIB(item.approved_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirm Export Dialog */}
      <ConfirmDialog
        open={confirmOpen}
        variant="primary"
        title="Konfirmasi Ekspor Manifes"
        description={
          <p>
            Ekspor seluruh barang berstatus <strong>Disetujui</strong> ({approvedCount} item) ke format{' '}
            <strong>{format.toUpperCase()}</strong>?
          </p>
        }
        confirmLabel={`Unduh ${format.toUpperCase()}`}
        isLoading={isExporting}
        onConfirm={handleExport}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

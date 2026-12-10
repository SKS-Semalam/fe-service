import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileSpreadsheet,
  PackageCheck,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type { Item, RiskLevel } from '@/types/api';
import { ApiClientError, deleteItem, fetchItems } from '@/services/api';
import { formatExactWIB, formatIDR, maskPhoneNumber } from '@/utils/format';
import { useToast } from '@/contexts/ToastContext';
import { RiskBadge, SourceTag, StatusBadge } from '@/components/Badges';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ItemFormDrawer } from '@/components/ItemFormDrawer';

export function ApprovedItemsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const riskFilter = (searchParams.get('risk') as RiskLevel | '') || '';
  const qParam = searchParams.get('q') || '';
  const pageParam = Math.max(1, Number(searchParams.get('page')) || 1);
  const limitParam = [10, 20, 50].includes(Number(searchParams.get('limit')))
    ? Number(searchParams.get('limit'))
    : 10;

  const [searchInput, setSearchInput] = useState(qParam);
  const [detailItem, setDetailItem] = useState<Item | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Item | null>(null);
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState('baru saja');

  useEffect(() => {
    setSearchInput(qParam);
  }, [qParam]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() !== qParam) {
        updateParams({ q: searchInput.trim() || undefined, page: '1' });
      }
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const updateParams = (updates: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    setSearchParams(next, { replace: true });
  };

  const queryParams = useMemo(
    () => ({
      status: 'approved' as const,
      risk: riskFilter || undefined,
      q: qParam || undefined,
      sort: 'newest' as const,
      page: pageParam,
      limit: limitParam,
    }),
    [riskFilter, qParam, pageParam, limitParam]
  );

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error,
    dataUpdatedAt,
    refetch,
  } = useQuery({
    queryKey: ['items', 'approved-page', queryParams],
    queryFn: () => fetchItems(queryParams),
    refetchInterval: 15000,
  });

  useEffect(() => {
    if (!dataUpdatedAt) return;
    const updateTick = () => {
      const secs = Math.floor((Date.now() - dataUpdatedAt) / 1000);
      setLastUpdatedLabel(secs < 5 ? 'baru saja' : `${secs} detik lalu`);
    };
    updateTick();
    const interval = setInterval(updateTick, 5000);
    return () => clearInterval(interval);
  }, [dataUpdatedAt]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteItem(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
      setDeleteTarget(null);
      showToast({
        type: 'success',
        title: 'Barang dihapus dari daftar disetujui',
        description: 'Item dipindahkan ke status Dihapus dan tidak akan ikut diekspor.',
      });
    },
    onError: (err) => {
      showToast({
        type: 'error',
        title: 'Gagal menghapus barang',
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    },
  });

  const items = data?.data ?? [];
  const meta = data?.meta ?? { page: 1, limit: limitParam, total: 0, total_pages: 1 };
  const summary = data?.summary ?? { pending: 0, approved: 0, high_risk: 0 };

  const pageTotalValue = useMemo(
    () => items.reduce((acc, item) => acc + item.estimasi_nilai, 0),
    [items]
  );

  const startRow = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1;
  const endRow = Math.min(meta.page * meta.limit, meta.total);

  return (
    <div className="space-y-5">
      {/* Back link + Header */}
      <div className="space-y-3">
        <Link
          to="/barang"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0E3E81] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Data Barang
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-[24px] sm:text-[30px] font-semibold leading-tight text-[#0F172A]">
              Barang Disetujui
            </h1>
            <p className="mt-1 text-[14px] text-[#64748B]">
              Tinjau barang yang telah disetujui administrator dan siap diekspor ke manifes kargo.
            </p>
          </div>

          <Link
            to="/ekspor"
            className="inline-flex h-[42px] items-center justify-center gap-2 rounded-[8px] bg-[#0E3E81] px-4 text-[13px] font-medium text-white hover:bg-[#0A2E61] self-start sm:self-auto"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Ekspor Manifes
          </Link>
        </div>
      </div>

      {/* Approved Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-[10px] border border-[#E2E8F0] bg-white p-4 flex items-center justify-between">
          <div>
            <p className="text-[12px] font-medium text-[#64748B]">Total Barang Disetujui</p>
            <p className="mt-1 text-[24px] font-semibold text-[#0F172A]">
              {isLoading ? '—' : summary.approved.toLocaleString('id-ID')}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#EAF8EF] text-[#0F6B34]">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-[10px] border border-[#E2E8F0] bg-white p-4 flex items-center justify-between">
          <div>
            <p className="text-[12px] font-medium text-[#64748B]">
              Total Nilai Halaman Ini
            </p>
            <p className="mt-1 text-[24px] font-semibold text-[#0F172A]">
              {isLoading ? '—' : formatIDR(pageTotalValue)}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#EEF4FF] text-[#0E3E81]">
            <PackageCheck className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-[10px] border border-[#E2E8F0] bg-white p-4 flex flex-col justify-center">
          <p className="text-[12px] font-medium text-[#64748B]">Status Ekspor</p>
          <p className="mt-1 text-[13px] font-medium text-[#0F6B34]">
            {summary.approved > 0
              ? 'Siap diunduh ke format .xlsx atau .csv'
              : 'Belum ada barang disetujui untuk diekspor'}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label
            htmlFor="approved-search"
            className="mb-1.5 block text-[12px] font-medium text-[#64748B]"
          >
            Cari barang disetujui
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              id="approved-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama barang atau kategori..."
              className="h-[40px] w-full rounded-[8px] border border-[#E2E8F0] bg-white pl-9 pr-3 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0E3E81] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="approved-risk"
            className="mb-1.5 block text-[12px] font-medium text-[#64748B]"
          >
            Tingkat risiko AI
          </label>
          <select
            id="approved-risk"
            value={riskFilter}
            onChange={(e) =>
              updateParams({ risk: e.target.value || undefined, page: '1' })
            }
            className="h-[40px] w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3 text-[13px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none"
          >
            <option value="">Semua tingkat risiko</option>
            <option value="low">Rendah</option>
            <option value="medium">Sedang</option>
            <option value="high">Tinggi</option>
          </select>
        </div>
      </div>

      {/* Error Banner */}
      {isError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-[12px] border border-[#B91C1C]/30 bg-[#FEF0F0] p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5 text-[#B91C1C]">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <p className="text-[14px] font-semibold">Gagal memuat barang disetujui.</p>
              <p className="text-[12px] opacity-85">
                {error instanceof Error ? error.message : 'Terjadi gangguan koneksi.'}
                {error instanceof ApiClientError && ` (${error.code})`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            className="self-start rounded-[8px] bg-[#B91C1C] px-3.5 py-2 text-[13px] font-medium text-white hover:bg-[#991B1B] sm:self-auto"
          >
            Coba lagi
          </button>
        </div>
      )}

      {/* Table Card */}
      <div className="overflow-hidden rounded-[12px] border border-[#E2E8F0] bg-white">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Daftar barang siap ekspor
            </h2>
            <p className="text-[12px] text-[#64748B]">
              {meta.total} item disetujui · Data bersifat read-only setelah disetujui
            </p>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#E2E8F0] bg-white px-3 py-1.5 text-[12px] font-medium text-[#0F172A] hover:bg-[#F5F7FA]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Perbarui
          </button>
        </div>

        {isLoading && (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-[8px] bg-[#F5F7FA]" />
            ))}
          </div>
        )}

        {!isLoading && !isError && items.length === 0 && (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF4FF] text-[#0E3E81]">
              <PackageCheck className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-[16px] font-semibold text-[#0F172A]">
              Belum ada barang disetujui
            </h3>
            <p className="mt-1 max-w-md text-[14px] text-[#64748B]">
              Setujui barang di halaman Validasi atau Barang Masuk terlebih dahulu agar muncul di sini.
            </p>
            <Link
              to="/barang/validasi"
              className="mt-5 rounded-[8px] bg-[#0E3E81] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#0A2E61]"
            >
              Buka Validasi Barang
            </Link>
          </div>
        )}

        {!isLoading && !isError && items.length > 0 && (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F7F9FC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    <th className="px-5 py-3">NAMA BARANG</th>
                    <th className="px-4 py-3">SUMBER / PENGIRIM</th>
                    <th className="px-4 py-3">JUMLAH</th>
                    <th className="px-4 py-3 text-right">ESTIMASI NILAI</th>
                    <th className="px-4 py-3">RISIKO</th>
                    <th className="px-4 py-3">TANGGAL DISETUJUI</th>
                    <th className="px-4 py-3">STATUS</th>
                    <th className="px-5 py-3 text-right">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-[13px]">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F7F9FC]/70">
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          className="text-left font-semibold text-[#0F172A] hover:text-[#0E3E81] hover:underline"
                        >
                          {item.nama_barang}
                        </button>
                        <p className="text-[12px] text-[#64748B]">
                          {item.kategori}
                          {item.negara_tujuan ? ` · ${item.negara_tujuan}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <SourceTag source={item.source} />
                        <p className="mt-0.5 text-[12px] text-[#64748B]">
                          {maskPhoneNumber(item.customer_phone)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap font-medium text-[#0F172A]">
                        {item.jumlah} {item.satuan}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold whitespace-nowrap text-[#0F172A]">
                        {formatIDR(item.estimasi_nilai)}
                      </td>
                      <td className="px-4 py-3.5">
                        <RiskBadge riskLevel={item.risk_level} riskScore={item.risk_score} />
                      </td>
                      <td className="px-4 py-3.5 text-[12px] text-[#64748B] whitespace-nowrap">
                        {formatExactWIB(item.approved_at)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailItem(item)}
                            title="Lihat detail"
                            aria-label="Lihat detail"
                            className="rounded-[6px] border border-[#E2E8F0] p-1.5 text-[#0E3E81] hover:bg-[#EEF4FF]"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Hapus dari daftar"
                            aria-label="Hapus dari daftar"
                            className="rounded-[6px] border border-[#E2E8F0] p-1.5 text-[#B91C1C] hover:border-[#B91C1C]/30 hover:bg-[#FEF0F0]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-[#E2E8F0] md:hidden">
              {items.map((item) => (
                <div key={item.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="text-left text-[15px] font-semibold text-[#0F172A]"
                      >
                        {item.nama_barang}
                      </button>
                      <p className="text-[12px] text-[#64748B]">
                        {item.kategori} · {item.jumlah} {item.satuan}
                      </p>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-semibold text-[#0F172A]">
                      {formatIDR(item.estimasi_nilai)}
                    </span>
                    <span className="text-[12px] text-[#64748B]">
                      {formatExactWIB(item.approved_at)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setDetailItem(item)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-[8px] border border-[#E2E8F0] px-3 py-2 text-[13px] font-medium text-[#0F172A]"
                    >
                      <Eye className="h-4 w-4" />
                      Detail
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label="Hapus"
                      className="inline-flex items-center justify-center rounded-[8px] border border-[#E2E8F0] p-2 text-[#B91C1C]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Footer Pagination */}
            <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E2E8F0] px-5 py-3 text-[12px] text-[#64748B] sm:flex-row">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  Menampilkan <strong className="text-[#0F172A]">{startRow}–{endRow}</strong> dari{' '}
                  <strong className="text-[#0F172A]">{meta.total}</strong> barang · Sinkron {lastUpdatedLabel}
                </span>
                <select
                  aria-label="Baris per halaman"
                  value={limitParam}
                  onChange={(e) =>
                    updateParams({ limit: e.target.value, page: '1' })
                  }
                  className="rounded-[6px] border border-[#E2E8F0] bg-white px-2 py-1 text-[12px] font-medium text-[#0F172A]"
                >
                  <option value="10">10 / hal</option>
                  <option value="20">20 / hal</option>
                  <option value="50">50 / hal</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={meta.page <= 1}
                  onClick={() => updateParams({ page: String(meta.page - 1) })}
                  className="inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1.5 font-medium text-[#64748B] hover:bg-[#F5F7FA] disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Sebelumnya
                </button>
                <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-[6px] bg-[#0E3E81] px-2 text-[12px] font-semibold text-white">
                  {meta.page}
                </span>
                <button
                  type="button"
                  disabled={meta.page >= meta.total_pages}
                  onClick={() => updateParams({ page: String(meta.page + 1) })}
                  className="inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1.5 font-medium text-[#64748B] hover:bg-[#F5F7FA] disabled:opacity-40"
                >
                  Berikutnya
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Read-only Detail Drawer */}
      <ItemFormDrawer
        open={Boolean(detailItem)}
        item={detailItem}
        isSubmitting={false}
        onClose={() => setDetailItem(null)}
        onSubmit={async () => {}}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        variant="danger"
        title="Hapus dari Barang Disetujui?"
        description={
          deleteTarget ? (
            <p>
              Barang <strong>{deleteTarget.nama_barang}</strong> akan ditandai sebagai{' '}
              <strong>Dihapus</strong> dan dikeluarkan dari daftar ekspor manifes.
            </p>
          ) : null
        }
        confirmLabel="Hapus Barang"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteMutation.mutate(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  PackageOpen,
  PenLine,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type { Item, ItemPayload, ItemStatus, RiskLevel, SortOption } from '@/types/api';
import {
  ApiClientError,
  approveItem,
  createItem,
  deleteItem,
  fetchItems,
  updateItem,
} from '@/services/api';
import { formatExactWIB, formatIDR, formatRelativeTime } from '@/utils/format';
import { useToast } from '@/contexts/ToastContext';
import { RiskBadge, SourceTag, StatusBadge } from '@/components/Badges';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ItemFormDrawer } from '@/components/ItemFormDrawer';

export type ItemsPageMode = 'incoming' | 'validation' | 'approved';

const MODE_META: Record<
  ItemsPageMode,
  { title: string; subtitle: string; defaultStatus?: ItemStatus; defaultSort?: SortOption }
> = {
  incoming: {
    title: 'Barang Masuk',
    subtitle: 'Periksa barang yang masuk dari WhatsApp maupun input manual.',
  },
  validation: {
    title: 'Validasi Barang',
    subtitle: 'Tinjau barang berisiko dan lakukan persetujuan sebelum ekspor.',
    defaultStatus: 'pending',
    defaultSort: 'attention',
  },
  approved: {
    title: 'Barang Disetujui',
    subtitle: 'Daftar barang yang telah disetujui administrator dan siap diekspor.',
    defaultStatus: 'approved',
    defaultSort: 'newest',
  },
};

export function ItemsPage({ mode = 'incoming' }: { mode?: ItemsPageMode }) {
  const modeConfig = MODE_META[mode];
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  // Filter state synced with URL
  const statusFilter =
    (searchParams.get('status') as ItemStatus | '') || modeConfig.defaultStatus || '';
  const riskFilter = (searchParams.get('risk') as RiskLevel | '') || '';
  const sortParam =
    (searchParams.get('sort') as SortOption) || modeConfig.defaultSort || 'newest';
  const pageParam = Math.max(1, Number(searchParams.get('page')) || 1);
  const qParam = searchParams.get('q') || '';

  const [searchInput, setSearchInput] = useState(qParam);
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState('baru saja');

  // Drawer & Dialog state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [highRiskTarget, setHighRiskTarget] = useState<Item | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Item | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  useEffect(() => {
    setSearchInput(qParam);
  }, [qParam]);

  // Debounce search input -> URL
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
      status: statusFilter || undefined,
      risk: riskFilter || undefined,
      q: qParam || undefined,
      sort: sortParam,
      page: pageParam,
      limit: 20,
    }),
    [statusFilter, riskFilter, qParam, sortParam, pageParam]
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
    queryKey: ['items', queryParams],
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

  const invalidateItems = () => {
    queryClient.invalidateQueries({ queryKey: ['items'] });
  };

  // Mutations
  const createMutation = useMutation({
    mutationFn: (payload: ItemPayload) => createItem(payload),
    onSuccess: () => {
      invalidateItems();
      showToast({
        type: 'success',
        title: 'Barang ditambahkan',
        description: 'Data barang berhasil disimpan dengan status Menunggu Validasi.',
      });
    },
    onError: (err) => {
      if (!(err instanceof ApiClientError && err.details?.length)) {
        showToast({
          type: 'error',
          title: 'Gagal menambah barang',
          description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
        });
      }
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ItemPayload }) =>
      updateItem(id, payload),
    onSuccess: () => {
      invalidateItems();
      showToast({
        type: 'success',
        title: 'Perubahan disimpan',
        description: 'Data barang dan skor risiko telah diperbarui.',
      });
    },
    onError: (err) => {
      if (!(err instanceof ApiClientError && err.details?.length)) {
        showToast({
          type: 'error',
          title: 'Gagal menyimpan perubahan',
          description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
        });
      }
    },
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, confirmHighRisk }: { id: string; confirmHighRisk: boolean }) =>
      approveItem(id, confirmHighRisk),
    onSuccess: (res) => {
      invalidateItems();
      setHighRiskTarget(null);
      setApprovingId(null);
      showToast({
        type: 'success',
        title: 'Barang disetujui',
        description: `"${res.data.nama_barang}" siap untuk diekspor ke manifes.`,
      });
    },
    onError: (err, vars) => {
      setApprovingId(null);
      if (err instanceof ApiClientError && err.code === 'HIGH_RISK_CONFIRMATION_REQUIRED') {
        const matched = data?.data.find((item) => item.id === vars.id) || null;
        if (matched) setHighRiskTarget(matched);
        return;
      }
      showToast({
        type: 'error',
        title: 'Gagal menyetujui barang',
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteItem(id),
    onSuccess: () => {
      invalidateItems();
      setDeleteTarget(null);
      showToast({
        type: 'success',
        title: 'Barang dihapus',
        description: 'Item telah dipindahkan ke status Dihapus.',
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

  const handleApproveClick = (item: Item) => {
    if (item.risk_level === 'high') {
      setHighRiskTarget(item);
      return;
    }
    setApprovingId(item.id);
    approveMutation.mutate({ id: item.id, confirmHighRisk: false });
  };

  const handleDrawerSubmit = async (payload: ItemPayload, approveAfterSave = false) => {
    if (editingItem) {
      const updated = await updateMutation.mutateAsync({ id: editingItem.id, payload });
      setDrawerOpen(false);
      setEditingItem(null);
      if (approveAfterSave) {
        if (updated.data.risk_level === 'high') {
          setHighRiskTarget(updated.data);
        } else {
          approveMutation.mutate({ id: updated.data.id, confirmHighRisk: false });
        }
      }
    } else {
      await createMutation.mutateAsync(payload);
      setDrawerOpen(false);
    }
  };

  const items = data?.data ?? [];
  const meta = data?.meta ?? { page: 1, limit: 20, total: 0, total_pages: 1 };
  const summary = data?.summary ?? { pending: 0, approved: 0, high_risk: 0 };

  return (
    <div className="space-y-5">
      {/* Back link + Header Row */}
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
              {modeConfig.title}
            </h1>
            <p className="mt-1 text-[14px] text-[#64748B]">{modeConfig.subtitle}</p>
          </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/ekspor"
            className="inline-flex items-center gap-2 rounded-[8px] border border-[#E2E8F0] bg-white px-4 py-2.5 text-[13px] font-medium text-[#0F172A] hover:bg-[#F5F7FA]"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#0E3E81]" />
            Ekspor
          </Link>
          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setDrawerOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-[8px] bg-[#0E3E81] px-4 py-2.5 text-[13px] font-medium text-white hover:bg-[#0A2E61]"
          >
            <Plus className="h-4 w-4" />
            Tambah Barang
          </button>
        </div>
      </div>
      </div>

      {/* Summary Chips */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() =>
            updateParams({
              status: statusFilter === 'pending' ? undefined : 'pending',
              page: '1',
            })
          }
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
            statusFilter === 'pending'
              ? 'border-[#855E00] bg-[#FFF7DC] text-[#855E00]'
              : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F5F7FA]'
          }`}
        >
          <span>Menunggu Validasi</span>
          <span className="rounded-full bg-[#FFF7DC] px-2 py-0.5 text-[12px] font-semibold text-[#855E00]">
            {summary.pending}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            updateParams({
              status: statusFilter === 'approved' ? undefined : 'approved',
              page: '1',
            })
          }
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
            statusFilter === 'approved'
              ? 'border-[#0F6B34] bg-[#EAF8EF] text-[#0F6B34]'
              : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F5F7FA]'
          }`}
        >
          <span>Disetujui</span>
          <span className="rounded-full bg-[#EAF8EF] px-2 py-0.5 text-[12px] font-semibold text-[#0F6B34]">
            {summary.approved}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            updateParams({
              risk: riskFilter === 'high' ? undefined : 'high',
              page: '1',
            })
          }
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
            riskFilter === 'high'
              ? 'border-[#B91C1C] bg-[#FEF0F0] text-[#B91C1C]'
              : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F5F7FA]'
          }`}
        >
          <span>Berisiko Tinggi</span>
          <span className="rounded-full bg-[#FEF0F0] px-2 py-0.5 text-[12px] font-semibold text-[#B91C1C]">
            {summary.high_risk}
          </span>
        </button>

        <div className="ml-auto flex items-center gap-2 text-[12px] text-[#64748B]">
          <span>Diperbarui {lastUpdatedLabel}</span>
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            title="Muat ulang data"
            aria-label="Muat ulang data"
            className="rounded-md p-1.5 text-[#64748B] hover:bg-white hover:text-[#0E3E81]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="grid grid-cols-1 gap-3 rounded-[12px] border border-[#E2E8F0] bg-white p-4 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari nama barang atau kategori..."
            className="w-full rounded-[8px] border border-[#E2E8F0] bg-white py-2 pl-9 pr-3 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0E3E81] focus:outline-none"
          />
        </div>

        <div className="md:col-span-2">
          <select
            aria-label="Filter status"
            value={statusFilter}
            onChange={(e) =>
              updateParams({ status: e.target.value || undefined, page: '1' })
            }
            className="w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none"
          >
            <option value="">Semua Status</option>
            <option value="pending">Menunggu Validasi</option>
            <option value="approved">Disetujui</option>
            <option value="deleted">Dihapus</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            aria-label="Filter risiko"
            value={riskFilter}
            onChange={(e) =>
              updateParams({ risk: e.target.value || undefined, page: '1' })
            }
            className="w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none"
          >
            <option value="">Semua Risiko</option>
            <option value="high">Risiko Tinggi</option>
            <option value="medium">Risiko Sedang</option>
            <option value="low">Risiko Rendah</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            aria-label="Urutkan"
            value={sortParam}
            onChange={(e) =>
              updateParams({ sort: e.target.value || 'newest', page: '1' })
            }
            className="w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none"
          >
            <option value="newest">Urutkan: Terbaru</option>
            <option value="attention">Urutkan: Perlu Perhatian</option>
            <option value="value_desc">Urutkan: Nilai Tertinggi</option>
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
              <p className="text-[14px] font-semibold">Gagal memuat data.</p>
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

      {/* Loading Skeleton (6 rows) */}
      {isLoading && (
        <div className="space-y-3 rounded-[12px] border border-[#E2E8F0] bg-white p-4">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} className="h-14 animate-pulse rounded-[8px] bg-[#F5F7FA]" />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !isError && items.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-[12px] border border-[#E2E8F0] bg-white px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF4FF] text-[#0E3E81]">
            <PackageOpen className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-[16px] font-semibold text-[#0F172A]">
            Belum ada barang ditemukan
          </h3>
          <p className="mt-1 max-w-md text-[14px] text-[#64748B]">
            {qParam || statusFilter || riskFilter
              ? 'Tidak ada barang yang cocok dengan filter pencarian saat ini.'
              : 'Belum ada barang masuk. Pesanan dari WhatsApp akan muncul di sini.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {(qParam || statusFilter || riskFilter) && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setSearchParams(new URLSearchParams(), { replace: true });
                }}
                className="rounded-[8px] border border-[#E2E8F0] bg-white px-4 py-2 text-[13px] font-medium text-[#0F172A] hover:bg-[#F5F7FA]"
              >
                Reset Filter
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setDrawerOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-[8px] bg-[#0E3E81] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#0A2E61]"
            >
              <Plus className="h-4 w-4" />
              Tambah Barang
            </button>
          </div>
        </div>
      )}

      {/* Desktop Table (>= 768px) */}
      {!isLoading && !isError && items.length > 0 && (
        <>
          <div className="hidden md:block overflow-hidden rounded-[12px] border border-[#E2E8F0] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F7F9FC] text-[12px] font-semibold uppercase tracking-wide text-[#64748B]">
                    <th className="px-4 py-3.5">Nama Barang</th>
                    <th className="px-4 py-3.5">Kategori</th>
                    <th className="px-4 py-3.5">Jumlah</th>
                    <th className="px-4 py-3.5 text-right">Estimasi Nilai</th>
                    <th className="px-4 py-3.5">Risiko</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Diterima</th>
                    <th className="px-4 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-[14px]">
                  {items.map((item) => {
                    const isHighRisk = item.risk_level === 'high';
                    const isPending = item.status === 'pending';
                    const isRowApproving =
                      approvingId === item.id && approveMutation.isPending;

                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-[#F7F9FC]/70 transition-colors ${
                          isHighRisk ? 'border-l-4 border-l-[#B91C1C]' : ''
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItem(item);
                              setDrawerOpen(true);
                            }}
                            className="text-left font-semibold text-[#0F172A] hover:text-[#0E3E81] hover:underline"
                          >
                            {item.nama_barang}
                          </button>
                          <div className="mt-1 flex items-center gap-2">
                            <SourceTag source={item.source} />
                            {item.negara_tujuan && (
                              <span className="rounded bg-[#EEF4FF] px-1.5 py-0.5 text-[11px] font-medium text-[#0E3E81]">
                                {item.negara_tujuan}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-[#0F172A]">{item.kategori}</td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-[#0F172A]">
                          {item.jumlah} {item.satuan}
                        </td>
                        <td className="px-4 py-3.5 text-right font-medium whitespace-nowrap text-[#0F172A]">
                          {formatIDR(item.estimasi_nilai)}
                        </td>
                        <td className="px-4 py-3.5">
                          <RiskBadge
                            riskLevel={item.risk_level}
                            riskScore={item.risk_score}
                          />
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={item.status} />
                        </td>
                        <td
                          className="px-4 py-3.5 text-[13px] text-[#64748B] whitespace-nowrap"
                          title={formatExactWIB(item.created_at)}
                        >
                          {formatRelativeTime(item.created_at)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            {isPending && (
                              <button
                                type="button"
                                disabled={isRowApproving}
                                onClick={() => handleApproveClick(item)}
                                className="inline-flex items-center gap-1 rounded-[6px] bg-[#0E3E81] px-2.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#0A2E61] disabled:opacity-60"
                              >
                                <Check className="h-3.5 w-3.5" />
                                {isRowApproving ? 'Proses…' : 'Setujui'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(item);
                                setDrawerOpen(true);
                              }}
                              title={isPending ? 'Edit & Validasi' : 'Lihat Detail'}
                              aria-label={isPending ? 'Edit & Validasi' : 'Lihat Detail'}
                              className="rounded-[6px] border border-[#E2E8F0] p-1.5 text-[#64748B] hover:bg-[#F5F7FA] hover:text-[#0E3E81]"
                            >
                              <PenLine className="h-4 w-4" />
                            </button>
                            {item.status !== 'deleted' && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(item)}
                                title="Hapus barang"
                                aria-label="Hapus barang"
                                className="rounded-[6px] border border-[#E2E8F0] p-1.5 text-[#64748B] hover:border-[#B91C1C]/30 hover:bg-[#FEF0F0] hover:text-[#B91C1C]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards (< 768px) */}
          <div className="space-y-3 md:hidden">
            {items.map((item) => {
              const isHighRisk = item.risk_level === 'high';
              const isPending = item.status === 'pending';
              const isRowApproving =
                approvingId === item.id && approveMutation.isPending;

              return (
                <div
                  key={item.id}
                  className={`rounded-[12px] border border-[#E2E8F0] bg-white p-4 space-y-3 ${
                    isHighRisk ? 'border-l-4 border-l-[#B91C1C]' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem(item);
                          setDrawerOpen(true);
                        }}
                        className="text-left text-[15px] font-semibold text-[#0F172A] hover:text-[#0E3E81]"
                      >
                        {item.nama_barang}
                      </button>
                      <div className="mt-1 flex items-center gap-2">
                        <SourceTag source={item.source} />
                        {item.negara_tujuan && (
                          <span className="rounded bg-[#EEF4FF] px-1.5 py-0.5 text-[11px] font-medium text-[#0E3E81]">
                            {item.negara_tujuan}
                          </span>
                        )}
                      </div>
                    </div>
                    <RiskBadge riskLevel={item.risk_level} riskScore={item.risk_score} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[13px]">
                    <div>
                      <span className="text-[11px] text-[#64748B]">Kategori</span>
                      <p className="font-medium text-[#0F172A]">{item.kategori}</p>
                    </div>
                    <div>
                      <span className="text-[11px] text-[#64748B]">Jumlah</span>
                      <p className="font-medium text-[#0F172A]">
                        {item.jumlah} {item.satuan}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-[#64748B]">Estimasi Nilai</span>
                      <p className="font-semibold text-[#0F172A]">
                        {formatIDR(item.estimasi_nilai)}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] text-[#64748B]">Diterima</span>
                      <p className="text-[#64748B]">{formatRelativeTime(item.created_at)}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <StatusBadge status={item.status} />
                  </div>

                  <div className="flex items-center gap-2 border-t border-[#E2E8F0] pt-3">
                    {isPending && (
                      <button
                        type="button"
                        disabled={isRowApproving}
                        onClick={() => handleApproveClick(item)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-[#0E3E81] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#0A2E61] disabled:opacity-60"
                      >
                        <Check className="h-4 w-4" />
                        {isRowApproving ? 'Memproses…' : 'Setujui'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(item);
                        setDrawerOpen(true);
                      }}
                      className={`${
                        isPending ? '' : 'flex-1 '
                      }inline-flex items-center justify-center gap-1.5 rounded-[8px] border border-[#E2E8F0] px-3 py-2 text-[13px] font-medium text-[#0F172A] hover:bg-[#F5F7FA]`}
                    >
                      <PenLine className="h-4 w-4" />
                      {isPending ? 'Edit' : 'Detail'}
                    </button>
                    {item.status !== 'deleted' && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        aria-label="Hapus barang"
                        className="inline-flex items-center justify-center rounded-[8px] border border-[#E2E8F0] p-2 text-[#B91C1C] hover:bg-[#FEF0F0]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-3 rounded-[12px] border border-[#E2E8F0] bg-white px-4 py-3 text-[13px] text-[#64748B] sm:flex-row">
            <span>
              Halaman <strong className="text-[#0F172A]">{meta.page}</strong> dari{' '}
              <strong className="text-[#0F172A]">{Math.max(1, meta.total_pages)}</strong> · Total{' '}
              <strong className="text-[#0F172A]">{meta.total}</strong> barang
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={meta.page <= 1}
                onClick={() => updateParams({ page: String(meta.page - 1) })}
                className="inline-flex items-center gap-1 rounded-[8px] border border-[#E2E8F0] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:bg-[#F5F7FA] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={meta.page >= meta.total_pages}
                onClick={() => updateParams({ page: String(meta.page + 1) })}
                className="inline-flex items-center gap-1 rounded-[8px] border border-[#E2E8F0] bg-white px-3 py-1.5 font-medium text-[#0F172A] hover:bg-[#F5F7FA] disabled:opacity-40"
              >
                Berikutnya
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Add / Edit / Detail Drawer */}
      <ItemFormDrawer
        open={drawerOpen}
        item={editingItem}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onClose={() => {
          setDrawerOpen(false);
          setEditingItem(null);
        }}
        onSubmit={handleDrawerSubmit}
      />

      {/* High-Risk Approve Confirmation */}
      <ConfirmDialog
        open={Boolean(highRiskTarget)}
        variant="warning"
        title="Konfirmasi Barang Berisiko Tinggi"
        description={
          highRiskTarget ? (
            <div className="space-y-2">
              <p>
                Barang <strong>{highRiskTarget.nama_barang}</strong> ditandai berisiko tinggi oleh model ML
                {typeof highRiskTarget.risk_score === 'number'
                  ? ` (skor: ${highRiskTarget.risk_score.toFixed(2)})`
                  : ''}
                .
              </p>
              <p>Yakin ingin tetap menyetujui barang ini untuk masuk ke daftar ekspor?</p>
            </div>
          ) : null
        }
        confirmLabel="Ya, Setujui Barang"
        isLoading={approveMutation.isPending}
        onConfirm={() => {
          if (!highRiskTarget) return;
          approveMutation.mutate({ id: highRiskTarget.id, confirmHighRisk: true });
        }}
        onCancel={() => setHighRiskTarget(null)}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        variant="danger"
        title="Hapus Barang?"
        description={
          deleteTarget ? (
            <p>
              Barang <strong>{deleteTarget.nama_barang}</strong> akan ditandai sebagai{' '}
              <strong>Dihapus</strong> dan tidak akan disertakan dalam ekspor manifes.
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

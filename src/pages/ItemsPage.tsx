import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpDown,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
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
import { formatIDR, maskPhoneNumber } from '@/utils/format';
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
    subtitle: 'Kelola barang yang masuk melalui WhatsApp dan input manual.',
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

type DateRangeFilter = 'all' | 'today' | '7d' | '30d';

function formatDateAndTimeWIB(isoDate: string): { date: string; time: string } {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return { date: '-', time: '' };
  const date = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(d);
  const time =
    new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Jakarta',
    }).format(d) + ' WIB';
  return { date, time };
}

export function ItemsPage({ mode = 'incoming' }: { mode?: ItemsPageMode }) {
  const modeConfig = MODE_META[mode];
  const navigate = useNavigate();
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
  const limitParam = [10, 20, 50].includes(Number(searchParams.get('limit')))
    ? Number(searchParams.get('limit'))
    : 10;
  const qParam = searchParams.get('q') || '';
  const dateRangeParam = (searchParams.get('range') as DateRangeFilter) || 'all';

  const [searchInput, setSearchInput] = useState(qParam);
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState('baru saja');
  const [isSlowLoad, setIsSlowLoad] = useState(false);

  // Drawer & Dialog state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [highRiskTarget, setHighRiskTarget] = useState<Item | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Item | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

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
      status: statusFilter || undefined,
      risk: riskFilter || undefined,
      q: qParam || undefined,
      sort: sortParam,
      page: pageParam,
      limit: limitParam,
    }),
    [statusFilter, riskFilter, qParam, sortParam, pageParam, limitParam]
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

  const { data: deletedMeta } = useQuery({
    queryKey: ['items', 'deleted-count'],
    queryFn: () => fetchItems({ status: 'deleted', limit: 1, page: 1 }),
    refetchInterval: 30000,
  });

  // Cold-start detection (>3s initial loading)
  useEffect(() => {
    if (!isLoading) {
      setIsSlowLoad(false);
      return;
    }
    const timer = setTimeout(() => setIsSlowLoad(true), 3000);
    return () => clearTimeout(timer);
  }, [isLoading]);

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

  const rawItems = data?.data ?? [];
  const items = useMemo(() => {
    if (dateRangeParam === 'all') return rawItems;
    const now = Date.now();
    const cutoff =
      dateRangeParam === 'today'
        ? now - 24 * 60 * 60 * 1000
        : dateRangeParam === '7d'
        ? now - 7 * 24 * 60 * 60 * 1000
        : now - 30 * 24 * 60 * 60 * 1000;
    return rawItems.filter((item) => new Date(item.created_at).getTime() >= cutoff);
  }, [rawItems, dateRangeParam]);

  const meta = data?.meta ?? { page: 1, limit: limitParam, total: 0, total_pages: 1 };
  const summary = data?.summary ?? { pending: 0, approved: 0, high_risk: 0 };
  const deletedCount = deletedMeta?.meta?.total ?? 0;

  const startRow = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1;
  const endRow = Math.min(meta.page * meta.limit, meta.total);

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
            <h1 className="text-[24px] sm:text-[26px] font-bold leading-8 tracking-[-0.02em] text-[#111827]">
              {modeConfig.title}
            </h1>
            <p className="mt-1 text-[13.5px] text-[#6B7487]">{modeConfig.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {mode === 'approved' && (
              <Link
                to="/ekspor"
                className="inline-flex items-center gap-2 rounded-[8px] border border-[#111827]/[0.08] bg-white px-4 py-2.5 text-[13px] font-medium text-[#111827] hover:bg-[#F5F7FA]"
              >
                <FileSpreadsheet className="h-4 w-4 text-[#0E3E81]" />
                Ekspor Manifes
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setDrawerOpen(true);
              }}
              className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-[#0E3E81] px-4 text-[13px] font-medium text-white hover:bg-[#0A2E61]"
            >
              <Plus className="h-4 w-4" />
              Tambah Barang
            </button>
          </div>
        </div>
      </div>

      {/* 4-Column Labeled Filter Toolbar (matching Figma 04) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="filter-search"
            className="mb-1.5 block text-[12px] font-medium text-[#6B7487]"
          >
            Cari barang
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7487]" />
            <input
              id="filter-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama barang atau kategori..."
              className="h-10 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white pl-9 pr-3 text-[13px] text-[#111827] placeholder:text-[#6B7487] focus:border-[#0E3E81] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="filter-date"
            className="mb-1.5 block text-[12px] font-medium text-[#6B7487]"
          >
            Tanggal diterima
          </label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7487]" />
            <select
              id="filter-date"
              value={dateRangeParam}
              onChange={(e) =>
                updateParams({ range: e.target.value === 'all' ? undefined : e.target.value })
              }
              className="h-10 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white pl-9 pr-3 text-[13px] text-[#111827] focus:border-[#0E3E81] focus:outline-none"
            >
              <option value="all">Semua tanggal</option>
              <option value="today">Hari ini (24 jam)</option>
              <option value="7d">7 hari terakhir</option>
              <option value="30d">30 hari terakhir</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="filter-risk"
            className="mb-1.5 block text-[12px] font-medium text-[#6B7487]"
          >
            Tingkat risiko AI
          </label>
          <select
            id="filter-risk"
            value={riskFilter}
            onChange={(e) =>
              updateParams({ risk: e.target.value || undefined, page: '1' })
            }
            className="h-10 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white px-3 text-[13px] text-[#111827] focus:border-[#0E3E81] focus:outline-none"
          >
            <option value="">Semua tingkat risiko</option>
            <option value="low">Rendah</option>
            <option value="medium">Sedang</option>
            <option value="high">Tinggi</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-status"
            className="mb-1.5 block text-[12px] font-medium text-[#6B7487]"
          >
            Status validasi
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) =>
              updateParams({ status: e.target.value || undefined, page: '1' })
            }
            className="h-10 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white px-3 text-[13px] text-[#111827] focus:border-[#0E3E81] focus:outline-none"
          >
            <option value="">Semua status</option>
            <option value="pending">Menunggu Validasi</option>
            <option value="approved">Disetujui</option>
            <option value="deleted">Dihapus</option>
          </select>
        </div>
      </div>

      {/* Cold Start Banner */}
      {isSlowLoad && (
        <div className="flex items-center gap-2.5 rounded-[10px] border border-[#0E3E81]/15 bg-[#EEF4FF] px-4 py-3 text-[13px] text-[#0E3E81]">
          <Clock className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span>
            Menghubungkan ke server… Layanan membutuhkan beberapa detik untuk bangun dari mode tidur.
          </span>
        </div>
      )}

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

      {/* Main Table Card */}
      <div className="overflow-hidden rounded-[12px] border border-[#111827]/[0.08] bg-white">
        {/* Card Header with Status Summary Pills */}
        <div className="flex flex-col gap-3 border-b border-[#111827]/[0.08] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[16px] font-semibold text-[#111827]">
              Semua barang masuk
            </h2>
            <p className="text-[12px] text-[#6B7487]">
              {meta.total} data · Masuk melalui WhatsApp &amp; input manual
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateParams({
                  status: statusFilter === 'pending' ? undefined : 'pending',
                  page: '1',
                })
              }
              className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-opacity ${
                statusFilter === 'pending' ? 'ring-1 ring-[#855E00]' : 'hover:opacity-85'
              } bg-[#FFF7DC] text-[#855E00]`}
            >
              <span>Menunggu · {summary.pending}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                updateParams({
                  status: statusFilter === 'approved' ? undefined : 'approved',
                  page: '1',
                })
              }
              className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-opacity ${
                statusFilter === 'approved' ? 'ring-1 ring-[#0F6B34]' : 'hover:opacity-85'
              } bg-[#EAF8EF] text-[#0F6B34]`}
            >
              <span>Disetujui · {summary.approved}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                updateParams({
                  status: statusFilter === 'deleted' ? undefined : 'deleted',
                  page: '1',
                })
              }
              className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-opacity ${
                statusFilter === 'deleted' ? 'ring-1 ring-[#B91C1C]' : 'hover:opacity-85'
              } bg-[#FEF0F0] text-[#B91C1C]`}
            >
              <span>Dihapus · {deletedCount}</span>
            </button>
          </div>
        </div>

        {/* Loading Skeleton (6 rows) */}
        {isLoading && (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div key={idx} className="h-14 rounded-[8px] bg-[#ECEFF4]" />
            ))}
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !isError && items.length === 0 && (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF4FF] text-[#0E3E81]">
              <PackageOpen className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-[16px] font-semibold text-[#111827]">
              Belum ada barang ditemukan
            </h3>
            <p className="mt-1 max-w-md text-[14px] text-[#6B7487]">
              {qParam || statusFilter || riskFilter || dateRangeParam !== 'all'
                ? 'Tidak ada barang yang cocok dengan filter pencarian saat ini.'
                : 'Belum ada barang masuk. Pesanan dari WhatsApp akan muncul di sini.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              {(qParam || statusFilter || riskFilter || dateRangeParam !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setSearchParams(new URLSearchParams(), { replace: true });
                  }}
                  className="rounded-[8px] border border-[#111827]/[0.08] bg-white px-4 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#F5F7FA]"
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
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#111827]/[0.08] bg-[#F5F7FA] text-[12px] font-medium text-[#6B7487]">
                    <th className="px-5 py-3">Nama barang</th>
                    <th className="px-4 py-3">Pengirim</th>
                    <th className="px-4 py-3">Jumlah</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() =>
                          updateParams({
                            sort: sortParam === 'newest' ? 'attention' : 'newest',
                            page: '1',
                          })
                        }
                        className="inline-flex items-center gap-1 hover:text-[#0E3E81]"
                      >
                        Tanggal diterima
                        <ArrowUpDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </button>
                    </th>
                    <th className="px-4 py-3">Tingkat risiko AI</th>
                    <th className="px-4 py-3">Status validasi</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#111827]/[0.08] text-[13px]">
                  {items.map((item) => {
                    const isHighRisk = item.risk_level === 'high';
                    const isPending = item.status === 'pending';
                    const isRowApproving =
                      approvingId === item.id && approveMutation.isPending;
                    const { date, time } = formatDateAndTimeWIB(item.created_at);
                    const shortCode = `GS-${item.id.slice(0, 8).toUpperCase()}`;

                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-[#F7F9FC]/80 transition-colors ${
                          isHighRisk ? 'border-l-4 border-l-[#B91C1C]' : ''
                        }`}
                      >
                        <td className="px-5 py-3.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingItem(item);
                              setDrawerOpen(true);
                            }}
                            className="text-left font-semibold text-[#111827] hover:text-[#0E3E81] hover:underline"
                          >
                            {item.nama_barang}
                          </button>
                          <div className="mt-0.5 flex items-center gap-2 text-[12px] text-[#6B7487]">
                            <span>{shortCode}</span>
                            <span>·</span>
                            <span>{formatIDR(item.estimasi_nilai)}</span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <SourceTag source={item.source} />
                          <p className="mt-0.5 text-[12px] text-[#6B7487]">
                            {item.customer_phone
                              ? maskPhoneNumber(item.customer_phone)
                              : item.kategori}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap font-medium text-[#111827]">
                          {item.jumlah} {item.satuan}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="font-medium text-[#111827]">{date}</p>
                          <p className="text-[12px] text-[#6B7487]">{time}</p>
                        </td>

                        <td className="px-4 py-3.5">
                          <RiskBadge
                            riskLevel={item.risk_level}
                            riskScore={item.risk_score}
                          />
                          {typeof item.risk_score === 'number' && (
                            <p className="mt-1 text-[11px] text-[#6B7487]">
                              skor {item.risk_score.toFixed(2)}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5">
                          <StatusBadge status={item.status} />
                        </td>

                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            {isPending && (
                              <button
                                type="button"
                                disabled={isRowApproving}
                                onClick={() => handleApproveClick(item)}
                                title="Setujui barang"
                                aria-label="Setujui barang"
                                className="rounded-[6px] border border-[#12813D]/30 bg-[#EAF8EF] p-1.5 text-[#0F6B34] hover:bg-[#DCF5E4] disabled:opacity-50"
                              >
                                <Check className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                if (isPending) {
                                  navigate(`/barang/validasi/${item.id}`);
                                } else {
                                  setEditingItem(item);
                                  setDrawerOpen(true);
                                }
                              }}
                              title={isPending ? 'Buka halaman validasi' : 'Lihat detail'}
                              aria-label={isPending ? 'Buka halaman validasi' : 'Lihat detail'}
                              className="rounded-[6px] border border-[#111827]/[0.08] p-1.5 text-[#0E3E81] hover:bg-[#EEF4FF]"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            {isPending && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingItem(item);
                                  setDrawerOpen(true);
                                }}
                                title="Edit barang"
                                aria-label="Edit barang"
                                className="rounded-[6px] border border-[#111827]/[0.08] p-1.5 text-[#6B7487] hover:bg-[#F5F7FA] hover:text-[#0E3E81]"
                              >
                                <PenLine className="h-4 w-4" />
                              </button>
                            )}
                            {item.status !== 'deleted' && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(item)}
                                title="Hapus barang"
                                aria-label="Hapus barang"
                                className="rounded-[6px] border border-[#111827]/[0.08] p-1.5 text-[#B91C1C] hover:border-[#B91C1C]/30 hover:bg-[#FEF0F0]"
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

            {/* Mobile Cards (< 768px) */}
            <div className="divide-y divide-[#111827]/[0.08] md:hidden">
              {items.map((item) => {
                const isHighRisk = item.risk_level === 'high';
                const isPending = item.status === 'pending';
                const isRowApproving =
                  approvingId === item.id && approveMutation.isPending;
                const { date, time } = formatDateAndTimeWIB(item.created_at);

                return (
                  <div
                    key={item.id}
                    className={`p-4 space-y-3 ${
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
                          className="text-left text-[15px] font-semibold text-[#111827] hover:text-[#0E3E81]"
                        >
                          {item.nama_barang}
                        </button>
                        <div className="mt-1 flex items-center gap-2">
                          <SourceTag source={item.source} />
                          <span className="text-[12px] text-[#6B7487]">
                            {maskPhoneNumber(item.customer_phone)}
                          </span>
                        </div>
                      </div>
                      <RiskBadge riskLevel={item.risk_level} riskScore={item.risk_score} />
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[13px]">
                      <div>
                        <span className="text-[11px] text-[#6B7487]">Jumlah</span>
                        <p className="font-medium text-[#111827]">
                          {item.jumlah} {item.satuan}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-[#6B7487]">Estimasi Nilai</span>
                        <p className="font-semibold text-[#111827]">
                          {formatIDR(item.estimasi_nilai)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-[#6B7487]">Diterima</span>
                        <p className="text-[#6B7487]">
                          {date}, {time}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-[#6B7487]">Status</span>
                        <div className="mt-0.5">
                          <StatusBadge status={item.status} />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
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
                        }inline-flex items-center justify-center gap-1.5 rounded-[8px] border border-[#111827]/[0.08] px-3 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#F5F7FA]`}
                      >
                        <Eye className="h-4 w-4" />
                        Detail
                      </button>
                      {item.status !== 'deleted' && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label="Hapus barang"
                          className="inline-flex items-center justify-center rounded-[8px] border border-[#111827]/[0.08] p-2 text-[#B91C1C] hover:bg-[#FEF0F0]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Table Card Footer (Pagination + Rows per page) */}
            <div className="flex flex-col items-center justify-between gap-3 border-t border-[#111827]/[0.08] px-5 py-3 text-[12px] text-[#6B7487] sm:flex-row">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  Menampilkan <strong className="text-[#111827]">{startRow}–{endRow}</strong> dari{' '}
                  <strong className="text-[#111827]">{meta.total}</strong> barang
                </span>
                <label className="inline-flex items-center gap-1.5">
                  <span>Baris per halaman</span>
                  <select
                    aria-label="Baris per halaman"
                    value={limitParam}
                    onChange={(e) =>
                      updateParams({ limit: e.target.value, page: '1' })
                    }
                    className="rounded-[6px] border border-[#111827]/[0.08] bg-white px-2 py-1 text-[12px] font-medium text-[#111827] focus:border-[#0E3E81] focus:outline-none"
                  >
                    <option value="10">10</option>
                    <option value="20">20</option>
                    <option value="50">50</option>
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={meta.page <= 1}
                  onClick={() => updateParams({ page: String(meta.page - 1) })}
                  className="inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1.5 font-medium text-[#6B7487] hover:bg-[#F5F7FA] hover:text-[#111827] disabled:opacity-40"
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
                  className="inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1.5 font-medium text-[#6B7487] hover:bg-[#F5F7FA] hover:text-[#111827] disabled:opacity-40"
                >
                  Berikutnya
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Sync Freshness Bar with Perbarui Button */}
      <div className="flex items-center justify-end gap-3 text-[12px] text-[#6B7487]">
        <span>Terakhir sinkron {lastUpdatedLabel}</span>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#111827]/[0.08] bg-white px-3 py-1.5 font-medium text-[#111827] hover:bg-[#F5F7FA] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          Perbarui
        </button>
      </div>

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

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  CheckCircle2,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import type { Item, ItemPayload } from '@/types/api';
import { createItem, fetchItems, updateItem } from '@/services/api';
import { formatExactWIB, maskPhoneNumber } from '@/utils/format';
import { useToast } from '@/contexts/ToastContext';
import { RiskBadge, SourceTag, StatusBadge } from '@/components/Badges';
import { ItemFormDrawer } from '@/components/ItemFormDrawer';

export function DataBarangHubPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['items', 'data-barang-hub'],
    queryFn: () => fetchItems({ sort: 'newest', limit: 20, page: 1 }),
    refetchInterval: 15000,
  });

  const createMutation = useMutation({
    mutationFn: (payload: ItemPayload) => createItem(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
      setDrawerOpen(false);
      showToast({
        type: 'success',
        title: 'Barang ditambahkan',
        description: 'Data barang masuk ke antrean Menunggu Validasi.',
      });
    },
    onError: (err) => {
      showToast({
        type: 'error',
        title: 'Gagal menambah barang',
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ItemPayload }) =>
      updateItem(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
      setDrawerOpen(false);
      setSelectedItem(null);
      showToast({
        type: 'success',
        title: 'Perubahan disimpan',
        description: 'Data barang berhasil diperbarui.',
      });
    },
    onError: (err) => {
      showToast({
        type: 'error',
        title: 'Gagal memperbarui barang',
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    },
  });

  const items = data?.data ?? [];
  const recentItems = items.slice(0, 4);
  const summary = data?.summary ?? { pending: 0, approved: 0, high_risk: 0 };
  const totalActive = data?.meta?.total ?? items.length;
  const highRiskPending = items.filter(
    (i) => i.status === 'pending' && i.risk_level === 'high'
  ).length;

  const sourceBreakdown = useMemo(() => {
    const wa = items.filter((i) => i.source === 'whatsapp').length;
    const manual = items.filter((i) => i.source === 'manual').length;
    const total = Math.max(1, wa + manual);
    return {
      wa,
      manual,
      waPct: Math.round((wa / total) * 100),
      manualPct: items.length > 0 ? 100 - Math.round((wa / total) * 100) : 0,
    };
  }, [items]);

  const topCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      const cat = item.kategori?.trim() || 'Lainnya';
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    const sorted = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    const maxCount = Math.max(1, sorted[0]?.[1] ?? 1);
    return sorted.map(([name, count]) => ({
      name,
      count,
      pct: Math.round((count / maxCount) * 100),
    }));
  }, [items]);

  const featureCards = [
    {
      title: 'Barang Masuk',
      description: 'Kelola antrean masuk WhatsApp & input manual.',
      to: '/barang/masuk',
      icon: Box,
      iconBg: 'bg-[#EEF4FF]',
      iconColor: 'text-[#0E3E81]',
      pill: `${totalActive.toLocaleString('id-ID')} aktif`,
      pillStyle: 'bg-[#EEF4FF] text-[#0E3E81]',
    },
    {
      title: 'Validasi',
      description:
        highRiskPending > 0
          ? `${highRiskPending} barang risiko tinggi perlu tinjauan.`
          : 'Tinjau barang sebelum mengambil keputusan.',
      to: '/barang/validasi',
      icon: ShieldCheck,
      iconBg: 'bg-[#FFF7DC]',
      iconColor: 'text-[#9A6A00]',
      pill: `${summary.pending.toLocaleString('id-ID')} menunggu`,
      pillStyle: 'bg-[#FFF7DC] text-[#855E00]',
    },
    {
      title: 'Barang Disetujui',
      description: 'Daftar barang tervalidasi yang siap diekspor.',
      to: '/barang/disetujui',
      icon: CheckCircle2,
      iconBg: 'bg-[#EAF8EF]',
      iconColor: 'text-[#0F6B34]',
      pill: `${summary.approved.toLocaleString('id-ID')} siap ekspor`,
      pillStyle: 'bg-[#EAF8EF] text-[#0F6B34]',
    },
  ];

  const handleDrawerSubmit = async (payload: ItemPayload) => {
    if (selectedItem) {
      await updateMutation.mutateAsync({ id: selectedItem.id, payload });
    } else {
      await createMutation.mutateAsync(payload);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[26px] font-bold leading-8 tracking-[-0.02em] text-[#111827]">
            Data Barang
          </h1>
          <p className="mt-1 text-[13.5px] leading-5 text-[#6B7487]">
            Kelola barang masuk, validasi, dan persetujuan dalam satu tempat
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedItem(null);
            setDrawerOpen(true);
          }}
          className="inline-flex h-10 w-full sm:w-auto items-center justify-center gap-2 rounded-[8px] bg-[#0E3E81] px-4 text-[13px] font-medium text-white transition-all duration-150 ease-unslop hover:bg-[#0A2E61] active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          Tambah Barang
        </button>
      </div>

      {/* 3 Compact Feature Navigation Cards */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        {featureCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.to}
              to={card.to}
              className="group flex flex-col justify-between rounded-xl border border-[#111827]/[0.08] bg-white p-4 shadow-[0_1px_2px_rgba(17,24,39,0.03)] transition-all duration-150 ease-unslop hover:border-[#F4B400] hover:shadow-[0_4px_12px_rgba(17,24,39,0.05)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4B400]/50"
            >
              <div>
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${card.iconBg} ${card.iconColor}`}>
                      <Icon className="h-4 w-4" strokeWidth={1.75} />
                    </div>
                    <h2 className="truncate text-[14.5px] font-semibold tracking-[-0.01em] text-[#111827]">
                      {card.title}
                    </h2>
                  </div>
                  <span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums ${card.pillStyle}`}>
                    {isLoading ? '—' : card.pill}
                  </span>
                </div>
                <p className="mt-2.5 text-[12.5px] leading-5 text-[#6B7487]">
                  {card.description}
                </p>
              </div>

              <div className="mt-3 inline-flex items-center gap-1 text-[12.5px] font-medium text-[#0E3E81] group-hover:underline">
                <span>Buka fitur</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 ease-unslop group-hover:translate-x-0.5" strokeWidth={1.75} />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Compact Visual Summary Strip (Sumber & Kategori) */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <div className="rounded-xl border border-[#111827]/[0.08] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(17,24,39,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13.5px] font-semibold text-[#111827]">
              Sumber masuk barang
            </h2>
            <div className="flex items-center gap-3 text-[12px] tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-[#4B5565]">
                <span className="h-2 w-2 rounded-full bg-[#16A34A]" />
                WhatsApp <strong className="text-[#111827]">{sourceBreakdown.wa}</strong> ({sourceBreakdown.waPct}%)
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#4B5565]">
                <span className="h-2 w-2 rounded-full bg-[#0E3E81]" />
                Manual <strong className="text-[#111827]">{sourceBreakdown.manual}</strong> ({sourceBreakdown.manualPct}%)
              </span>
            </div>
          </div>

          <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-[#ECEFF4]">
            {items.length > 0 && (
              <>
                <div
                  className="h-full bg-[#16A34A] transition-all duration-300"
                  style={{ width: `${sourceBreakdown.waPct}%` }}
                />
                <div
                  className="h-full bg-[#0E3E81] transition-all duration-300"
                  style={{ width: `${sourceBreakdown.manualPct}%` }}
                />
              </>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#111827]/[0.08] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(17,24,39,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13.5px] font-semibold text-[#111827]">
              Kategori teratas
            </h2>
            <span className="text-[11.5px] text-[#6B7487]">
              {items.length} sampel terbaru
            </span>
          </div>

          {topCategories.length === 0 ? (
            <p className="mt-2 text-[12px] text-[#6B7487]">Belum ada data kategori</p>
          ) : (
            <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
              {topCategories.map((cat) => (
                <div key={cat.name} className="min-w-0">
                  <div className="flex items-center justify-between gap-1 text-[11.5px]">
                    <span className="truncate font-medium text-[#111827]">{cat.name}</span>
                    <span className="shrink-0 font-semibold tabular-nums text-[#6B7487]">{cat.count}</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#ECEFF4]">
                    <div
                      className="h-full rounded-full bg-[#0E3E81] transition-all duration-300"
                      style={{ width: `${cat.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Aktivitas terbaru Table */}
      <div className="rounded-xl border border-[#111827]/[0.08] bg-white shadow-[0_1px_2px_rgba(17,24,39,0.03)] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#111827]/[0.08] px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#111827]">
              Aktivitas terbaru
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#6B7487]">
              Barang terbaru yang masuk dan keputusan administrator
            </p>
          </div>
          <Link
            to="/barang/masuk"
            className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0E3E81] hover:underline"
          >
            Lihat semua
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Link>
        </div>

        {isLoading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-[8px] bg-[#ECEFF4]" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-6 text-center">
            <p className="text-[14px] text-[#DC2626]">Gagal memuat aktivitas terbaru</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-2 text-[13px] font-medium text-[#0E3E81] hover:underline"
            >
              Coba lagi
            </button>
          </div>
        ) : recentItems.length === 0 ? (
          <div className="p-8 text-center text-[14px] text-[#6B7487]">
            Belum ada aktivitas barang masuk
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#111827]/[0.08] bg-[#F5F7FA] text-[12px] font-medium text-[#6B7487]">
                    <th className="px-5 py-3">Barang</th>
                    <th className="px-4 py-3">Sumber &amp; Pengirim</th>
                    <th className="px-4 py-3">Risiko</th>
                    <th className="px-4 py-3">Tiba</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#111827]/[0.08] text-[13px]">
                  {recentItems.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => {
                        setSelectedItem(item);
                        setDrawerOpen(true);
                      }}
                      className="cursor-pointer transition-colors duration-150 ease-unslop hover:bg-[#F5F7FA]"
                    >
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-[#111827]">{item.nama_barang}</p>
                        <p className="text-[12px] text-[#6B7487]">
                          {item.kategori} · {item.jumlah} {item.satuan}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-col gap-0.5">
                          <SourceTag source={item.source} />
                          <span className="text-[12px] text-[#6B7487]">
                            {item.customer_phone
                              ? maskPhoneNumber(item.customer_phone)
                              : 'Input Admin'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <RiskBadge riskLevel={item.risk_level} riskScore={item.risk_score} />
                      </td>
                      <td className="px-4 py-3.5 text-[12px] tabular-nums text-[#6B7487] whitespace-nowrap">
                        {formatExactWIB(item.created_at)}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={item.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards (< 768px) */}
            <div className="divide-y divide-[#111827]/[0.08] md:hidden">
              {recentItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedItem(item);
                    setDrawerOpen(true);
                  }}
                  className="flex w-full flex-col gap-2 p-4 text-left transition-colors duration-150 ease-unslop hover:bg-[#F5F7FA]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[14px] font-medium text-[#111827]">
                      {item.nama_barang}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[12px] text-[#6B7487]">
                    <span>
                      {item.customer_phone
                        ? maskPhoneNumber(item.customer_phone)
                        : 'Input Manual'}
                    </span>
                    <span className="tabular-nums">{formatExactWIB(item.created_at)}</span>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Drawer */}
      <ItemFormDrawer
        open={drawerOpen}
        item={selectedItem}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onClose={() => {
          setDrawerOpen(false);
          setSelectedItem(null);
        }}
        onSubmit={handleDrawerSubmit}
      />
    </div>
  );
}

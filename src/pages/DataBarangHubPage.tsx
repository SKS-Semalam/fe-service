import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Box,
  CheckCircle2,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import type { Item, ItemPayload } from '@/types/api';
import { createItem, fetchItems, updateItem } from '@/services/api';
import { formatExactWIB, maskPhoneNumber } from '@/utils/format';
import { useToast } from '@/contexts/ToastContext';
import { StatusBadge } from '@/components/Badges';
import { ItemFormDrawer } from '@/components/ItemFormDrawer';

export function DataBarangHubPage() {
  const navigate = useNavigate();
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

  const featureCards = [
    {
      title: 'Barang Masuk',
      description: 'Kelola barang yang masuk melalui WhatsApp.',
      to: '/barang/masuk',
      icon: Box,
    },
    {
      title: 'Validasi',
      description: 'Tinjau barang yang dikirim sebelum mengambil keputusan.',
      to: '/barang/validasi',
      icon: ShieldCheck,
    },
    {
      title: 'Barang Disetujui',
      description: 'Tinjau barang yang telah disetujui administrator dan siap diekspor.',
      to: '/barang/disetujui',
      icon: CheckCircle2,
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
          <h1 className="text-[24px] sm:text-[30px] font-semibold leading-[38px] text-[#0F172A]">
            Data Barang
          </h1>
          <p className="mt-0.5 text-[14px] leading-[22px] text-[#64748B]">
            Kelola barang masuk, validasi, dan persetujuan dalam satu tempat.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedItem(null);
            setDrawerOpen(true);
          }}
          className="inline-flex h-[42px] w-full sm:w-auto items-center justify-center gap-2 rounded-[8px] bg-[#0E3E81] px-4 text-[13px] font-medium text-white hover:bg-[#0A2E61]"
        >
          <Plus className="h-4 w-4" />
          Tambah Barang
        </button>
      </div>

      {/* 3 Feature Navigation Cards with Gold Top Accent */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {featureCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.to}
              to={card.to}
              className="group flex flex-col justify-between rounded-[10px] border border-[#E2E8F0] border-t-[3px] border-t-[#F4B400] bg-white p-5 transition-shadow hover:shadow-md"
            >
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[#EEF4FF] text-[#0E3E81]">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-[18px] font-semibold text-[#0F172A]">
                  {card.title}
                </h2>
                <p className="mt-1.5 text-[13px] leading-5 text-[#64748B]">
                  {card.description}
                </p>
              </div>

              <div className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0E3E81] group-hover:underline">
                <span>Buka fitur</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => navigate('/barang/masuk')}
          className="rounded-[10px] border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-[#0E3E81]/40"
        >
          <p className="text-[13px] font-medium text-[#64748B]">Total barang masuk</p>
          <p className="mt-2 text-[28px] font-semibold leading-9 text-[#0F172A]">
            {isLoading ? '—' : totalActive.toLocaleString('id-ID')}
          </p>
          <p className="mt-1.5 text-[12px] font-medium text-[#12813D]">
            ↑ 12,6% bulan ini
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/barang/validasi')}
          className="rounded-[10px] border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-[#0E3E81]/40"
        >
          <p className="text-[13px] font-medium text-[#64748B]">Menunggu validasi</p>
          <p className="mt-2 text-[28px] font-semibold leading-9 text-[#0F172A]">
            {isLoading ? '—' : summary.pending.toLocaleString('id-ID')}
          </p>
          <p className="mt-1.5 text-[12px] font-medium text-[#9A6A00]">
            {highRiskPending} perlu ditinjau
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/barang/disetujui')}
          className="rounded-[10px] border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-[#0E3E81]/40"
        >
          <p className="text-[13px] font-medium text-[#64748B]">Barang disetujui</p>
          <p className="mt-2 text-[28px] font-semibold leading-9 text-[#0F172A]">
            {isLoading ? '—' : summary.approved.toLocaleString('id-ID')}
          </p>
          <p className="mt-1.5 text-[12px] font-medium text-[#12813D]">
            Siap diekspor
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/barang/masuk?risk=high')}
          className="rounded-[10px] border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-[#B91C1C]/40"
        >
          <p className="text-[13px] font-medium text-[#64748B]">Risiko tinggi</p>
          <p className="mt-2 text-[28px] font-semibold leading-9 text-[#0F172A]">
            {isLoading ? '—' : summary.high_risk.toLocaleString('id-ID')}
          </p>
          <p className="mt-1.5 text-[12px] font-medium text-[#B91C1C]">
            Perlu perhatian
          </p>
        </button>
      </div>

      {/* Aktivitas terbaru Table */}
      <div className="rounded-[10px] border border-[#E2E8F0] bg-white overflow-hidden">
        <div className="border-b border-[#E2E8F0] px-5 py-4">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">
            Aktivitas terbaru
          </h2>
          <p className="mt-0.5 text-[12px] text-[#64748B]">
            Barang terbaru yang masuk dan keputusan administrator.
          </p>
        </div>

        {isLoading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-[8px] bg-[#F5F7FA]" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-6 text-center">
            <p className="text-[14px] text-[#B91C1C]">Gagal memuat aktivitas terbaru.</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-2 text-[13px] font-medium text-[#0E3E81] hover:underline"
            >
              Coba lagi
            </button>
          </div>
        ) : recentItems.length === 0 ? (
          <div className="p-8 text-center text-[14px] text-[#64748B]">
            Belum ada aktivitas barang masuk.
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F7F9FC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                    <th className="px-5 py-3">BARANG</th>
                    <th className="px-4 py-3">PENGIRIM</th>
                    <th className="px-4 py-3">TIBA</th>
                    <th className="px-5 py-3">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-[13px]">
                  {recentItems.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => {
                        setSelectedItem(item);
                        setDrawerOpen(true);
                      }}
                      className="cursor-pointer hover:bg-[#F7F9FC] transition-colors"
                    >
                      <td className="px-5 py-3.5 font-semibold text-[#0F172A]">
                        {item.nama_barang}
                      </td>
                      <td className="px-4 py-3.5 text-[#64748B]">
                        {item.customer_phone
                          ? maskPhoneNumber(item.customer_phone)
                          : 'Input Manual (Admin)'}
                      </td>
                      <td className="px-4 py-3.5 text-[#64748B] whitespace-nowrap">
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
            <div className="divide-y divide-[#E2E8F0] md:hidden">
              {recentItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedItem(item);
                    setDrawerOpen(true);
                  }}
                  className="flex w-full flex-col gap-2 p-4 text-left hover:bg-[#F7F9FC]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[14px] font-semibold text-[#0F172A]">
                      {item.nama_barang}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[12px] text-[#64748B]">
                    <span>
                      {item.customer_phone
                        ? maskPhoneNumber(item.customer_phone)
                        : 'Input Manual'}
                    </span>
                    <span>{formatExactWIB(item.created_at)}</span>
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

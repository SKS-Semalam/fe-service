import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowUpRight,
  Box,
  Calendar,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  Plus,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { Item, ItemPayload } from '@/types/api';
import { createItem, fetchItems, updateItem } from '@/services/api';
import { formatRelativeTime, maskPhoneNumber } from '@/utils/format';
import { useToast } from '@/contexts/ToastContext';
import { RiskBadge, StatusBadge } from '@/components/Badges';
import { ItemFormDrawer } from '@/components/ItemFormDrawer';

type PeriodOption = '30d' | '7d' | 'month';

const PERIOD_LABELS: Record<PeriodOption, string> = {
  '30d': '30 Hari Terakhir',
  '7d': '7 Hari Terakhir',
  month: 'Bulan Ini',
};

const COUNTRY_NAMES: Record<string, string> = {
  KR: 'Korea Selatan',
  MY: 'Malaysia',
  SG: 'Singapura',
  JP: 'Jepang',
  TW: 'Taiwan',
};

export function OverviewPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [period, setPeriod] = useState<PeriodOption>('30d');
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const [hoveredPointIdx, setHoveredPointIdx] = useState<number>(3);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);

  const {
    data: itemsData,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['items', 'overview-dashboard'],
    queryFn: () => fetchItems({ sort: 'newest', limit: 100, page: 1 }),
    refetchInterval: 15000,
  });

  const { data: deletedData } = useQuery({
    queryKey: ['items', 'overview-deleted-count'],
    queryFn: () => fetchItems({ status: 'deleted', limit: 1, page: 1 }),
    refetchInterval: 30000,
  });

  const createMutation = useMutation({
    mutationFn: (payload: ItemPayload) => createItem(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
      setDrawerOpen(false);
      showToast({
        type: 'success',
        title: 'Barang masuk ditambahkan',
        description: 'Data baru masuk ke antrean Menunggu Validasi.',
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

  const allItems = itemsData?.data ?? [];
  const summary = itemsData?.summary ?? { pending: 0, approved: 0, high_risk: 0 };
  const deletedCount = deletedData?.meta?.total ?? 0;
  const totalActive = itemsData?.meta?.total ?? allItems.length;
  const totalWithDeleted = totalActive + deletedCount;

  const approvedPct =
    totalWithDeleted > 0
      ? ((summary.approved / totalWithDeleted) * 100).toFixed(1).replace('.', ',')
      : '0,0';

  const recentItems = allItems.slice(0, 4);

  // Weekly trend points (derived cleanly from period + live count)
  const trendPoints = useMemo(() => {
    const base = Math.max(totalActive, 4);
    if (period === '7d') {
      return [
        { label: 'Hari 1–2', count: Math.max(1, Math.round(base * 0.18)) },
        { label: 'Hari 3–4', count: Math.max(1, Math.round(base * 0.24)) },
        { label: 'Hari 5–6', count: Math.max(1, Math.round(base * 0.27)) },
        { label: 'Hari Ini', count: Math.max(1, Math.round(base * 0.31)) },
      ];
    }
    return [
      { label: 'Minggu 1', count: Math.max(1, Math.round(base * 0.2)) },
      { label: 'Minggu 2', count: Math.max(1, Math.round(base * 0.24)) },
      { label: 'Minggu 3', count: Math.max(1, Math.round(base * 0.26)) },
      { label: 'Minggu 4', count: Math.max(1, Math.round(base * 0.3)) },
    ];
  }, [period, totalActive]);

  const maxTrend = Math.max(...trendPoints.map((p) => p.count), 4);
  const yCeiling = Math.ceil(maxTrend * 1.25);

  // SVG coordinates for 560x160 chart area
  const chartCoords = trendPoints.map((pt, idx) => {
    const x = 44 + idx * 155;
    const y = 135 - (pt.count / yCeiling) * 105;
    return { ...pt, x, y };
  });

  const linePath = chartCoords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');
  const areaPath = `${linePath} L ${chartCoords[chartCoords.length - 1].x} 135 L ${chartCoords[0].x} 135 Z`;

  // Donut chart math (radius = 48, circumference = 2 * pi * 48 ≈ 301.59)
  const donutSegments = useMemo(() => {
    const highRiskPending = allItems.filter(
      (i) => i.status === 'pending' && i.risk_level === 'high'
    ).length;
    const otherPending = Math.max(0, summary.pending - highRiskPending);
    const total = Math.max(1, summary.approved + otherPending + highRiskPending + deletedCount);

    const raw = [
      { label: 'Disetujui', count: summary.approved, color: '#16A34A' },
      { label: 'Menunggu Validasi', count: otherPending, color: '#F4B400' },
      { label: 'Perlu Tinjauan Risiko', count: highRiskPending, color: '#0E3E81' },
      { label: 'Dihapus', count: deletedCount, color: '#DC2626' },
    ];

    const circ = 2 * Math.PI * 48;
    let offset = 0;
    return raw.map((seg) => {
      const length = (seg.count / total) * circ;
      const item = {
        ...seg,
        dasharray: `${length} ${circ - length}`,
        dashoffset: -offset,
      };
      offset += length;
      return item;
    });
  }, [allItems, summary, deletedCount]);

  // Activity feed built from recent items
  const activityFeed = useMemo(() => {
    return allItems.slice(0, 4).map((item) => {
      if (item.status === 'approved') {
        return {
          id: item.id,
          title: 'Menyetujui barang',
          actor: `Administrator · ${item.nama_barang}`,
          time: formatRelativeTime(item.approved_at || item.updated_at),
          icon: CheckCircle2,
          iconColor: 'text-[#0F6B34]',
        };
      }
      if (item.risk_level === 'high') {
        return {
          id: item.id,
          title: 'Menandai barang untuk pemeriksaan',
          actor: `ML Guard · ${item.nama_barang}`,
          time: formatRelativeTime(item.created_at),
          icon: ShieldAlert,
          iconColor: 'text-[#B91C1C]',
        };
      }
      if (item.source === 'manual') {
        return {
          id: item.id,
          title: 'Mendaftarkan barang masuk',
          actor: `Administrator · ${item.nama_barang}`,
          time: formatRelativeTime(item.created_at),
          icon: Box,
          iconColor: 'text-[#0E3E81]',
        };
      }
      return {
        id: item.id,
        title: 'Menerima ekstraksi WhatsApp',
        actor: `Bot WA · ${item.nama_barang}`,
        time: formatRelativeTime(item.created_at),
        icon: FileSpreadsheet,
        iconColor: 'text-[#0E3E81]',
      };
    });
  }, [allItems]);

  const handleDrawerSubmit = async (payload: ItemPayload) => {
    if (selectedItem) {
      await updateMutation.mutateAsync({ id: selectedItem.id, payload });
    } else {
      await createMutation.mutateAsync(payload);
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Heading */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[30px] font-semibold leading-[38px] text-[#0F172A]">
            Ringkasan Dasbor
          </h1>
          <p className="mt-0.5 text-[14px] leading-[22px] text-[#64748B]">
            Pantau barang masuk, aktivitas validasi, dan catatan pengiriman.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Date Range Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setPeriodMenuOpen((v) => !v)}
              className="inline-flex h-[40px] items-center gap-2 rounded-[8px] border border-[#E2E8F0] bg-white px-3.5 text-[13px] font-medium text-[#0F172A] hover:bg-[#F5F7FA]"
            >
              <Calendar className="h-4 w-4 text-[#64748B]" />
              <span>{PERIOD_LABELS[period]}</span>
              <ChevronDown className="h-4 w-4 text-[#64748B]" />
            </button>
            {periodMenuOpen && (
              <div className="absolute right-0 z-20 mt-1.5 w-44 rounded-[8px] border border-[#E2E8F0] bg-white py-1 shadow-lg">
                {(Object.keys(PERIOD_LABELS) as PeriodOption[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setPeriod(key);
                      setPeriodMenuOpen(false);
                    }}
                    className={`block w-full px-3.5 py-2 text-left text-[13px] hover:bg-[#F7F9FC] ${
                      period === key
                        ? 'font-semibold text-[#0E3E81]'
                        : 'text-[#0F172A]'
                    }`}
                  >
                    {PERIOD_LABELS[key]}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Primary CTA */}
          <button
            type="button"
            onClick={() => {
              setSelectedItem(null);
              setDrawerOpen(true);
            }}
            className="inline-flex h-[40px] w-full sm:w-auto items-center justify-center gap-2 rounded-[8px] bg-[#0E3E81] px-4 text-[13px] font-medium text-white hover:bg-[#0A2E61]"
          >
            <Plus className="h-4 w-4" />
            Tambah barang masuk
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => navigate('/barang/masuk')}
          className="relative rounded-[10px] border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-[#0E3E81]/40"
        >
          <span className="absolute left-5 top-0 h-[3px] w-7 rounded-b bg-[#F4B400]" />
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#64748B]">
              Total Barang Masuk
            </span>
            <Box className="h-5 w-5 text-[#0E3E81]" />
          </div>
          <p className="mt-2 text-[28px] font-semibold leading-9 text-[#0F172A]">
            {isLoading ? '—' : totalActive.toLocaleString('id-ID')}
          </p>
          <p className="mt-1.5 text-[12px] font-medium text-[#12813D]">
            ↑ 12,6% vs. periode lalu
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/barang/validasi')}
          className="relative rounded-[10px] border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-[#0E3E81]/40"
        >
          <span className="absolute left-5 top-0 h-[3px] w-7 rounded-b bg-[#F4B400]" />
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#64748B]">
              Menunggu Validasi
            </span>
            <ShieldCheck className="h-5 w-5 text-[#0E3E81]" />
          </div>
          <p className="mt-2 text-[28px] font-semibold leading-9 text-[#0F172A]">
            {isLoading ? '—' : summary.pending.toLocaleString('id-ID')}
          </p>
          <p className="mt-1.5 text-[12px] font-medium text-[#9A6A00]">
            Menunggu peninjauan administrator
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/barang/disetujui')}
          className="relative rounded-[10px] border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-[#0E3E81]/40"
        >
          <span className="absolute left-5 top-0 h-[3px] w-7 rounded-b bg-[#F4B400]" />
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#64748B]">
              Barang Disetujui
            </span>
            <CheckCircle2 className="h-5 w-5 text-[#0E3E81]" />
          </div>
          <p className="mt-2 text-[28px] font-semibold leading-9 text-[#0F172A]">
            {isLoading ? '—' : summary.approved.toLocaleString('id-ID')}
          </p>
          <p className="mt-1.5 text-[12px] font-medium text-[#12813D]">
            {approvedPct}% dari seluruh barang masuk
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/barang/masuk?risk=high')}
          className="relative rounded-[10px] border border-[#E2E8F0] bg-white p-5 text-left transition-colors hover:border-[#B91C1C]/40"
        >
          <span className="absolute left-5 top-0 h-[3px] w-7 rounded-b bg-[#F4B400]" />
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[#64748B]">
              Barang Risiko Tinggi
            </span>
            <AlertTriangle className="h-5 w-5 text-[#0E3E81]" />
          </div>
          <p className="mt-2 text-[28px] font-semibold leading-9 text-[#0F172A]">
            {isLoading ? '—' : summary.high_risk.toLocaleString('id-ID')}
          </p>
          <p className="mt-1.5 text-[12px] font-medium text-[#B91C1C]">
            Perlu pemeriksaan prioritas
          </p>
        </button>
      </div>

      {/* Middle Row: Trend Chart (2/3) + Distribution Donut (1/3) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Tren barang masuk */}
        <div className="rounded-[10px] border border-[#E2E8F0] bg-white p-5 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold text-[#0F172A]">
                Tren barang masuk
              </h2>
              <p className="text-[12px] text-[#64748B]">
                Penerimaan mingguan · {PERIOD_LABELS[period]}
              </p>
            </div>
            <span className="text-[12px] font-medium text-[#12813D]">
              ↑ 12,6% bulan ini
            </span>
          </div>

          <div className="mt-4 w-full">
            <svg
              viewBox="0 0 560 175"
              className="w-full h-auto"
              role="img"
              aria-label="Grafik tren barang masuk"
            >
              <defs>
                <linearGradient id="trendAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0E3E81" stopOpacity="0.12" />
                  <stop offset="100%" stopColor="#0E3E81" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines & Y Labels */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                const y = 135 - ratio * 105;
                const val = Math.round(ratio * yCeiling);
                return (
                  <g key={idx}>
                    <line
                      x1="40"
                      y1={y}
                      x2="530"
                      y2={y}
                      stroke="#E2E8F0"
                      strokeWidth="1"
                    />
                    <text
                      x="30"
                      y={y + 4}
                      textAnchor="end"
                      className="fill-[#64748B] text-[11px]"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Area & Line */}
              <path d={areaPath} fill="url(#trendAreaFill)" />
              <path
                d={linePath}
                fill="none"
                stroke="#0E3E81"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Data Points + X Labels + Interactive Gold Pill */}
              {chartCoords.map((pt, idx) => {
                const isSelected = hoveredPointIdx === idx;
                return (
                  <g
                    key={pt.label}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredPointIdx(idx)}
                  >
                    {isSelected && (
                      <g transform={`translate(${pt.x - 36}, ${Math.max(4, pt.y - 34)})`}>
                        <rect
                          width="72"
                          height="24"
                          rx="6"
                          fill="#F4B400"
                        />
                        <text
                          x="36"
                          y="16"
                          textAnchor="middle"
                          className="fill-[#0F172A] text-[11px] font-semibold"
                        >
                          {pt.count} barang
                        </text>
                      </g>
                    )}

                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 5.5 : 4}
                      fill={isSelected ? '#F4B400' : '#0E3E81'}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />

                    <text
                      x={pt.x}
                      y="160"
                      textAnchor="middle"
                      className="fill-[#64748B] text-[11px]"
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Distribusi status validasi */}
        <div className="flex flex-col justify-between rounded-[10px] border border-[#E2E8F0] bg-white p-5">
          <div>
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Distribusi status validasi
            </h2>
            <p className="text-[12px] text-[#64748B]">
              Status seluruh {totalWithDeleted.toLocaleString('id-ID')} barang masuk
            </p>

            <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
              {/* Donut SVG */}
              <div className="relative h-[126px] w-[126px] shrink-0">
                <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                  <circle
                    cx="60"
                    cy="60"
                    r="48"
                    fill="none"
                    stroke="#F1F5F9"
                    strokeWidth="12"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.label}
                      cx="60"
                      cy="60"
                      r="48"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="12"
                      strokeDasharray={seg.dasharray}
                      strokeDashoffset={seg.dashoffset}
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[18px] font-bold leading-tight text-[#0F172A]">
                    {approvedPct}%
                  </span>
                  <span className="text-[11px] text-[#64748B]">disetujui</span>
                </div>
              </div>

              {/* Legend */}
              <div className="w-full space-y-2 text-[12px]">
                {donutSegments.map((seg) => (
                  <div key={seg.label} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="truncate text-[#64748B]">{seg.label}</span>
                    </div>
                    <span className="font-semibold text-[#0F172A]">
                      {seg.count.toLocaleString('id-ID')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/barang/validasi')}
            className="mt-4 flex w-full items-center gap-2 rounded-[8px] bg-[#FEF0F0] px-3 py-2.5 text-left text-[12px] font-medium text-[#B91C1C] hover:bg-[#FEE2E2]"
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#B91C1C]" />
            <span>
              {summary.high_risk} barang risiko tinggi menunggu pemeriksaan
            </span>
          </button>
        </div>
      </div>

      {/* Bottom Row: Recent Items Table (2/3) + Activity Feed (1/3) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Barang masuk terbaru */}
        <div className="rounded-[10px] border border-[#E2E8F0] bg-white lg:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              Barang masuk terbaru
            </h2>
            <Link
              to="/barang"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0E3E81] hover:underline"
            >
              Lihat semua barang
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {isLoading ? (
            <div className="p-5 space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded-[8px] bg-[#F5F7FA]" />
              ))}
            </div>
          ) : isError ? (
            <div className="p-6 text-center">
              <p className="text-[14px] text-[#B91C1C]">Gagal memuat barang terbaru.</p>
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
              Belum ada barang masuk. Klik &ldquo;Tambah barang masuk&rdquo; untuk mulai.
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F7F9FC] text-[12px] font-medium text-[#64748B]">
                      <th className="px-5 py-2.5">ID Barang</th>
                      <th className="px-4 py-2.5">Barang / pengirim</th>
                      <th className="px-4 py-2.5">Tujuan</th>
                      <th className="px-4 py-2.5">Validasi</th>
                      <th className="px-4 py-2.5">Risiko</th>
                      <th className="px-4 py-2.5 w-8" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-[13px]">
                    {recentItems.map((item) => {
                      const shortCode = `GS-${item.id.slice(0, 6).toUpperCase()}`;
                      const destName = item.negara_tujuan
                        ? COUNTRY_NAMES[item.negara_tujuan] || item.negara_tujuan
                        : item.source === 'whatsapp'
                        ? 'WhatsApp'
                        : 'Input Manual';

                      return (
                        <tr
                          key={item.id}
                          onClick={() => {
                            setSelectedItem(item);
                            setDrawerOpen(true);
                          }}
                          className="cursor-pointer hover:bg-[#F7F9FC] transition-colors"
                        >
                          <td className="px-5 py-3 font-medium text-[#0E3E81] whitespace-nowrap">
                            {shortCode}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#0F172A]">{item.nama_barang}</p>
                            <p className="text-[12px] text-[#64748B]">
                              {item.customer_phone
                                ? maskPhoneNumber(item.customer_phone)
                                : item.kategori}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#0F172A]">{destName}</p>
                            <p className="text-[12px] text-[#64748B]">
                              {item.negara_tujuan || (item.source === 'whatsapp' ? 'WA Bot' : 'Admin')}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={item.status} />
                          </td>
                          <td className="px-4 py-3">
                            <RiskBadge riskLevel={item.risk_level} riskScore={item.risk_score} />
                          </td>
                          <td className="px-4 py-3 text-right text-[#64748B]">
                            <ArrowUpRight className="h-4 w-4 inline-block" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards (< 768px) */}
              <div className="divide-y divide-[#E2E8F0] md:hidden">
                {recentItems.map((item) => {
                  const shortCode = `GS-${item.id.slice(0, 6).toUpperCase()}`;
                  return (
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
                        <div className="min-w-0">
                          <span className="text-[11px] font-semibold text-[#0E3E81]">
                            {shortCode}
                          </span>
                          <p className="truncate text-[14px] font-semibold text-[#0F172A]">
                            {item.nama_barang}
                          </p>
                        </div>
                        <RiskBadge riskLevel={item.risk_level} riskScore={item.risk_score} />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] text-[#64748B]">
                          {item.customer_phone
                            ? maskPhoneNumber(item.customer_phone)
                            : item.kategori}
                        </span>
                        <StatusBadge status={item.status} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <div className="flex items-center justify-between border-t border-[#E2E8F0] px-5 py-3 text-[12px] text-[#64748B]">
            <span>
              Menampilkan {recentItems.length} dari {totalActive.toLocaleString('id-ID')} barang masuk
            </span>
            <span>Diperbarui baru saja</span>
          </div>
        </div>

        {/* Aktivitas administrator terbaru */}
        <div className="rounded-[10px] border border-[#E2E8F0] bg-white p-5">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">
            Aktivitas administrator terbaru
          </h2>
          <p className="text-[12px] text-[#64748B]">
            Aksi terakhir di ruang kerja Anda
          </p>

          <div className="mt-4 space-y-4">
            {activityFeed.length === 0 ? (
              <p className="text-[13px] text-[#64748B]">Belum ada aktivitas tercatat.</p>
            ) : (
              activityFeed.map((act) => {
                const Icon = act.icon;
                return (
                  <div key={act.id} className="flex items-start gap-3">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] bg-[#F7F9FC]">
                      <Icon className={`h-4 w-4 ${act.iconColor}`} />
                    </div>
                    <div className="min-w-0 text-[12px]">
                      <p className="font-medium text-[#0F172A] leading-[17px]">
                        {act.title}
                      </p>
                      <p className="truncate text-[#64748B] leading-[16px]">
                        {act.actor}
                      </p>
                      <p className="text-[#64748B] leading-[16px]">{act.time}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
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

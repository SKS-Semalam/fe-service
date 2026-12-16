import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Box,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileSpreadsheet,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import type { Item, ItemPayload } from '@/types/api';
import { createItem, fetchAllItems, fetchItems, updateItem } from '@/services/api';
import { COUNTRY_NAME_MAP } from '@/schemas/itemSchema';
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

function buildSparklineSeries(items: Item[], predicate: (item: Item) => boolean): number[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const msPerDay = 24 * 60 * 60 * 1000;
  const buckets = [0, 0, 0, 0, 0, 0, 0];

  for (const item of items) {
    if (!predicate(item)) continue;
    const dt = new Date(item.created_at);
    if (Number.isNaN(dt.getTime())) continue;
    const itemDay = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
    const diffDays = Math.floor((startOfToday - itemDay) / msPerDay);
    if (diffDays >= 0 && diffDays < 7) {
      buckets[6 - diffDays] += 1;
    }
  }
  return buckets;
}

function KpiSparkline({
  id,
  values,
  stroke,
}: {
  id: string;
  values: number[];
  stroke: string;
}) {
  const width = 240;
  const height = 38;
  const maxVal = Math.max(...values, 1);
  const allZero = values.every((v) => v === 0);

  const coords = values.map((v, idx) => {
    const x = (idx / Math.max(1, values.length - 1)) * width;
    const y = allZero ? height - 8 : height - 6 - (v / maxVal) * (height - 14);
    return { x, y };
  });

  const linePath = coords.reduce((acc, pt, idx, arr) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`;
    const prev = arr[idx - 1];
    const midX = (prev.x + pt.x) / 2;
    return `${acc} C ${midX} ${prev.y}, ${midX} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;
  const gradId = `kpi-spark-${id}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="block h-9 w-full"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.18" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function OverviewPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [period, setPeriod] = useState<PeriodOption>('30d');
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);
  const [hoveredPointIdx, setHoveredPointIdx] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const periodMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!periodMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPeriodMenuOpen(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (periodMenuRef.current && !periodMenuRef.current.contains(e.target as Node)) {
        setPeriodMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [periodMenuOpen]);

  const {
    data: itemsData,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['items', 'overview-dashboard'],
    queryFn: () => fetchAllItems({ sort: 'newest' }),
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

  // Real trend points grouped from items' created_at timestamps
  const trendPoints = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const msPerDay = 24 * 60 * 60 * 1000;

    if (period === '7d') {
      const buckets = [
        { label: 'Hari 1–2', count: 0 },
        { label: 'Hari 3–4', count: 0 },
        { label: 'Hari 5–6', count: 0 },
        { label: 'Hari Ini', count: 0 },
      ];
      for (const item of allItems) {
        const dt = new Date(item.created_at);
        if (Number.isNaN(dt.getTime())) continue;
        const itemDay = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
        const diffDays = Math.floor((startOfToday - itemDay) / msPerDay);
        if (diffDays === 0) buckets[3].count += 1;
        else if (diffDays >= 1 && diffDays <= 2) buckets[2].count += 1;
        else if (diffDays >= 3 && diffDays <= 4) buckets[1].count += 1;
        else if (diffDays >= 5 && diffDays <= 6) buckets[0].count += 1;
      }
      return buckets;
    }

    const buckets = [
      { label: 'Minggu 1', count: 0 },
      { label: 'Minggu 2', count: 0 },
      { label: 'Minggu 3', count: 0 },
      { label: 'Minggu 4', count: 0 },
    ];

    for (const item of allItems) {
      const dt = new Date(item.created_at);
      if (Number.isNaN(dt.getTime())) continue;

      if (period === 'month') {
        if (dt.getFullYear() !== now.getFullYear() || dt.getMonth() !== now.getMonth()) {
          continue;
        }
        const dayOfMonth = dt.getDate();
        if (dayOfMonth <= 7) buckets[0].count += 1;
        else if (dayOfMonth <= 14) buckets[1].count += 1;
        else if (dayOfMonth <= 21) buckets[2].count += 1;
        else buckets[3].count += 1;
      } else {
        const itemDay = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
        const diffDays = Math.floor((startOfToday - itemDay) / msPerDay);
        if (diffDays < 0 || diffDays > 29) continue;
        if (diffDays <= 7) buckets[3].count += 1;
        else if (diffDays <= 14) buckets[2].count += 1;
        else if (diffDays <= 21) buckets[1].count += 1;
        else buckets[0].count += 1;
      }
    }

    return buckets;
  }, [period, allItems]);

  const maxTrend = Math.max(...trendPoints.map((p) => p.count), 4);
  const yCeiling = Math.ceil(maxTrend * 1.25);

  // SVG coordinates for 560x160 chart area
  const chartCoords = trendPoints.map((pt, idx) => {
    const x = 44 + idx * 155;
    const y = 135 - (pt.count / yCeiling) * 105;
    return { ...pt, x, y };
  });

  // Smooth horizontal cubic bezier path so flat segments transition naturally
  const linePath = chartCoords.reduce((acc, pt, idx, arr) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`;
    const prev = arr[idx - 1];
    const midX = (prev.x + pt.x) / 2;
    return `${acc} C ${midX} ${prev.y}, ${midX} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');
  const areaPath = `${linePath} L ${chartCoords[chartCoords.length - 1].x} 135 L ${chartCoords[0].x} 135 Z`;

  // Donut chart math (radius = 48, circumference = 2 * pi * 48 ≈ 301.59)
  const donutSegments = useMemo(() => {
    const highRiskPending = allItems.filter(
      (i) => i.status === 'pending' && i.risk_level === 'high'
    ).length;
    const otherPending = Math.max(0, summary.pending - highRiskPending);
    const total = Math.max(1, summary.approved + otherPending + highRiskPending + deletedCount);

    const raw = [
      { label: 'Disetujui', count: summary.approved, color: '#16A34A', to: '/barang/disetujui' },
      { label: 'Menunggu Validasi', count: otherPending, color: '#F4B400', to: '/barang/validasi' },
      { label: 'Perlu Tinjauan Risiko', count: highRiskPending, color: '#0E3E81', to: '/barang/masuk?risk=high' },
      { label: 'Dihapus', count: deletedCount, color: '#DC2626', to: '/barang/masuk?status=deleted' },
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

  const todayFormatted = useMemo(
    () =>
      new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date()),
    []
  );

  const kpiCards = useMemo(
    () => [
      {
        id: 'total',
        label: 'Total barang masuk',
        value: totalActive,
        badge: totalWithDeleted.toLocaleString('id-ID'),
        badgeBg: 'bg-[#EEF4FF] text-[#0E3E81]',
        helper: 'total tercatat',
        to: '/barang/masuk',
        hoverBorder: 'hover:border-[#0E3E81]/35',
        icon: Box,
        iconBg: 'bg-[#EEF4FF]',
        iconColor: 'text-[#0E3E81]',
        stroke: '#0E3E81',
        sparkline: buildSparklineSeries(allItems, () => true),
      },
      {
        id: 'pending',
        label: 'Menunggu validasi',
        value: summary.pending,
        badge: 'Antrean',
        badgeBg: 'bg-[#FFF7DC] text-[#855E00]',
        helper: 'perlu tinjauan admin',
        to: '/barang/validasi',
        hoverBorder: 'hover:border-[#F4B400]/50',
        icon: Clock,
        iconBg: 'bg-[#FFF7DC]',
        iconColor: 'text-[#9A6A00]',
        stroke: '#D99B00',
        sparkline: buildSparklineSeries(allItems, (i) => i.status === 'pending'),
      },
      {
        id: 'approved',
        label: 'Barang disetujui',
        value: summary.approved,
        badge: `${approvedPct}%`,
        badgeBg: 'bg-[#EAF8EF] text-[#0F6B34]',
        helper: 'dari total tercatat',
        to: '/barang/disetujui',
        hoverBorder: 'hover:border-[#16A34A]/35',
        icon: CheckCircle2,
        iconBg: 'bg-[#EAF8EF]',
        iconColor: 'text-[#0F6B34]',
        stroke: '#16A34A',
        sparkline: buildSparklineSeries(allItems, (i) => i.status === 'approved'),
      },
      {
        id: 'risk',
        label: 'Barang risiko tinggi',
        value: summary.high_risk,
        badge: 'Prioritas',
        badgeBg: 'bg-[#FEF0F0] text-[#DC2626]',
        helper: 'perlu pemeriksaan',
        to: '/barang/masuk?risk=high',
        hoverBorder: 'hover:border-[#DC2626]/35',
        icon: ShieldAlert,
        iconBg: 'bg-[#FEF0F0]',
        iconColor: 'text-[#DC2626]',
        stroke: '#DC2626',
        sparkline: buildSparklineSeries(allItems, (i) => i.risk_level === 'high'),
      },
    ],
    [allItems, approvedPct, summary.approved, summary.high_risk, summary.pending, totalActive, totalWithDeleted]
  );

  const handleDrawerSubmit = async (payload: ItemPayload) => {
    if (selectedItem) {
      await updateMutation.mutateAsync({ id: selectedItem.id, payload });
    } else {
      await createMutation.mutateAsync(payload);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[26px] font-bold leading-8 tracking-[-0.02em] text-[#111827]">
            Ringkasan Dasbor
          </h1>
          <p className="mt-1 text-[13.5px] leading-5 text-[#6B7487]">
            Selamat datang kembali. Pantau barang masuk, aktivitas validasi, dan catatan pengiriman.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="hidden xl:inline-block mr-1 text-[12.5px] font-medium text-[#6B7487]">
            {todayFormatted}
          </span>

          {/* Date Range Selector */}
          <div className="relative" ref={periodMenuRef}>
            <button
              type="button"
              onClick={() => setPeriodMenuOpen((v) => !v)}
              className="inline-flex h-9 items-center gap-2 rounded-[8px] border border-[#111827]/[0.10] bg-white px-3 text-[13px] font-medium text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.03)] transition-colors duration-150 ease-unslop hover:bg-[#F5F7FA]"
            >
              <Calendar className="h-3.5 w-3.5 text-[#6B7487]" strokeWidth={1.75} />
              <span>{PERIOD_LABELS[period]}</span>
              <ChevronDown className="h-3.5 w-3.5 text-[#6B7487]" strokeWidth={1.75} />
            </button>
            {periodMenuOpen && (
              <div className="absolute right-0 z-20 mt-1.5 w-44 rounded-[10px] border border-[#111827]/[0.08] bg-white py-1 shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
                {(Object.keys(PERIOD_LABELS) as PeriodOption[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setPeriod(key);
                      setPeriodMenuOpen(false);
                    }}
                    className={`block w-full px-3.5 py-2 text-left text-[13px] transition-colors duration-150 ease-unslop hover:bg-[#F5F7FA] ${
                      period === key
                        ? 'font-medium text-[#0E3E81]'
                        : 'text-[#111827]'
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
            className="inline-flex h-9 w-full sm:w-auto items-center justify-center gap-1.5 rounded-[8px] bg-[#0E3E81] px-3.5 text-[13px] font-medium text-white shadow-[0_1px_2px_rgba(14,62,129,0.20)] transition-all duration-150 ease-unslop hover:bg-[#0A2E61] active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            Tambah barang masuk
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => navigate(card.to)}
              className={`group flex flex-col justify-between overflow-hidden rounded-xl border border-[#111827]/[0.08] bg-white text-left shadow-[0_1px_2px_rgba(17,24,39,0.03)] transition-all duration-150 ease-unslop hover:shadow-[0_4px_12px_rgba(17,24,39,0.05)] ${card.hoverBorder}`}
            >
              <div className="flex w-full items-start justify-between gap-3 p-5 pb-2">
                <div className="min-w-0">
                  <span className="block text-[13px] font-medium text-[#6B7487]">
                    {card.label}
                  </span>
                  <p className="mt-2 text-[28px] font-bold leading-none tracking-[-0.025em] tabular-nums text-[#111827]">
                    {isLoading ? (
                      <span className="inline-block h-7 w-16 animate-pulse rounded-md bg-[#ECEFF4]" />
                    ) : (
                      card.value.toLocaleString('id-ID')
                    )}
                  </p>
                  <div className="mt-2.5 flex items-center gap-1.5 text-[12px]">
                    <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${card.badgeBg}`}>
                      {card.badge}
                    </span>
                    <span className="truncate text-[#6B7487]">{card.helper}</span>
                  </div>
                </div>

                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-150 ease-unslop group-hover:scale-105 ${card.iconBg} ${card.iconColor}`}
                >
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </div>
              </div>

              <KpiSparkline id={card.id} values={card.sparkline} stroke={card.stroke} />
            </button>
          );
        })}
      </div>

      {/* Middle Row: Trend Chart (2/3) + Distribution Donut (1/3) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Tren barang masuk */}
        <div className="rounded-xl border border-[#111827]/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.03)] lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#111827]">
                Tren barang masuk
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#6B7487]">
                Penerimaan berkala · {PERIOD_LABELS[period]}
              </p>
            </div>
            <span className="rounded-md bg-[#F5F7FA] px-2.5 py-1 text-[12px] font-medium tabular-nums text-[#4B5565]">
              {trendPoints.reduce((acc, p) => acc + p.count, 0).toLocaleString('id-ID')} barang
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
                  <stop offset="0%" stopColor="#0E3E81" stopOpacity="0.10" />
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
                      stroke="rgba(17,24,39,0.08)"
                      strokeWidth="1"
                    />
                    <text
                      x="30"
                      y={y + 4}
                      textAnchor="end"
                      className="fill-[#6B7487] text-[11px] tabular-nums"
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
                strokeWidth="2"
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
                    onMouseLeave={() => setHoveredPointIdx(null)}
                  >
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={18}
                      fill="transparent"
                    />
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
                          className="fill-[#111827] text-[11.5px] font-semibold tabular-nums"
                        >
                          {pt.count} barang
                        </text>
                      </g>
                    )}

                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 5 : 3.5}
                      fill={isSelected ? '#F4B400' : '#0E3E81'}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />

                    <text
                      x={pt.x}
                      y="160"
                      textAnchor="middle"
                      className="fill-[#6B7487] text-[11px] font-medium"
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
        <div className="flex flex-col justify-between rounded-xl border border-[#111827]/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.03)]">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#111827]">
              Distribusi status validasi
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#6B7487]">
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
                    stroke="#ECEFF4"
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
                  <span className="text-[18px] font-bold leading-tight tracking-[-0.02em] tabular-nums text-[#111827]">
                    {approvedPct}%
                  </span>
                  <span className="text-[11px] text-[#6B7487]">disetujui</span>
                </div>
              </div>

              {/* Legend */}
              <div className="w-full space-y-1 text-[12px]">
                {donutSegments.map((seg) => (
                  <button
                    key={seg.label}
                    type="button"
                    onClick={() => navigate(seg.to)}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left transition-colors duration-150 ease-unslop hover:bg-[#F5F7FA]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="truncate text-[#4B5565]">{seg.label}</span>
                    </div>
                    <span className="font-semibold tabular-nums text-[#111827]">
                      {seg.count.toLocaleString('id-ID')}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/barang/validasi')}
            className="mt-4 flex w-full items-center gap-2 rounded-[8px] bg-[#FEF0F0] px-3 py-2.5 text-left text-[12px] font-medium text-[#DC2626] transition-colors duration-150 ease-unslop hover:bg-[#FEE2E2]"
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#DC2626]" />
            <span className="tabular-nums">
              {summary.high_risk} barang risiko tinggi menunggu pemeriksaan
            </span>
          </button>
        </div>
      </div>

      {/* Bottom Row: Recent Items Table (2/3) + Activity Feed (1/3) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Barang masuk terbaru */}
        <div className="rounded-xl border border-[#111827]/[0.08] bg-white shadow-[0_1px_2px_rgba(17,24,39,0.03)] lg:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#111827]/[0.08] px-5 py-4">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#111827]">
              Barang masuk terbaru
            </h2>
            <Link
              to="/barang"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0E3E81] hover:underline"
            >
              Lihat semua barang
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
              <p className="text-[14px] text-[#DC2626]">Gagal memuat barang terbaru</p>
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
              Belum ada barang masuk. Klik &ldquo;Tambah barang masuk&rdquo; untuk mulai.
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#111827]/[0.08] bg-[#F5F7FA] text-[12px] font-medium text-[#6B7487]">
                      <th className="px-5 py-2.5">ID barang</th>
                      <th className="px-4 py-2.5">Barang / pengirim</th>
                      <th className="px-4 py-2.5">Tujuan</th>
                      <th className="px-4 py-2.5">Validasi</th>
                      <th className="px-4 py-2.5">Risiko</th>
                      <th className="px-4 py-2.5 w-8" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#111827]/[0.08] text-[13px]">
                    {recentItems.map((item) => {
                      const shortCode = `GS-${item.id.slice(0, 6).toUpperCase()}`;
                      const destName = item.negara_tujuan
                        ? COUNTRY_NAME_MAP[item.negara_tujuan] || item.negara_tujuan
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
                          className="cursor-pointer transition-colors duration-150 ease-unslop hover:bg-[#F5F7FA]"
                        >
                          <td className="px-5 py-3 text-[12px] font-semibold tabular-nums text-[#0E3E81] whitespace-nowrap">
                            {shortCode}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#111827]">{item.nama_barang}</p>
                            <p className="text-[12px] text-[#6B7487]">
                              {item.customer_phone
                                ? maskPhoneNumber(item.customer_phone)
                                : item.kategori}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#111827]">{destName}</p>
                            <p className="text-[12px] text-[#6B7487]">
                              {item.negara_tujuan || (item.source === 'whatsapp' ? 'WA Bot' : 'Admin')}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={item.status} />
                          </td>
                          <td className="px-4 py-3">
                            <RiskBadge riskLevel={item.risk_level} riskScore={item.risk_score} />
                          </td>
                          <td className="px-4 py-3 text-right text-[#6B7487]">
                            <ArrowUpRight className="h-4 w-4 inline-block" strokeWidth={1.5} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards (< 768px) */}
              <div className="divide-y divide-[#111827]/[0.08] md:hidden">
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
                      className="flex w-full flex-col gap-2 p-4 text-left transition-colors duration-150 ease-unslop hover:bg-[#F5F7FA]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[11px] font-semibold tabular-nums text-[#0E3E81]">
                            {shortCode}
                          </span>
                          <p className="truncate text-[14px] font-medium text-[#111827]">
                            {item.nama_barang}
                          </p>
                        </div>
                        <RiskBadge riskLevel={item.risk_level} riskScore={item.risk_score} />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] text-[#6B7487]">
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

          <div className="flex items-center justify-between border-t border-[#111827]/[0.08] px-5 py-3 text-[12px] text-[#6B7487]">
            <span className="tabular-nums">
              Menampilkan {recentItems.length} dari {totalActive.toLocaleString('id-ID')} barang masuk
            </span>
            <span>Diperbarui baru saja</span>
          </div>
        </div>

        {/* Aktivitas administrator terbaru */}
        <div className="rounded-xl border border-[#111827]/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.03)]">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[#111827]">
            Aktivitas administrator terbaru
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[#6B7487]">
            Aksi terakhir di ruang kerja Anda
          </p>

          <div className="mt-4 space-y-4">
            {activityFeed.length === 0 ? (
              <p className="text-[13px] text-[#6B7487]">Belum ada aktivitas tercatat</p>
            ) : (
              activityFeed.map((act) => {
                const Icon = act.icon;
                return (
                  <div key={act.id} className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#F5F7FA]">
                      <Icon className={`h-4 w-4 ${act.iconColor}`} strokeWidth={1.5} />
                    </div>
                    <div className="min-w-0 text-[12px]">
                      <p className="font-medium text-[#111827] leading-4">
                        {act.title}
                      </p>
                      <p className="mt-0.5 truncate text-[#4B5565] leading-4">
                        {act.actor}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[#6B7487] leading-4">{act.time}</p>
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

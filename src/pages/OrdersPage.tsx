import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  ClipboardList,
  Download,
  Eye,
  FolderOpen,
  Loader2,
  MessageSquareText,
  Package,
  PenLine,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type { CreateOrderPayload, Order, OrderStatus, UpdateOrderPayload } from '@/types/api';
import {
  createOrder,
  exportManifest,
  fetchOrderById,
  fetchOrders,
  updateOrder,
} from '@/services/api';
import { formatExactWIB, formatIDR, maskPhoneNumber } from '@/utils/format';
import { useToast } from '@/contexts/ToastContext';
import { RiskBadge, StatusBadge } from '@/components/Badges';

export function OrdersPage() {
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [exportingOrderId, setExportingOrderId] = useState<string | null>(null);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [newOrderForm, setNewOrderForm] = useState({
    hawb: '',
    package_ref: '',
    status: 'open' as 'open' | 'closed',
    consignee_name: '',
    consignee_phone: '',
    consignee_address: '',
    pccc: '',
    gross_weight_kg: '',
    notes: '',
  });

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['orders', { status: statusFilter || undefined, q: searchInput.trim() || undefined, page, limit: 20 }],
    queryFn: () =>
      fetchOrders({
        status: (statusFilter as OrderStatus) || undefined,
        q: searchInput.trim() || undefined,
        page,
        limit: 20,
      }),
    refetchInterval: 20000,
  });

  const { data: orderDetailRes, isLoading: isDetailLoading } = useQuery({
    queryKey: ['order', selectedOrderId],
    queryFn: () => fetchOrderById(selectedOrderId!),
    enabled: Boolean(selectedOrderId),
  });

  const resetOrderForm = () => {
    setNewOrderForm({
      hawb: '',
      package_ref: '',
      status: 'open',
      consignee_name: '',
      consignee_phone: '',
      consignee_address: '',
      pccc: '',
      gross_weight_kg: '',
      notes: '',
    });
  };

  const openCreateModal = () => {
    setEditingOrder(null);
    resetOrderForm();
    setOrderModalOpen(true);
  };

  const openEditModal = (order: Order) => {
    setEditingOrder(order);
    setNewOrderForm({
      hawb: order.hawb ?? '',
      package_ref: order.package_ref ?? '',
      status: order.status === 'closed' ? 'closed' : 'open',
      consignee_name: order.consignee_name ?? '',
      consignee_phone: order.consignee_phone ?? '',
      consignee_address: order.consignee_address ?? '',
      pccc: order.pccc ?? '',
      gross_weight_kg:
        order.gross_weight_kg !== null && order.gross_weight_kg !== undefined
          ? String(order.gross_weight_kg)
          : '',
      notes: order.notes ?? '',
    });
    setOrderModalOpen(true);
  };

  const createOrderMutation = useMutation({
    mutationFn: (payload: CreateOrderPayload) => createOrder(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      setOrderModalOpen(false);
      setEditingOrder(null);
      resetOrderForm();
      showToast({
        type: 'success',
        title: 'Order baru dibuat',
        description: `Order ${res.data.hawb || res.data.package_ref || res.data.id.slice(0, 8)} siap menerima barang.`,
      });
    },
    onError: (err) => {
      showToast({
        type: 'error',
        title: 'Gagal membuat order',
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    },
  });

  const updateOrderMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateOrderPayload }) =>
      updateOrder(id, payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', res.data.id] });
      setOrderModalOpen(false);
      setEditingOrder(null);
      resetOrderForm();
      showToast({
        type: 'success',
        title: 'Order diperbarui',
        description: `Data order ${res.data.hawb || res.data.package_ref || res.data.id.slice(0, 8)} berhasil disimpan.`,
      });
    },
    onError: (err) => {
      showToast({
        type: 'error',
        title: 'Gagal memperbarui order',
        description: err instanceof Error ? err.message : 'Terjadi kesalahan.',
      });
    },
  });

  const handleOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const weight = newOrderForm.gross_weight_kg.trim();
    const payload: CreateOrderPayload = {
      hawb: newOrderForm.hawb.trim() || null,
      package_ref: newOrderForm.package_ref.trim() || null,
      status: newOrderForm.status,
      consignee_name: newOrderForm.consignee_name.trim() || null,
      consignee_phone: newOrderForm.consignee_phone.trim() || null,
      consignee_address: newOrderForm.consignee_address.trim() || null,
      pccc: newOrderForm.pccc.trim() ? newOrderForm.pccc.trim().toUpperCase() : null,
      gross_weight_kg: weight ? Number(weight) : null,
      notes: newOrderForm.notes.trim() || null,
    };

    if (editingOrder) {
      updateOrderMutation.mutate({ id: editingOrder.id, payload });
    } else {
      createOrderMutation.mutate(payload);
    }
  };

  const orders = data?.data ?? [];
  const meta = data?.meta ?? { page: 1, limit: 20, total: 0, total_pages: 0 };
  const selectedOrder: Order | null = orderDetailRes?.data ?? null;
  const isSavingOrder = createOrderMutation.isPending || updateOrderMutation.isPending;

  useEffect(() => {
    if (!selectedOrderId && !orderModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (orderModalOpen && !isSavingOrder) {
        setOrderModalOpen(false);
      } else if (selectedOrderId) {
        setSelectedOrderId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedOrderId, orderModalOpen, isSavingOrder]);

  const orderKpis = useMemo(() => {
    const openCount = orders.filter((o) => o.status === 'open').length;
    const closedCount = orders.filter((o) => o.status === 'closed').length;
    const totalValue = orders.reduce((acc, o) => acc + (o.total_declared_value || 0), 0);
    return [
      {
        label: 'Total order',
        value: meta.total.toLocaleString('id-ID'),
        helper: `${orders.length} tampil di halaman ini`,
        icon: ClipboardList,
        iconBg: 'bg-[#EEF4FF]',
        iconColor: 'text-[#0E3E81]',
      },
      {
        label: 'Order open',
        value: openCount.toLocaleString('id-ID'),
        helper: 'Aktif menerima barang',
        icon: FolderOpen,
        iconBg: 'bg-[#FFF7DC]',
        iconColor: 'text-[#9A6A00]',
      },
      {
        label: 'Order closed',
        value: closedCount.toLocaleString('id-ID'),
        helper: 'Selesai diproses',
        icon: CheckCircle2,
        iconBg: 'bg-[#EAF8EF]',
        iconColor: 'text-[#0F6B34]',
      },
      {
        label: 'Nilai deklarasi',
        value: formatIDR(totalValue),
        helper: 'Akumulasi halaman ini',
        icon: Banknote,
        iconBg: 'bg-[#F5F7FA]',
        iconColor: 'text-[#4B5565]',
      },
    ];
  }, [orders, meta.total]);

  const handleExportOrder = async (orderId: string) => {
    setExportingOrderId(orderId);
    try {
      const { blob, filename } = await exportManifest({
        format: 'xlsx',
        template: 'customs',
        order_id: orderId,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast({
        type: 'success',
        title: 'Manifes order diunduh',
        description: `File ${filename} berhasil dibuat.`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Ekspor order gagal',
        description: err instanceof Error ? err.message : 'Pastikan ada barang Disetujui di order ini.',
      });
    } finally {
      setExportingOrderId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[24px] sm:text-[26px] font-bold leading-8 tracking-[-0.02em] text-[#111827]">
            Daftar Order
          </h1>
          <p className="mt-1 text-[13.5px] leading-5 text-[#6B7487]">
            Pantau order pengiriman, data penerima (Consignee/PCCC), dan barang di dalamnya.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex h-10 items-center gap-2 rounded-[8px] border border-[#111827]/[0.08] bg-white px-4 text-[13px] font-medium text-[#111827] hover:bg-[#F5F7FA] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            Muat ulang
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-[#0E3E81] px-4 text-[13px] font-medium text-white hover:bg-[#0A2E61]"
          >
            <Plus className="h-4 w-4" />
            Buat Order
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {orderKpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-[#111827]/[0.08] bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.03)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#6B7487]">{kpi.label}</p>
                  <p className="mt-2 truncate text-[24px] sm:text-[26px] font-bold leading-none tracking-[-0.025em] tabular-nums text-[#111827]">
                    {isLoading ? (
                      <span className="inline-block h-7 w-16 animate-pulse rounded-md bg-[#ECEFF4]" />
                    ) : (
                      kpi.value
                    )}
                  </p>
                  <p className="mt-2.5 text-[12px] text-[#6B7487]">{kpi.helper}</p>
                </div>
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${kpi.iconBg} ${kpi.iconColor}`}>
                  <Icon className="h-5 w-5" strokeWidth={1.75} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#111827]/[0.08] bg-white p-4 shadow-[0_1px_2px_rgba(17,24,39,0.03)] sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7487]" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Cari HAWB, nama penerima, atau ringkasan barang…"
            className="h-10 w-full rounded-[8px] border border-[#111827]/[0.08] bg-[#F7F9FC] pl-9 pr-3 text-[13px] text-[#111827] focus:border-[#0E3E81] focus:bg-white focus:outline-none"
          />
        </div>

        <div
          role="tablist"
          aria-label="Filter status order"
          className="inline-flex h-10 items-center gap-1 rounded-[8px] border border-[#111827]/[0.08] bg-[#F5F7FA] p-1"
        >
          {[
            { value: '', label: 'Semua' },
            { value: 'open', label: 'Open' },
            { value: 'closed', label: 'Closed' },
          ].map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                className={`h-8 rounded-[6px] px-3 text-[12.5px] font-medium transition-colors ${
                  active
                    ? 'bg-white text-[#0E3E81] shadow-[0_1px_2px_rgba(17,24,39,0.06)]'
                    : 'text-[#6B7487] hover:text-[#111827]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders List */}
      <div className="overflow-hidden rounded-xl border border-[#111827]/[0.08] bg-white shadow-[0_1px_2px_rgba(17,24,39,0.03)]">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-[8px] bg-[#ECEFF4]" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-8 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-[#B91C1C]" />
            <p className="mt-2 text-[14px] font-medium text-[#B91C1C]">
              Gagal memuat daftar order.
            </p>
          </div>
        ) : orders.length === 0 ? (
          <div className="p-10 text-center">
            <ClipboardList className="mx-auto h-10 w-10 text-[#6B7487]" />
            <p className="mt-3 text-[15px] font-semibold text-[#111827]">
              Belum ada order ditemukan
            </p>
            <p className="mt-1 text-[13px] text-[#6B7487]">
              Klik <strong>Buat Order</strong> di kanan atas atau tunggu pesan WhatsApp pelanggan diproses.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#111827]/[0.08] bg-[#F5F7FA] text-[12px] font-medium text-[#6B7487]">
                    <th className="px-5 py-3">HAWB / Ref</th>
                    <th className="px-4 py-3">Penerima (Consignee)</th>
                    <th className="px-4 py-3">Ringkasan barang</th>
                    <th className="px-4 py-3">Item</th>
                    <th className="px-4 py-3 text-right">Total nilai</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#111827]/[0.08] text-[13px]">
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#F7F9FC]">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold tabular-nums text-[#0E3E81]">
                          {order.hawb || order.package_ref || `ORD-${order.id.slice(0, 8).toUpperCase()}`}
                        </p>
                        <p className="text-[11px] tabular-nums text-[#6B7487]">
                          {formatExactWIB(order.created_at)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-[#111827]">
                          {order.consignee_name || '-'}
                        </p>
                        <p className="text-[11px] text-[#6B7487]">
                          {order.pccc ? `PCCC: ${order.pccc}` : maskPhoneNumber(order.consignee_phone)}
                        </p>
                      </td>
                      <td className="max-w-xs truncate px-4 py-3.5 text-[#4B5565]">
                        {order.item_summary || '-'}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums text-[#111827]">
                        {order.total_item_count} item ({order.total_quantity})
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-[#111827] whitespace-nowrap">
                        {formatIDR(order.total_declared_value)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-[6px] px-2.5 py-0.5 text-[11.5px] font-medium capitalize ${
                            order.status === 'closed'
                              ? 'bg-[#EAF8EF] text-[#0F6B34]'
                              : 'bg-[#EEF4FF] text-[#0E3E81]'
                          }`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedOrderId(order.id)}
                            className="inline-flex items-center gap-1 rounded-[6px] border border-[#111827]/[0.08] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#111827] hover:bg-[#F5F7FA]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Detail
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(order)}
                            className="inline-flex items-center gap-1 rounded-[6px] border border-[#111827]/[0.08] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#111827] hover:bg-[#F5F7FA]"
                          >
                            <PenLine className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportOrder(order.id)}
                            disabled={exportingOrderId === order.id}
                            className="inline-flex items-center gap-1 rounded-[6px] bg-[#0E3E81] px-2.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#0A2E61] disabled:opacity-50"
                          >
                            {exportingOrderId === order.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            Customs
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards (< 768px) */}
            <div className="divide-y divide-[#111827]/[0.08] md:hidden">
              {orders.map((order) => (
                <div key={order.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold tabular-nums text-[14px] text-[#0E3E81]">
                        {order.hawb || order.package_ref || `ORD-${order.id.slice(0, 8).toUpperCase()}`}
                      </p>
                      <p className="text-[12px] text-[#111827] font-medium mt-0.5">
                        {order.consignee_name || '-'}
                      </p>
                      <p className="text-[11px] tabular-nums text-[#6B7487]">
                        {formatExactWIB(order.created_at)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center rounded-[6px] px-2.5 py-0.5 text-[11.5px] font-medium capitalize ${
                        order.status === 'closed'
                          ? 'bg-[#EAF8EF] text-[#0F6B34]'
                          : 'bg-[#EEF4FF] text-[#0E3E81]'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[12px] text-[#4B5565]">
                    <span className="tabular-nums">
                      {order.total_item_count} item ({order.total_quantity})
                    </span>
                    <span className="font-semibold tabular-nums text-[#111827]">
                      {formatIDR(order.total_declared_value)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(order.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-[6px] border border-[#111827]/[0.08] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#111827] hover:bg-[#F5F7FA]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Detail
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(order)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-[6px] border border-[#111827]/[0.08] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#111827] hover:bg-[#F5F7FA]"
                    >
                      <PenLine className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportOrder(order.id)}
                      disabled={exportingOrderId === order.id}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-[6px] bg-[#0E3E81] px-2.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#0A2E61] disabled:opacity-50"
                    >
                      {exportingOrderId === order.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      Customs
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {meta.total_pages > 1 && (
          <div className="flex items-center justify-between border-t border-[#111827]/[0.08] px-5 py-3 text-[12px] text-[#6B7487]">
            <span>
              Halaman {meta.page} dari {meta.total_pages} ({meta.total} order)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-[6px] border border-[#111827]/[0.08] px-3 py-1 disabled:opacity-50"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={page >= meta.total_pages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-[6px] border border-[#111827]/[0.08] px-3 py-1 disabled:opacity-50"
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrderId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/55 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedOrderId(null);
            }
          }}
        >
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-[12px] border border-[#111827]/[0.08] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#111827]/[0.08] px-6 py-4">
              <div>
                <h2 className="text-[18px] font-semibold text-[#111827]">
                  Detail Order
                </h2>
                <p className="text-[12px] text-[#6B7487]">
                  {selectedOrder?.hawb || selectedOrderId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                aria-label="Tutup detail order"
                className="rounded-md p-1.5 text-[#6B7487] hover:bg-[#F5F7FA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {isDetailLoading || !selectedOrder ? (
                <div className="py-10 text-center text-[13px] text-[#6B7487]">
                  Memuat detail order…
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-4 rounded-[10px] border border-[#111827]/[0.08] bg-[#F7F9FC] p-4 text-[13px] sm:grid-cols-2">
                    <div>
                      <p className="text-[11px] uppercase text-[#6B7487]">Consignee</p>
                      <p className="font-semibold text-[#111827]">
                        {selectedOrder.consignee_name || '-'}
                      </p>
                      <p className="text-[12px] text-[#6B7487]">
                        {selectedOrder.consignee_address || '-'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase text-[#6B7487]">PCCC &amp; Berat</p>
                      <p className="font-semibold text-[#111827]">
                        {selectedOrder.pccc || '-'}
                      </p>
                      <p className="text-[12px] text-[#6B7487]">
                        Berat: {selectedOrder.gross_weight_kg ?? '-'} kg
                      </p>
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-2.5 flex items-center gap-2 text-[14px] font-semibold text-[#111827]">
                      <Package className="h-4 w-4 text-[#0E3E81]" />
                      Daftar Barang ({selectedOrder.items.length})
                    </h3>
                    {selectedOrder.items.length === 0 ? (
                      <p className="rounded-[10px] border border-[#111827]/[0.08] p-4 text-[13px] text-[#6B7487]">
                        Belum ada barang di order ini. Tambahkan dari menu Data Barang lalu pilih order ini.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#111827]/[0.08] rounded-[10px] border border-[#111827]/[0.08]">
                        {selectedOrder.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-2 p-3.5 text-[13px]"
                          >
                            <div>
                              <p className="font-semibold text-[#111827]">
                                {item.nama_barang}
                              </p>
                              <p className="text-[12px] text-[#6B7487]">
                                {item.kategori} · {item.jumlah} {item.satuan} ·{' '}
                                {formatIDR(item.estimasi_nilai)}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <RiskBadge riskLevel={item.risk_level} />
                              <StatusBadge status={item.status} />
                              {item.status === 'pending' && (
                                <Link
                                  to={`/barang/validasi/${item.id}`}
                                  className="rounded-[6px] bg-[#0E3E81] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#0A2E61]"
                                >
                                  Validasi
                                </Link>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* WhatsApp Chat History */}
                  {(selectedOrder.chat_messages?.length || selectedOrder.raw_whatsapp_message) && (
                    <div>
                      <h3 className="mb-2.5 flex items-center gap-2 text-[14px] font-semibold text-[#111827]">
                        <MessageSquareText className="h-4 w-4 text-[#0E3E81]" />
                        Riwayat Chat WhatsApp ({selectedOrder.chat_message_count})
                      </h3>
                      {selectedOrder.chat_messages && selectedOrder.chat_messages.length > 0 ? (
                        <div className="max-h-56 space-y-2 overflow-y-auto rounded-[10px] border border-[#111827]/[0.08] bg-[#F7F9FC] p-3 text-[12px]">
                          {selectedOrder.chat_messages.map((msg) => (
                            <div
                              key={msg.id}
                              className={`rounded-[8px] p-2.5 ${
                                msg.direction === 'out'
                                  ? 'ml-6 bg-[#EEF4FF] text-[#0E3E81]'
                                  : 'mr-6 border border-[#111827]/[0.08] bg-white text-[#111827]'
                              }`}
                            >
                              <div className="mb-1 flex items-center justify-between text-[10px] uppercase text-[#6B7487]">
                                <span>{msg.sender_role}</span>
                                <span>{formatExactWIB(msg.created_at)}</span>
                              </div>
                              <p className="whitespace-pre-wrap">{msg.text}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="rounded-[10px] border border-[#111827]/[0.08] bg-[#F7F9FC] p-3 text-[12px] text-[#111827]">
                          {selectedOrder.raw_whatsapp_message}
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Order Modal */}
      {orderModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/55 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isSavingOrder) {
              setOrderModalOpen(false);
            }
          }}
        >
          <form
            onSubmit={handleOrderSubmit}
            className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-[12px] border border-[#111827]/[0.08] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#111827]/[0.08] px-6 py-4">
              <div>
                <h2 className="text-[18px] font-semibold text-[#111827]">
                  {editingOrder ? 'Edit Order' : 'Buat Order Baru'}
                </h2>
                <p className="text-[12px] text-[#6B7487]">
                  Order digunakan untuk mengelompokkan barang agar siap diekspor ke manifes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOrderModalOpen(false)}
                disabled={createOrderMutation.isPending || updateOrderMutation.isPending}
                className="rounded-md p-1.5 text-[#6B7487] hover:bg-[#F5F7FA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3.5 overflow-y-auto p-6 text-[13px]">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-[#111827]">HAWB (Opsional)</label>
                  <input
                    type="text"
                    value={newOrderForm.hawb}
                    onChange={(e) => setNewOrderForm((p) => ({ ...p, hawb: e.target.value }))}
                    placeholder="Contoh: HAWB-2026-001"
                    className="mt-1 h-10 w-full rounded-[8px] border border-[#111827]/[0.08] px-3 focus:border-[#0E3E81] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#111827]">Package Ref (Opsional)</label>
                  <input
                    type="text"
                    value={newOrderForm.package_ref}
                    onChange={(e) => setNewOrderForm((p) => ({ ...p, package_ref: e.target.value }))}
                    placeholder="Contoh: PKG-001"
                    className="mt-1 h-10 w-full rounded-[8px] border border-[#111827]/[0.08] px-3 focus:border-[#0E3E81] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-[#111827]">Nama Penerima (Consignee)</label>
                  <input
                    type="text"
                    value={newOrderForm.consignee_name}
                    onChange={(e) =>
                      setNewOrderForm((p) => ({ ...p, consignee_name: e.target.value }))
                    }
                    placeholder="Nama penerima di negara tujuan"
                    className="mt-1 h-10 w-full rounded-[8px] border border-[#111827]/[0.08] px-3 focus:border-[#0E3E81] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#111827]">Telepon Penerima</label>
                  <input
                    type="text"
                    value={newOrderForm.consignee_phone}
                    onChange={(e) =>
                      setNewOrderForm((p) => ({ ...p, consignee_phone: e.target.value }))
                    }
                    placeholder="+821012345678"
                    className="mt-1 h-10 w-full rounded-[8px] border border-[#111827]/[0.08] px-3 focus:border-[#0E3E81] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#111827]">Alamat Penerima</label>
                <input
                  type="text"
                  value={newOrderForm.consignee_address}
                  onChange={(e) =>
                    setNewOrderForm((p) => ({ ...p, consignee_address: e.target.value }))
                  }
                  placeholder="Alamat lengkap penerima"
                  className="mt-1 h-10 w-full rounded-[8px] border border-[#111827]/[0.08] px-3 focus:border-[#0E3E81] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-medium text-[#111827]">PCCC (Customs Korea)</label>
                  <input
                    type="text"
                    value={newOrderForm.pccc}
                    onChange={(e) => setNewOrderForm((p) => ({ ...p, pccc: e.target.value }))}
                    placeholder="Contoh: P123456789012"
                    className="mt-1 h-10 w-full rounded-[8px] border border-[#111827]/[0.08] px-3 focus:border-[#0E3E81] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#111827]">Status Order</label>
                  <select
                    value={newOrderForm.status}
                    onChange={(e) =>
                      setNewOrderForm((p) => ({
                        ...p,
                        status: e.target.value as 'open' | 'closed',
                      }))
                    }
                    className="mt-1 h-10 w-full rounded-[8px] border border-[#111827]/[0.08] bg-white px-3 focus:border-[#0E3E81] focus:outline-none"
                  >
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#111827]">Berat Kotor (kg)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={newOrderForm.gross_weight_kg}
                    onChange={(e) =>
                      setNewOrderForm((p) => ({ ...p, gross_weight_kg: e.target.value }))
                    }
                    placeholder="Contoh: 2.5"
                    className="mt-1 h-10 w-full rounded-[8px] border border-[#111827]/[0.08] px-3 focus:border-[#0E3E81] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#111827]">Catatan (Opsional)</label>
                <textarea
                  rows={2}
                  value={newOrderForm.notes}
                  onChange={(e) => setNewOrderForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Catatan tambahan untuk order ini"
                  className="mt-1 w-full rounded-[8px] border border-[#111827]/[0.08] px-3 py-2 focus:border-[#0E3E81] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[#111827]/[0.08] bg-[#F7F9FC] px-6 py-4">
              <button
                type="button"
                onClick={() => setOrderModalOpen(false)}
                disabled={createOrderMutation.isPending || updateOrderMutation.isPending}
                className="rounded-[8px] border border-[#111827]/[0.08] bg-white px-4 py-2 text-[13px] font-medium text-[#111827] hover:bg-[#F5F7FA]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={createOrderMutation.isPending || updateOrderMutation.isPending}
                className="inline-flex items-center gap-2 rounded-[8px] bg-[#0E3E81] px-5 py-2 text-[13px] font-medium text-white hover:bg-[#0A2E61] disabled:opacity-60"
              >
                {(createOrderMutation.isPending || updateOrderMutation.isPending) && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {editingOrder ? 'Simpan Perubahan' : 'Simpan Order'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

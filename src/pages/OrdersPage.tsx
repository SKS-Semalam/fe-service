import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ClipboardList,
  Download,
  Eye,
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
          <h1 className="text-[24px] sm:text-[30px] font-semibold leading-[38px] text-[#0F172A]">
            Daftar Order
          </h1>
          <p className="mt-0.5 text-[14px] leading-[22px] text-[#64748B]">
            Pantau order pengiriman, data penerima (Consignee/PCCC), dan barang di dalamnya.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex h-[40px] items-center gap-2 rounded-[8px] border border-[#E2E8F0] bg-white px-4 text-[13px] font-medium text-[#0F172A] hover:bg-[#F5F7FA] disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            Muat ulang
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-[40px] items-center gap-2 rounded-[8px] bg-[#0E3E81] px-4 text-[13px] font-medium text-white hover:bg-[#0A2E61]"
          >
            <Plus className="h-4 w-4" />
            Buat Order
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-[12px] border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Cari HAWB, nama penerima, atau ringkasan barang…"
            className="h-[40px] w-full rounded-[8px] border border-[#E2E8F0] bg-[#F7F9FC] pl-9 pr-3 text-[13px] text-[#0F172A] focus:border-[#0E3E81] focus:bg-white focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter status order"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="h-[40px] rounded-[8px] border border-[#E2E8F0] bg-white px-3 text-[13px] text-[#0F172A] focus:border-[#0E3E81] focus:outline-none"
        >
          <option value="">Semua Status</option>
          <option value="open">Open</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {/* Orders List */}
      <div className="overflow-hidden rounded-[12px] border border-[#E2E8F0] bg-white">
        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-[8px] bg-[#ECEFF4]" />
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
            <ClipboardList className="mx-auto h-10 w-10 text-[#94A3B8]" />
            <p className="mt-3 text-[15px] font-semibold text-[#0F172A]">
              Belum ada order ditemukan
            </p>
            <p className="mt-1 text-[13px] text-[#64748B]">
              Klik <strong>Buat Order</strong> di kanan atas atau tunggu pesan WhatsApp pelanggan diproses.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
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
              <tbody className="divide-y divide-[#E2E8F0] text-[13px]">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#F7F9FC]">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#0E3E81]">
                        {order.hawb || order.package_ref || `ORD-${order.id.slice(0, 8).toUpperCase()}`}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {formatExactWIB(order.created_at)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-[#0F172A]">
                        {order.consignee_name || '-'}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {order.pccc ? `PCCC: ${order.pccc}` : maskPhoneNumber(order.consignee_phone)}
                      </p>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3.5 text-[#475569]">
                      {order.item_summary || '-'}
                    </td>
                    <td className="px-4 py-3.5 text-[#0F172A]">
                      {order.total_item_count} item ({order.total_quantity})
                    </td>
                    <td className="px-4 py-3.5 text-right font-medium text-[#0F172A] whitespace-nowrap">
                      {formatIDR(order.total_declared_value)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-[6px] px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                          order.status === 'closed'
                            ? 'bg-[#FEF0F0] text-[#B91C1C]'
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
                          className="inline-flex items-center gap-1 rounded-[6px] border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#0F172A] hover:bg-[#F5F7FA]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Detail
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(order)}
                          className="inline-flex items-center gap-1 rounded-[6px] border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#0F172A] hover:bg-[#F5F7FA]"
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
        )}

        {meta.total_pages > 1 && (
          <div className="flex items-center justify-between border-t border-[#E2E8F0] px-5 py-3 text-[12px] text-[#64748B]">
            <span>
              Halaman {meta.page} dari {meta.total_pages} ({meta.total} order)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-[6px] border border-[#E2E8F0] px-3 py-1 disabled:opacity-50"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                disabled={page >= meta.total_pages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-[6px] border border-[#E2E8F0] px-3 py-1 disabled:opacity-50"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-[12px] border border-[#E2E8F0] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
              <div>
                <h2 className="text-[18px] font-semibold text-[#0F172A]">
                  Detail Order
                </h2>
                <p className="text-[12px] text-[#64748B]">
                  {selectedOrder?.hawb || selectedOrderId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderId(null)}
                aria-label="Tutup detail order"
                className="rounded-md p-1.5 text-[#64748B] hover:bg-[#F5F7FA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {isDetailLoading || !selectedOrder ? (
                <div className="py-10 text-center text-[13px] text-[#64748B]">
                  Memuat detail order…
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-4 rounded-[10px] border border-[#E2E8F0] bg-[#F7F9FC] p-4 text-[13px] sm:grid-cols-2">
                    <div>
                      <p className="text-[11px] uppercase text-[#64748B]">Consignee</p>
                      <p className="font-semibold text-[#0F172A]">
                        {selectedOrder.consignee_name || '-'}
                      </p>
                      <p className="text-[12px] text-[#64748B]">
                        {selectedOrder.consignee_address || '-'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase text-[#64748B]">PCCC &amp; Berat</p>
                      <p className="font-semibold text-[#0F172A]">
                        {selectedOrder.pccc || '-'}
                      </p>
                      <p className="text-[12px] text-[#64748B]">
                        Berat: {selectedOrder.gross_weight_kg ?? '-'} kg
                      </p>
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-2.5 flex items-center gap-2 text-[14px] font-semibold text-[#0F172A]">
                      <Package className="h-4 w-4 text-[#0E3E81]" />
                      Daftar Barang ({selectedOrder.items.length})
                    </h3>
                    {selectedOrder.items.length === 0 ? (
                      <p className="rounded-[10px] border border-[#E2E8F0] p-4 text-[13px] text-[#64748B]">
                        Belum ada barang di order ini. Tambahkan dari menu Data Barang lalu pilih order ini.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#E2E8F0] rounded-[10px] border border-[#E2E8F0]">
                        {selectedOrder.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex flex-wrap items-center justify-between gap-2 p-3.5 text-[13px]"
                          >
                            <div>
                              <p className="font-semibold text-[#0F172A]">
                                {item.nama_barang}
                              </p>
                              <p className="text-[12px] text-[#64748B]">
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
                      <h3 className="mb-2.5 flex items-center gap-2 text-[14px] font-semibold text-[#0F172A]">
                        <MessageSquareText className="h-4 w-4 text-[#0E3E81]" />
                        Riwayat Chat WhatsApp ({selectedOrder.chat_message_count})
                      </h3>
                      {selectedOrder.chat_messages && selectedOrder.chat_messages.length > 0 ? (
                        <div className="max-h-56 space-y-2 overflow-y-auto rounded-[10px] border border-[#E2E8F0] bg-[#F7F9FC] p-3 text-[12px]">
                          {selectedOrder.chat_messages.map((msg) => (
                            <div
                              key={msg.id}
                              className={`rounded-[8px] p-2.5 ${
                                msg.direction === 'out'
                                  ? 'ml-6 bg-[#EEF4FF] text-[#0E3E81]'
                                  : 'mr-6 border border-[#E2E8F0] bg-white text-[#0F172A]'
                              }`}
                            >
                              <div className="mb-1 flex items-center justify-between text-[10px] uppercase text-[#64748B]">
                                <span>{msg.sender_role}</span>
                                <span>{formatExactWIB(msg.created_at)}</span>
                              </div>
                              <p className="whitespace-pre-wrap">{msg.text}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="rounded-[10px] border border-[#E2E8F0] bg-[#F7F9FC] p-3 text-[12px] text-[#0F172A]">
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleOrderSubmit}
            className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-[12px] border border-[#E2E8F0] bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
              <div>
                <h2 className="text-[18px] font-semibold text-[#0F172A]">
                  {editingOrder ? 'Edit Order' : 'Buat Order Baru'}
                </h2>
                <p className="text-[12px] text-[#64748B]">
                  Order digunakan untuk mengelompokkan barang agar siap diekspor ke manifes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOrderModalOpen(false)}
                disabled={createOrderMutation.isPending || updateOrderMutation.isPending}
                className="rounded-md p-1.5 text-[#64748B] hover:bg-[#F5F7FA]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3.5 overflow-y-auto p-6 text-[13px]">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-[#0F172A]">HAWB (Opsional)</label>
                  <input
                    type="text"
                    value={newOrderForm.hawb}
                    onChange={(e) => setNewOrderForm((p) => ({ ...p, hawb: e.target.value }))}
                    placeholder="Contoh: HAWB-2026-001"
                    className="mt-1 h-[40px] w-full rounded-[8px] border border-[#E2E8F0] px-3 focus:border-[#0E3E81] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#0F172A]">Package Ref (Opsional)</label>
                  <input
                    type="text"
                    value={newOrderForm.package_ref}
                    onChange={(e) => setNewOrderForm((p) => ({ ...p, package_ref: e.target.value }))}
                    placeholder="Contoh: PKG-001"
                    className="mt-1 h-[40px] w-full rounded-[8px] border border-[#E2E8F0] px-3 focus:border-[#0E3E81] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-[#0F172A]">Nama Penerima (Consignee)</label>
                  <input
                    type="text"
                    value={newOrderForm.consignee_name}
                    onChange={(e) =>
                      setNewOrderForm((p) => ({ ...p, consignee_name: e.target.value }))
                    }
                    placeholder="Nama penerima di negara tujuan"
                    className="mt-1 h-[40px] w-full rounded-[8px] border border-[#E2E8F0] px-3 focus:border-[#0E3E81] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#0F172A]">Telepon Penerima</label>
                  <input
                    type="text"
                    value={newOrderForm.consignee_phone}
                    onChange={(e) =>
                      setNewOrderForm((p) => ({ ...p, consignee_phone: e.target.value }))
                    }
                    placeholder="+821012345678"
                    className="mt-1 h-[40px] w-full rounded-[8px] border border-[#E2E8F0] px-3 focus:border-[#0E3E81] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#0F172A]">Alamat Penerima</label>
                <input
                  type="text"
                  value={newOrderForm.consignee_address}
                  onChange={(e) =>
                    setNewOrderForm((p) => ({ ...p, consignee_address: e.target.value }))
                  }
                  placeholder="Alamat lengkap penerima"
                  className="mt-1 h-[40px] w-full rounded-[8px] border border-[#E2E8F0] px-3 focus:border-[#0E3E81] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-medium text-[#0F172A]">PCCC (Customs Korea)</label>
                  <input
                    type="text"
                    value={newOrderForm.pccc}
                    onChange={(e) => setNewOrderForm((p) => ({ ...p, pccc: e.target.value }))}
                    placeholder="Contoh: P123456789012"
                    className="mt-1 h-[40px] w-full rounded-[8px] border border-[#E2E8F0] px-3 focus:border-[#0E3E81] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#0F172A]">Status Order</label>
                  <select
                    value={newOrderForm.status}
                    onChange={(e) =>
                      setNewOrderForm((p) => ({
                        ...p,
                        status: e.target.value as 'open' | 'closed',
                      }))
                    }
                    className="mt-1 h-[40px] w-full rounded-[8px] border border-[#E2E8F0] bg-white px-3 focus:border-[#0E3E81] focus:outline-none"
                  >
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#0F172A]">Berat Kotor (kg)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={newOrderForm.gross_weight_kg}
                    onChange={(e) =>
                      setNewOrderForm((p) => ({ ...p, gross_weight_kg: e.target.value }))
                    }
                    placeholder="Contoh: 2.5"
                    className="mt-1 h-[40px] w-full rounded-[8px] border border-[#E2E8F0] px-3 focus:border-[#0E3E81] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#0F172A]">Catatan (Opsional)</label>
                <textarea
                  rows={2}
                  value={newOrderForm.notes}
                  onChange={(e) => setNewOrderForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Catatan tambahan untuk order ini"
                  className="mt-1 w-full rounded-[8px] border border-[#E2E8F0] px-3 py-2 focus:border-[#0E3E81] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[#E2E8F0] bg-[#F7F9FC] px-6 py-4">
              <button
                type="button"
                onClick={() => setOrderModalOpen(false)}
                disabled={createOrderMutation.isPending || updateOrderMutation.isPending}
                className="rounded-[8px] border border-[#E2E8F0] bg-white px-4 py-2 text-[13px] font-medium text-[#0F172A] hover:bg-[#F5F7FA]"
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

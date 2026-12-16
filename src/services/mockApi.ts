import type {
  HealthResponse,
  Item,
  ItemPayload,
  ItemResponse,
  ItemsListResponse,
  ItemsQueryParams,
  LoginResponse,
  RiskLevel,
} from '@/types/api';
import { ApiClientError } from './api';

const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

let mockItems: Item[] = [
  {
    id: '3b1f6a52-7c0e-4a41-9a6e-0f6b1c2d9e11',
    order_id: 'a8c4f7d0-1111-4b2a-8e55-6d7f2c3b4a90',
    nama_barang: 'Powerbank Lithium 20000mAh',
    kategori: 'Elektronik',
    jumlah: 2,
    satuan: 'pcs',
    estimasi_nilai: 650000,
    negara_tujuan: 'KR',
    risk_level: 'high',
    risk_score: 0.94,
    risk_reason: 'Baterai lithium berkapasitas tinggi terdeteksi sebagai barang berbahaya (dangerous goods).',
    risk_model_version: 'mock-v1',
    is_dangerous: true,
    status: 'pending',
    source: 'whatsapp',
    original_message: 'kak mau titip kirim powerbank lithium 20rb mah 2 pcs ke seoul harga sekitar 650rb',
    customer_phone: '+6281234561234',
    catatan_admin: 'Perlu cek aturan baterai lithium kargo udara Korea.',
    created_at: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
    approved_at: null,
  },
  {
    id: '4c2a7b63-8d1f-4b52-8b7f-1a7c2d3e0f22',
    order_id: 'b9d5e8e1-2222-4c3b-9f66-7e8a3d4c5b01',
    nama_barang: 'Kimchi Sawi 1kg',
    kategori: 'Makanan',
    jumlah: 3,
    satuan: 'pcs',
    estimasi_nilai: 450000,
    negara_tujuan: 'KR',
    risk_level: 'low',
    risk_score: 0.08,
    risk_reason: 'Produk makanan kemasan tanpa bahan terlarang.',
    risk_model_version: 'mock-v1',
    is_dangerous: false,
    status: 'pending',
    source: 'whatsapp',
    original_message: 'mau kirim kimchi 3 pcs kira2 450rb ke Korea',
    customer_phone: '+6281398765432',
    catatan_admin: null,
    created_at: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    approved_at: null,
  },
  {
    id: '5d3b8c74-9e2a-4c63-9c8a-2b8d3e4f1a33',
    order_id: 'c0e6f9f2-3333-4d4c-0a77-8f9b4e5d6c12',
    nama_barang: 'Parfum Aerosol Body Mist 150ml',
    kategori: 'Kosmetik & Perawatan',
    jumlah: 4,
    satuan: 'pcs',
    estimasi_nilai: 520000,
    negara_tujuan: 'MY',
    risk_level: 'medium',
    risk_score: 0.56,
    risk_reason: 'Mengandung cairan/aerosol yang perlu pemeriksaan kemasan dan volume.',
    risk_model_version: 'mock-v1',
    is_dangerous: false,
    status: 'pending',
    source: 'whatsapp',
    original_message: 'titip kirim parfum spray 4 botol 520rb tujuan malaysia ya min',
    customer_phone: '+6285711223344',
    catatan_admin: 'Pastikan kemasan non-pressurized atau cek kapasitas.',
    created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    approved_at: null,
  },
  {
    id: '6e4c9d85-0f3b-4d74-8d9b-3c9e4f5a2b44',
    order_id: null,
    nama_barang: 'Dodol Garut Box Oleh-Oleh',
    kategori: 'Makanan',
    jumlah: 5,
    satuan: 'box',
    estimasi_nilai: 250000,
    negara_tujuan: 'MY',
    risk_level: 'low',
    risk_score: 0.05,
    risk_reason: 'Produk makanan ringan standar.',
    risk_model_version: 'mock-v1',
    is_dangerous: false,
    status: 'approved',
    source: 'manual',
    original_message: null,
    customer_phone: null,
    catatan_admin: 'Titipan Bu Rina, sudah dikemas rapi.',
    created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
    approved_at: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: '7f5d0e96-1a4c-4e85-9e0c-4d0f5a6b3c55',
    order_id: 'd1f7a0a3-4444-4e5d-1b88-9a0c5f6e7d23',
    nama_barang: 'Batik Tulis Lengan Panjang',
    kategori: 'Pakaian & Tekstil',
    jumlah: 6,
    satuan: 'pcs',
    estimasi_nilai: 1800000,
    negara_tujuan: 'KR',
    risk_level: 'low',
    risk_score: 0.03,
    risk_reason: 'Produk tekstil non-berbahaya.',
    risk_model_version: 'mock-v1',
    is_dangerous: false,
    status: 'approved',
    source: 'whatsapp',
    original_message: 'min mau kirim batik tulis 6 pcs total 1.8jt ke busan',
    customer_phone: '+6281987654321',
    catatan_admin: null,
    created_at: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
    updated_at: new Date(Date.now() - 44 * 60 * 60 * 1000).toISOString(),
    approved_at: new Date(Date.now() - 44 * 60 * 60 * 1000).toISOString(),
  },
];

function scoreMockRisk(nama: string, kategori: string): {
  risk_level: RiskLevel;
  risk_score: number;
  risk_reason: string;
  risk_model_version: string;
  is_dangerous: boolean;
} {
  const text = `${nama} ${kategori}`.toLowerCase();
  if (/(lithium|baterai|powerbank|senjata|pisau|obat terlarang|narkoba|aerosol|gas)/.test(text)) {
    return {
      risk_level: 'high',
      risk_score: 0.91,
      risk_reason: 'Terdeteksi kata kunci kargo berisiko tinggi / barang berbahaya.',
      risk_model_version: 'mock-v1',
      is_dangerous: true,
    };
  }
  if (/(parfum|spray|cairan|suplemen|elektronik|kosmetik)/.test(text)) {
    return {
      risk_level: 'medium',
      risk_score: 0.52,
      risk_reason: 'Kategori memerlukan verifikasi kemasan atau izin tambahan.',
      risk_model_version: 'mock-v1',
      is_dangerous: false,
    };
  }
  return {
    risk_level: 'low',
    risk_score: 0.09,
    risk_reason: 'Komoditas standar dengan risiko rendah.',
    risk_model_version: 'mock-v1',
    is_dangerous: false,
  };
}

export async function mockLogin(username: string): Promise<LoginResponse> {
  await delay(300);
  if (!username.trim()) {
    throw new ApiClientError('Username atau kata sandi salah.', 401, 'INVALID_CREDENTIALS');
  }
  return {
    access_token: 'mock-jwt-token-go-saudagar-dev',
    token_type: 'Bearer',
    expires_in: 28800,
    user: { id: 'mock-admin-1', username: username.trim() },
  };
}

export async function mockFetchHealth(): Promise<HealthResponse> {
  await delay(100);
  return {
    status: 'ok',
    db: 'ok',
    ai_service: 'ok',
    time: new Date().toISOString(),
  };
}

export async function mockFetchItems(params: ItemsQueryParams = {}): Promise<ItemsListResponse> {
  await delay(250);

  const activeItems = mockItems.filter((item) => item.status !== 'deleted');
  const summary = {
    pending: activeItems.filter((i) => i.status === 'pending').length,
    approved: activeItems.filter((i) => i.status === 'approved').length,
    high_risk: activeItems.filter((i) => i.risk_level === 'high').length,
  };

  let filtered = params.status
    ? mockItems.filter((i) => i.status === params.status)
    : activeItems;

  if (params.risk) {
    filtered = filtered.filter((i) => i.risk_level === params.risk);
  }

  if (params.q) {
    const q = params.q.toLowerCase();
    filtered = filtered.filter(
      (i) =>
        i.nama_barang.toLowerCase().includes(q) ||
        i.kategori.toLowerCase().includes(q)
    );
  }

  const sort = params.sort || 'newest';
  filtered = [...filtered].sort((a, b) => {
    if (sort === 'attention') {
      const riskWeight = (r: RiskLevel | null) => (r === 'high' ? 3 : r === 'medium' ? 2 : 1);
      const statusWeight = (s: string) => (s === 'pending' ? 2 : 1);
      const diff =
        riskWeight(b.risk_level) * 10 +
        statusWeight(b.status) -
        (riskWeight(a.risk_level) * 10 + statusWeight(a.status));
      if (diff !== 0) return diff;
    } else if (sort === 'value_desc') {
      if (b.estimasi_nilai !== a.estimasi_nilai) {
        return b.estimasi_nilai - a.estimasi_nilai;
      }
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  const total = filtered.length;
  const total_pages = Math.max(1, Math.ceil(total / limit));
  const paged = filtered.slice((page - 1) * limit, page * limit);

  return {
    data: paged,
    meta: { page, limit, total, total_pages },
    summary,
  };
}

export async function mockFetchItemById(id: string): Promise<ItemResponse> {
  await delay(150);
  const found = mockItems.find((i) => i.id === id);
  if (!found) {
    throw new ApiClientError('Barang tidak ditemukan.', 404, 'NOT_FOUND');
  }
  return { data: found };
}

export async function mockCreateItem(payload: ItemPayload): Promise<ItemResponse> {
  await delay(300);
  const now = new Date().toISOString();
  const risk = scoreMockRisk(payload.nama_barang, payload.kategori);
  const created: Item = {
    id: crypto.randomUUID ? crypto.randomUUID() : `mock-${Date.now()}`,
    order_id: null,
    nama_barang: payload.nama_barang,
    kategori: payload.kategori,
    jumlah: payload.jumlah,
    satuan: payload.satuan,
    estimasi_nilai: payload.estimasi_nilai,
    negara_tujuan: payload.negara_tujuan ?? null,
    ...risk,
    status: 'pending',
    source: 'manual',
    original_message: null,
    customer_phone: null,
    catatan_admin: payload.catatan_admin ?? null,
    created_at: now,
    updated_at: now,
    approved_at: null,
  };
  mockItems = [created, ...mockItems];
  return { data: created };
}

export async function mockUpdateItem(id: string, payload: ItemPayload): Promise<ItemResponse> {
  await delay(300);
  const idx = mockItems.findIndex((i) => i.id === id);
  if (idx === -1) {
    throw new ApiClientError('Barang tidak ditemukan.', 404, 'NOT_FOUND');
  }
  const existing = mockItems[idx];
  if (existing.status !== 'pending') {
    throw new ApiClientError(
      'Item yang sudah disetujui atau dihapus tidak dapat diubah.',
      409,
      'INVALID_STATUS_TRANSITION'
    );
  }
  const risk = scoreMockRisk(payload.nama_barang, payload.kategori);
  const updated: Item = {
    ...existing,
    nama_barang: payload.nama_barang,
    kategori: payload.kategori,
    jumlah: payload.jumlah,
    satuan: payload.satuan,
    estimasi_nilai: payload.estimasi_nilai,
    negara_tujuan: payload.negara_tujuan ?? null,
    catatan_admin: payload.catatan_admin ?? null,
    ...risk,
    updated_at: new Date().toISOString(),
  };
  mockItems[idx] = updated;
  return { data: updated };
}

export async function mockDeleteItem(id: string): Promise<void> {
  await delay(250);
  const idx = mockItems.findIndex((i) => i.id === id);
  if (idx === -1) {
    throw new ApiClientError('Barang tidak ditemukan.', 404, 'NOT_FOUND');
  }
  mockItems[idx] = {
    ...mockItems[idx],
    status: 'deleted',
    updated_at: new Date().toISOString(),
  };
}

export async function mockApproveItem(
  id: string,
  confirmHighRisk = false
): Promise<ItemResponse> {
  await delay(250);
  const idx = mockItems.findIndex((i) => i.id === id);
  if (idx === -1) {
    throw new ApiClientError('Barang tidak ditemukan.', 404, 'NOT_FOUND');
  }
  const item = mockItems[idx];
  if (item.status !== 'pending') {
    throw new ApiClientError(
      'Hanya barang berstatus pending yang dapat disetujui.',
      409,
      'INVALID_STATUS_TRANSITION'
    );
  }
  if (item.risk_level === 'high' && !confirmHighRisk) {
    throw new ApiClientError(
      'Barang berisiko tinggi memerlukan konfirmasi eksplisit.',
      409,
      'HIGH_RISK_CONFIRMATION_REQUIRED'
    );
  }
  const now = new Date().toISOString();
  const approved: Item = {
    ...item,
    status: 'approved',
    approved_at: now,
    updated_at: now,
  };
  mockItems[idx] = approved;
  return { data: approved };
}

export async function mockExportManifest(params: {
  format: 'xlsx' | 'csv';
  from?: string;
  to?: string;
}): Promise<{ blob: Blob; filename: string }> {
  await delay(400);
  const approved = mockItems.filter((i) => {
    if (i.status !== 'approved') return false;
    if (params.from || params.to) {
      if (!i.approved_at) return false;
      const d = i.approved_at.slice(0, 10);
      if (params.from && d < params.from) return false;
      if (params.to && d > params.to) return false;
    }
    return true;
  });
  if (approved.length === 0) {
    throw new ApiClientError('Tidak ada barang berstatus approved untuk diekspor.', 404, 'NO_APPROVED_ITEMS');
  }

  const header = ['No', 'Nama Barang', 'Kategori', 'Jumlah', 'Satuan', 'Estimasi Nilai (Rp)', 'Status', 'Tanggal Disetujui'];
  const rows = approved.map((item, index) => [
    String(index + 1),
    `"${item.nama_barang.replace(/"/g, '""')}"`,
    `"${item.kategori.replace(/"/g, '""')}"`,
    String(item.jumlah),
    item.satuan,
    String(item.estimasi_nilai),
    'Disetujui',
    item.approved_at || '',
  ]);

  const csvContent = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const filename = `manifes_mock_${stamp}.${params.format === 'csv' ? 'csv' : 'csv'}`;

  return { blob, filename };
}

export type ItemStatus = 'pending' | 'approved' | 'deleted';
export type ItemSource = 'whatsapp' | 'manual';
export type RiskLevel = 'low' | 'medium' | 'high';
export type SatuanType = 'pcs' | 'kg' | 'box' | 'pasang' | 'lainnya';
export type SortOption = 'newest' | 'attention' | 'value_desc';

export interface Item {
  id: string;
  order_id: string | null;
  nama_barang: string;
  kategori: string;
  jumlah: number;
  satuan: SatuanType;
  estimasi_nilai: number;
  negara_tujuan: string | null;
  risk_level: RiskLevel | null;
  risk_score: number | null;
  risk_reason: string | null;
  risk_model_version: string | null;
  is_dangerous: boolean;
  status: ItemStatus;
  source: ItemSource;
  original_message: string | null;
  customer_phone: string | null;
  catatan_admin: string | null;
  created_at: string;
  updated_at: string;
  approved_at: string | null;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface ItemsSummary {
  pending: number;
  approved: number;
  high_risk: number;
}

export interface ItemsListResponse {
  data: Item[];
  meta: PaginationMeta;
  summary: ItemsSummary;
}

export interface ItemResponse {
  data: Item;
}

export interface ItemPayload {
  nama_barang: string;
  kategori: string;
  jumlah: number;
  satuan: SatuanType;
  estimasi_nilai: number;
  negara_tujuan?: string | null;
  catatan_admin?: string | null;
}

export interface ItemsQueryParams {
  status?: ItemStatus;
  risk?: RiskLevel;
  q?: string;
  sort?: SortOption;
  page?: number;
  limit?: number;
}

export interface AuthUser {
  id: string;
  username: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  user: AuthUser;
}

export interface HealthResponse {
  status: 'ok' | 'degraded' | 'down';
  db: string;
  ai_service: 'ok' | 'degraded' | 'down';
  time: string;
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
    request_id?: string;
  };
}

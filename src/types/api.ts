export type ItemStatus = 'pending' | 'approved' | 'deleted';
export type ItemSource = 'whatsapp' | 'manual';
export type RiskLevel = 'low' | 'medium' | 'high';
export type SatuanType = 'pcs' | 'pack' | 'btl' | 'kg' | 'box' | 'pasang' | 'set' | 'lainnya';
export type SortOption = 'newest' | 'attention' | 'value_desc';

export interface Item {
  id: string;
  order_id: string | null;
  item_position: number | null;
  nama_barang: string;
  kategori: string;
  brand_info: string | null;
  jumlah: number;
  satuan: SatuanType;
  estimasi_nilai: number;
  declared_value: number | null;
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
  order_id?: string | null;
  nama_barang: string;
  kategori: string;
  brand_info?: string | null;
  jumlah: number;
  satuan: SatuanType;
  estimasi_nilai: number;
  declared_value?: number | null;
  negara_tujuan?: string | null;
  catatan_admin?: string | null;
}

export interface ItemsQueryParams {
  status?: ItemStatus;
  risk?: RiskLevel;
  order_id?: string;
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

export interface ForgotPasswordPayload {
  username: string;
}

export interface ForgotPasswordResponse {
  data: {
    message: string;
  };
}

export interface ResetPasswordPayload {
  username: string;
  otp: string;
  new_password: string;
  confirm_password: string;
}

export interface ResetPasswordResponse {
  data: {
    message: string;
    password_changed_at: string;
  };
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

export type OrderStatus = 'open' | 'closed';

export interface OrderChatMessage {
  id: string;
  direction: 'in' | 'out';
  sender_role: string;
  message_type: string;
  text: string;
  created_at: string;
}

export interface Order {
  id: string;
  session_id: string | null;
  external_session_id: string | null;
  idempotency_key: string | null;
  status: OrderStatus;
  package_ref: string | null;
  hawb: string | null;
  gross_weight_kg: number | null;
  currency: string;
  item_summary: string | null;
  shipper_name: string | null;
  shipper_address: string | null;
  shipper_phone: string | null;
  consignee_name: string | null;
  consignee_address: string | null;
  consignee_phone: string | null;
  consignee_postal_code: string | null;
  consignee_korean_name: string | null;
  consignee_korean_address: string | null;
  pccc: string | null;
  notes: string | null;
  raw_whatsapp_message: string | null;
  chat_message_count: number;
  chat_messages?: OrderChatMessage[];
  total_quantity: number;
  total_declared_value: number;
  total_item_count: number;
  items: Item[];
  created_at: string;
  updated_at: string;
}

export interface OrdersListResponse {
  data: Order[];
  meta: PaginationMeta;
}

export interface OrderResponse {
  data: Order;
}

export interface OrdersQueryParams {
  status?: OrderStatus;
  external_session_id?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export interface CreateOrderPayload {
  status?: 'open' | 'closed';
  package_ref?: string | null;
  hawb?: string | null;
  gross_weight_kg?: number | null;
  currency?: 'IDR' | 'USD' | 'KRW';
  shipper_name?: string | null;
  shipper_address?: string | null;
  shipper_phone?: string | null;
  consignee_name?: string | null;
  consignee_address?: string | null;
  consignee_phone?: string | null;
  consignee_postal_code?: string | null;
  pccc?: string | null;
  notes?: string | null;
}

export type UpdateOrderPayload = Partial<CreateOrderPayload>;

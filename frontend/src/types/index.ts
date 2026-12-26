// ─── Enums ────────────────────────────────────────────────────────────────────
export type UserRole = "customer" | "merchant" | "admin" | "support";
export type OrderStatus =
  | "pending" | "confirmed" | "processing"
  | "shipped" | "out_for_delivery" | "delivered"
  | "cancelled" | "refunded";
export type PaymentStatus = "partially_paid" | "pending" | "paid" | "failed" | "refunded";
export type CommissionStatus = "pending" | "approved" | "paid" | "rejected";

// ─── User ─────────────────────────────────────────────────────────────────────
export interface User {
  id: string | number;
  email: string;
  full_name: string;
  phone?: string;
  role: UserRole;
  account_number: string;
  is_active: boolean;
  is_verified: boolean;
  avatar_url?: string;
  created_at: string;
  is_promoter?: boolean;
}

export interface Address {
  id: string | number;
  label: string;
  full_name: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
  is_default: boolean;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  token_type: string;
  role: UserRole;
  user_id: string | number;
  is_first_login: boolean;
  requires_otp: boolean;
}

// ─── Product ──────────────────────────────────────────────────────────────────
export interface Category {
  id: string | number;
  name: string;
  slug: string;
}

export interface MerchantProfileSummary {
  id: string | number;
  business_name: string;
  business_description?: string;
  gstin?: string;
  logo_url?: string;
  is_approved?: boolean;
}

export interface Product {
  main_category?: string;
  id: string | number;
  merchant_id: string | number;
  name: string;
  slug: string;
  description?: string;
  short_description?: string;
  price: number;
  base_price?: number;
  compare_price?: number;
  sku?: string;
  stock_quantity: number;
  images?: string[];
  tags?: string[];
  attributes?: Record<string, string>;
  is_active: boolean;
  is_approved: boolean;
  is_featured: boolean;
  rating_avg: number;
  rating_count: number;
  total_sold: number;
  low_stock_threshold: number;
  weight_grams?: number;
  category_id?: number | null;
  category?: Category;
  catalog_category_id?: string;
  catalog_type_id?: string;
  subcategory?: string;
  subcategory_slug?: string;
  merchant?: MerchantProfileSummary;
  created_at: string;
  updated_at: string;

  // Furniture Attributes
  material?: string;
  wood_type?: string;
  dimensions?: {
    length?: number;
    width?: number;
    height?: number;
    unit?: string;
  };
  fulfillment_type?: 'READY_STOCK' | 'MADE_TO_ORDER' | 'CUSTOM_ORDER';
  delivery_duration_days?: number | null;
  expected_delivery_date?: string | null;
  allow_pre_order?: boolean;
  manufacturing_duration_days?: number;
  shipping_duration_days?: number;
  deposit_policy?: {
    is_required: boolean;
    deposit_type: 'PERCENTAGE' | 'FIXED';
    deposit_value: number;
  };
  provisional_estimate?: {
    production_start_date: string;
    estimated_completion_date: string;
    estimated_delivery_date: string;
    total_days: number;
  };
}

export interface ProductListResponse {
  items: Product[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

// ─── Cart ─────────────────────────────────────────────────────────────────────
export interface CartItem {
  ready_stock_quantity?: number;
  preorder_quantity?: number;
  advance_amount?: number;
  id: string | number;
  product_id: string | number;
  quantity: number;
  product: Product;
}

export interface Cart {
  items: CartItem[];
  subtotal: number;
  item_count: number;
}

// ─── Order ────────────────────────────────────────────────────────────────────
export interface OrderItem {
  delivery_duration_days?: number | null;
  expected_delivery_date?: string | null;
  ready_stock_quantity?: number;
  preorder_quantity?: number;
  advance_amount?: number;
  id: string | number;
  product_id: string | number;
  product_name: string;
  product_image?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface DeliveryDiscountTier {
  min_subtotal: number;
  percent_off: number;
}

export interface DeliveryPricing {
  amount: number;
  original_amount?: number;
  discount_percent?: number;
  discount_threshold?: number | null;
  discount_amount?: number;
  distance_km?: number | null;
  distance_source?: "osrm_road" | "haversine_fallback" | "same_pincode" | "manual" | "none";
  distance_charge?: number;
  per_km_fee?: number;
  base_fee?: number;
  per_item_fee?: number;
  free_above?: number;
  delivery_discounts?: DeliveryDiscountTier[];
  requires_address?: boolean;
  origin_label?: string | null;
  origin_pincode?: string | null;
  zone?: string;
  pincode?: string | null;
}

export interface Order {
  customer?: Pick<User,"id"|"full_name"|"email">;
  shipping_address?: Partial<Address>;
  delivery_pricing?: DeliveryPricing;
  id: string | number;
  order_number: string;
  subtotal: number;
  discount_amount: number;
  shipping_amount: number;
  tax_amount: number;
  total_amount: number;
  advance_amount?: number;
  amount_due_now?: number;
  balance_amount?: number;
  balance_released_at?: string;
  has_preorder?: boolean;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method?: string;
  payment_reference?: string;
  paid_amount?: number;
  outstanding_amount?: number;
  payment_environment?: "sandbox" | "production";
  payment_active_id?: string;
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
  razorpay_key_id?: string;
  tracking_number?: string;
  carrier_name?: string;
  tracking_url?: string;
  refunded_amount?: number;
  current_location?: string;
  notes?: string;
  status_history?: StatusHistoryEntry[];
  items: OrderItem[];
  created_at: string;
  updated_at: string;
  delivered_at?: string;
}

export interface StatusHistoryEntry {
  status: OrderStatus;
  timestamp: string;
  note: string;
  updated_by?: number;
}

export interface OrderListResponse {
  items: Order[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

// ─── Coupon ───────────────────────────────────────────────────────────────────
export interface Coupon {
  id: string | number;
  code: string;
  description?: string;
  discount_type?: "fixed" | "percentage";
  discount_value?: number;
  discount_amount: number;
  max_discount_amount?: number | null;
  promoter_commission: number;
  platform_profit: number;
  min_order_amount: number;
  max_uses?: number;
  used_count: number;
  is_active: boolean;
  valid_from: string;
  valid_until?: string;
}

// ─── Commission ───────────────────────────────────────────────────────────────
export interface Commission {
  id: string | number;
  order_id: string | number;
  coupon_id: string | number;
  promoter_id: string | number;
  amount: number;
  status: CommissionStatus;
  notes?: string;
  paid_at?: string;
  created_at: string;
  promoter?: {
    id: string | number;
    email: string;
    full_name: string;
    payout_bank_name?: string;
    payout_account_number?: string;
    payout_ifsc_code?: string;
    payout_account_holder_name?: string;
    payout_upi_id?: string;
  };
}

// ─── Merchant ─────────────────────────────────────────────────────────────────
export interface MerchantProfile {
  id: string | number;
  user_id: string | number;
  business_name: string;
  business_description?: string;
  gstin?: string;
  commission_rate: number;
  is_approved: boolean;
  logo_url?: string;
  created_at: string;
}

// ─── Admin ────────────────────────────────────────────────────────────────────
export interface AdminDashboard {
  range: "month" | "last_month" | "year";
  total_users: number;
  total_customers: number;
  total_products: number;
  total_promoters: number;
  total_orders: number;
  total_revenue: number;
  paid_orders: number;
  pending_orders: number;
  active_coupons: number;
  recent_orders: Array<Order & { customer?: { full_name?: string } | null }>;
  order_statuses: Array<{ status: string; count: number }>;
  sales_points: Array<{ key: string; label: string; revenue: number }>;
  top_products: Array<{ product_id: string | null; name: string; quantity: number; order_value: number }>;
}

// ─── Support ──────────────────────────────────────────────────────────────────
export interface AuditLog {
  id: string | number;
  performed_by: number;
  target_user_id?: number;
  action: string;
  description?: string;
  ip_address?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

// ─── Main Category & Subcategory Taxonomy ──────────────────────────────────────
export const CATEGORY_TAXONOMY: Record<string, string[]> = {
  "Living Room": [
    "Sofas & Sectionals",
    "Accent Chairs",
    "Coffee Tables",
    "TV Stands",
    "Ottomans"
  ],
  "Dining Room": [
    "Dining Tables",
    "Dining Chairs",
    "Bar Stools",
    "Sideboards"
  ],
  "Bedroom": [
    "Beds",
    "Dressers",
    "Nightstands",
    "Wardrobes"
  ]
};

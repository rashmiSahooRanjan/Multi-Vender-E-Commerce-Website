export type UserRole =
  | 'customer'
  | 'seller'
  | 'delivery_partner'
  | 'super_admin'
  | 'product_moderator'
  | 'customer_support'
  | 'finance_manager'
  | 'operations_manager';

export const ADMIN_ROLES: UserRole[] = [
  'super_admin',
  'product_moderator',
  'customer_support',
  'finance_manager',
  'operations_manager',
];

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export type OrderStatus =
  | 'pending_payment'
  | 'confirmed'
  | 'packed'
  | 'ready_for_pickup'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'return_requested'
  | 'returned'
  | 'refunded';

export type PaymentMethod = 'razorpay' | 'upi' | 'card' | 'netbanking' | 'wallet' | 'cod';
export type PaymentStatus = 'pending' | 'authorized' | 'captured' | 'failed' | 'refunded' | 'cod_pending' | 'cod_collected';

export type DeliveryStatus =
  | 'assigned'
  | 'accepted'
  | 'declined'
  | 'picked_up'
  | 'in_transit'
  | 'delivered'
  | 'failed'
  | 'cancelled';

export type OptimizationGoal = 'lowest_price' | 'fastest_delivery' | 'fewest_packages' | 'best_rated' | 'balanced';

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: {
    code: string;
    details?: unknown;
  };
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
    engine?: string;
  };
}

export interface ProductVariantDTO {
  sku: string;
  name: string;
  size?: string;
  color?: string;
  price: number;
  mrp: number;
  stock: number;
  reservedStock?: number;
  lowStockThreshold?: number;
  image?: string;
}

export interface PricePointDTO {
  date: string;
  price: number;
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount || 0);
}

export function calculateDiscountPercent(mrp: number, price: number): number {
  if (!mrp || mrp <= price) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: 'Pending Payment',
  confirmed: 'Confirmed',
  packed: 'Packed',
  ready_for_pickup: 'Ready for Pickup',
  shipped: 'Shipped',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  return_requested: 'Return Requested',
  returned: 'Returned',
  refunded: 'Refunded',
};

export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  assigned: 'Assigned',
  accepted: 'Accepted',
  declined: 'Declined',
  picked_up: 'Picked Up',
  in_transit: 'In Transit',
  delivered: 'Delivered',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export const DEFAULT_PLATFORM_COMMISSION_PERCENT = 10;
export const DEFAULT_GST_PERCENT = 18;
export const FREE_SHIPPING_THRESHOLD = 999;
export const STANDARD_SHIPPING_FEE = 49;

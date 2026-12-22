import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { DeliveryStatus, OrderStatus, PaymentMethod, PaymentStatus } from '@mosaicmarket/shared';

export interface ICartItem {
  productId: Types.ObjectId;
  variantSku?: string;
  quantity: number;
  addedAt: Date;
  savedForLater?: boolean;
}

export interface ICart extends Document {
  userId: Types.ObjectId;
  items: ICartItem[];
  couponCode?: string;
  updatedAt: Date;
}

const cartSchema = new Schema<ICart>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        variantSku: String,
        quantity: { type: Number, required: true, min: 1, max: 20 },
        addedAt: { type: Date, default: Date.now },
        savedForLater: { type: Boolean, default: false },
      },
    ],
    couponCode: String,
  },
  { timestamps: true }
);

export const Cart = mongoose.model<ICart>('Cart', cartSchema);

export interface ICoupon extends Document {
  code: string;
  title: string;
  description: string;
  discountType: 'percentage' | 'fixed';
  value: number;
  maxDiscount?: number;
  minOrderAmount: number;
  sellerId?: Types.ObjectId;
  categorySlug?: string;
  usageLimit: number;
  usedCount: number;
  validFrom: Date;
  validUntil: Date;
  isActive: boolean;
  isDemo: boolean;
}

const couponSchema = new Schema<ICoupon>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    discountType: { type: String, enum: ['percentage', 'fixed'], required: true },
    value: { type: Number, required: true, min: 1 },
    maxDiscount: { type: Number },
    minOrderAmount: { type: Number, default: 0 },
    sellerId: { type: Schema.Types.ObjectId, ref: 'SellerProfile' },
    categorySlug: { type: String },
    usageLimit: { type: Number, default: 1000 },
    usedCount: { type: Number, default: 0 },
    validFrom: { type: Date, default: Date.now },
    validUntil: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const Coupon = mongoose.model<ICoupon>('Coupon', couponSchema);

export interface IOrderItemSnapshot {
  productId: Types.ObjectId;
  storeId: Types.ObjectId;
  sellerId: Types.ObjectId;
  title: string;
  slug: string;
  image: string;
  sku: string;
  variantName?: string;
  price: number;
  mrp: number;
  quantity: number;
  subtotal: number;
  commissionRate: number;
  commissionAmount: number;
  sellerNetAmount: number;
}

export interface IOrder extends Document {
  orderNumber: string;
  userId: Types.ObjectId;
  shippingAddress: {
    fullName: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
    landmark?: string;
  };
  deliverySlot?: string;
  deliveryInstructions?: string;
  isGift?: boolean;
  giftMessage?: string;
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  deliveryOtp: string;
  idempotencyKey?: string;
  reservationExpiresAt?: Date;
  stockConfirmed: boolean;
  placedAt: Date;
  deliveredAt?: Date;
  cancelledAt?: Date;
  cancelReason?: string;
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    shippingAddress: {
      fullName: { type: String, required: true },
      phone: { type: String, required: true },
      line1: { type: String, required: true },
      line2: String,
      city: { type: String, required: true },
      state: { type: String, required: true },
      pincode: { type: String, required: true },
      landmark: String,
    },
    deliverySlot: { type: String, default: 'Standard (9 AM - 8 PM)' },
    deliveryInstructions: String,
    isGift: { type: Boolean, default: false },
    giftMessage: String,
    subtotal: { type: Number, required: true },
    discountAmount: { type: Number, default: 0 },
    couponCode: String,
    taxAmount: { type: Number, default: 0 },
    shippingAmount: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    paymentMethod: {
      type: String,
      enum: ['razorpay', 'upi', 'card', 'netbanking', 'wallet', 'cod'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'authorized', 'captured', 'failed', 'refunded', 'cod_pending', 'cod_collected'],
      default: 'pending',
      index: true,
    },
    status: {
      type: String,
      enum: [
        'pending_payment',
        'confirmed',
        'packed',
        'ready_for_pickup',
        'shipped',
        'out_for_delivery',
        'delivered',
        'cancelled',
        'return_requested',
        'returned',
        'refunded',
      ],
      default: 'pending_payment',
      index: true,
    },
    deliveryOtp: { type: String, required: true },
    idempotencyKey: { type: String, unique: true, sparse: true },
    reservationExpiresAt: Date,
    stockConfirmed: { type: Boolean, default: false },
    placedAt: { type: Date, default: Date.now },
    deliveredAt: Date,
    cancelledAt: Date,
    cancelReason: String,
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const Order = mongoose.model<IOrder>('Order', orderSchema);

export interface ISubOrder extends Document {
  subOrderNumber: string;
  orderId: Types.ObjectId;
  orderNumber: string;
  userId: Types.ObjectId;
  sellerId: Types.ObjectId;
  ownerUserId: Types.ObjectId;
  storeId: Types.ObjectId;
  storeName: string;
  items: IOrderItemSnapshot[];
  subtotal: number;
  shippingFee: number;
  commissionTotal: number;
  sellerNetTotal: number;
  status: OrderStatus;
  trackingNumber: string;
  estimatedDelivery: Date;
  timeline: { status: OrderStatus; note: string; timestamp: Date }[];
  deliveredAt?: Date;
  isDemo: boolean;
}

const subOrderSchema = new Schema<ISubOrder>(
  {
    subOrderNumber: { type: String, required: true, unique: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    orderNumber: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sellerId: { type: Schema.Types.ObjectId, ref: 'SellerProfile', required: true, index: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    storeId: { type: Schema.Types.ObjectId, ref: 'Store', required: true },
    storeName: { type: String, required: true },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        storeId: { type: Schema.Types.ObjectId, ref: 'Store', required: true },
        sellerId: { type: Schema.Types.ObjectId, ref: 'SellerProfile', required: true },
        title: String,
        slug: String,
        image: String,
        sku: String,
        variantName: String,
        price: Number,
        mrp: Number,
        quantity: Number,
        subtotal: Number,
        commissionRate: Number,
        commissionAmount: Number,
        sellerNetAmount: Number,
      },
    ],
    subtotal: { type: Number, required: true },
    shippingFee: { type: Number, default: 0 },
    commissionTotal: { type: Number, required: true },
    sellerNetTotal: { type: Number, required: true },
    status: {
      type: String,
      enum: [
        'pending_payment',
        'confirmed',
        'packed',
        'ready_for_pickup',
        'shipped',
        'out_for_delivery',
        'delivered',
        'cancelled',
        'return_requested',
        'returned',
        'refunded',
      ],
      default: 'pending_payment',
      index: true,
    },
    trackingNumber: { type: String, required: true },
    estimatedDelivery: { type: Date, required: true },
    timeline: [
      {
        status: String,
        note: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
    deliveredAt: Date,
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const SubOrder = mongoose.model<ISubOrder>('SubOrder', subOrderSchema);

export interface IPayment extends Document {
  orderId: Types.ObjectId;
  userId: Types.ObjectId;
  provider: 'razorpay' | 'simulator' | 'cod';
  providerOrderId?: string;
  providerPaymentId?: string;
  method: PaymentMethod;
  amount: number;
  currency: string;
  status: PaymentStatus;
  signatureVerified: boolean;
  webhookEventId?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: String, enum: ['razorpay', 'simulator', 'cod'], required: true },
    providerOrderId: String,
    providerPaymentId: String,
    method: {
      type: String,
      enum: ['razorpay', 'upi', 'card', 'netbanking', 'wallet', 'cod'],
      required: true,
    },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: ['pending', 'authorized', 'captured', 'failed', 'refunded', 'cod_pending', 'cod_collected'],
      default: 'pending',
    },
    signatureVerified: { type: Boolean, default: false },
    webhookEventId: { type: String, unique: true, sparse: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);

export interface IDeliveryTask extends Document {
  taskNumber: string;
  taskType: 'delivery' | 'return_pickup';
  orderId: Types.ObjectId;
  subOrderId: Types.ObjectId;
  returnRequestId?: Types.ObjectId;
  orderNumber: string;
  storeName: string;
  pickupAddress: { line1: string; city: string; pincode: string };
  dropAddress: { fullName: string; phone: string; line1: string; city: string; pincode: string };
  partnerId?: Types.ObjectId;
  partnerUserId?: Types.ObjectId;
  status: DeliveryStatus;
  isCod: boolean;
  codAmount: number;
  deliveryFeeEarned: number;
  estimatedEtaMinutes: number;
  distanceKm: number;
  currentLocation?: { lat: number; lng: number; updatedAt: Date };
  failureReason?: string;
  proofVerified: boolean;
  pickedUpAt?: Date;
  deliveredAt?: Date;
  isDemo: boolean;
}

const deliveryTaskSchema = new Schema<IDeliveryTask>(
  {
    taskNumber: { type: String, required: true, unique: true },
    taskType: { type: String, enum: ['delivery', 'return_pickup'], default: 'delivery', index: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    subOrderId: { type: Schema.Types.ObjectId, ref: 'SubOrder', required: true, index: true },
    returnRequestId: { type: Schema.Types.ObjectId, ref: 'ReturnRequest', index: true },
    orderNumber: { type: String, required: true },
    storeName: { type: String, required: true },
    pickupAddress: {
      line1: String,
      city: String,
      pincode: String,
    },
    dropAddress: {
      fullName: String,
      phone: String,
      line1: String,
      city: String,
      pincode: String,
    },
    partnerId: { type: Schema.Types.ObjectId, ref: 'DeliveryProfile', index: true },
    partnerUserId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    status: {
      type: String,
      enum: ['assigned', 'accepted', 'declined', 'picked_up', 'in_transit', 'delivered', 'failed', 'cancelled'],
      default: 'assigned',
      index: true,
    },
    isCod: { type: Boolean, default: false },
    codAmount: { type: Number, default: 0 },
    deliveryFeeEarned: { type: Number, default: 45 },
    estimatedEtaMinutes: { type: Number, default: 42 },
    distanceKm: { type: Number, default: 6.4 },
    currentLocation: {
      lat: Number,
      lng: Number,
      updatedAt: Date,
    },
    failureReason: String,
    proofVerified: { type: Boolean, default: false },
    pickedUpAt: Date,
    deliveredAt: Date,
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

deliveryTaskSchema.index({ subOrderId: 1, taskType: 1 }, { unique: true });

export const DeliveryTask = mongoose.model<IDeliveryTask>('DeliveryTask', deliveryTaskSchema);

export interface IReturnRequest extends Document {
  returnNumber: string;
  orderId: Types.ObjectId;
  subOrderId: Types.ObjectId;
  userId: Types.ObjectId;
  sellerId: Types.ObjectId;
  type: 'return' | 'replacement' | 'refund';
  reason: string;
  description?: string;
  amount: number;
  status:
    | 'requested'
    | 'approved'
    | 'pickup_scheduled'
    | 'rejected'
    | 'picked_up'
    | 'delivered_to_seller'
    | 'refunded'
    | 'replaced';
  returnOtp: string;
  timeline: { status: string; note: string; timestamp: Date }[];
  adminNote?: string;
  processedAt?: Date;
  refundedAt?: Date;
  isDemo: boolean;
}

const returnRequestSchema = new Schema<IReturnRequest>(
  {
    returnNumber: { type: String, required: true, unique: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    subOrderId: { type: Schema.Types.ObjectId, ref: 'SubOrder', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sellerId: { type: Schema.Types.ObjectId, ref: 'SellerProfile', required: true, index: true },
    type: { type: String, enum: ['return', 'replacement', 'refund'], default: 'return' },
    reason: { type: String, required: true },
    description: String,
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['requested', 'approved', 'pickup_scheduled', 'rejected', 'picked_up', 'delivered_to_seller', 'refunded', 'replaced'],
      default: 'requested',
      index: true,
    },
    returnOtp: { type: String, required: true },
    timeline: [
      {
        status: String,
        note: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
    adminNote: String,
    processedAt: Date,
    refundedAt: Date,
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const ReturnRequest = mongoose.model<IReturnRequest>('ReturnRequest', returnRequestSchema);

export interface ISettlement extends Document {
  settlementNumber: string;
  sellerId: Types.ObjectId;
  storeName: string;
  grossSales: number;
  commissionDeducted: number;
  refundsDeducted: number;
  netPayable: number;
  status: 'pending' | 'processing' | 'paid';
  referenceNote?: string;
  paidAt?: Date;
  periodLabel: string;
  isDemo: boolean;
}

const settlementSchema = new Schema<ISettlement>(
  {
    settlementNumber: { type: String, required: true, unique: true },
    sellerId: { type: Schema.Types.ObjectId, ref: 'SellerProfile', required: true, index: true },
    storeName: { type: String, required: true },
    grossSales: { type: Number, required: true },
    commissionDeducted: { type: Number, required: true },
    refundsDeducted: { type: Number, default: 0 },
    netPayable: { type: Number, required: true },
    status: { type: String, enum: ['pending', 'processing', 'paid'], default: 'pending' },
    referenceNote: String,
    paidAt: Date,
    periodLabel: { type: String, default: 'Current Cycle' },
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const Settlement = mongoose.model<ISettlement>('Settlement', settlementSchema);

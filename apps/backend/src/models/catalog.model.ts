import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { ApprovalStatus } from '@mosaicmarket/shared';

export interface ICategory extends Document {
  name: string;
  slug: string;
  description?: string;
  image?: string;
  icon?: string;
  commissionRate: number;
  featured: boolean;
  sortOrder: number;
  subcategories: string[];
}

const categorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    description: { type: String },
    image: { type: String },
    icon: { type: String },
    commissionRate: { type: Number, default: 10 },
    featured: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    subcategories: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const Category = mongoose.model<ICategory>('Category', categorySchema);

export interface IStore extends Document {
  sellerId: Types.ObjectId;
  ownerUserId: Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  logo?: string;
  banner?: string;
  category: string;
  city: string;
  state: string;
  pincode: string;
  openingHours: string;
  localPickupEnabled: boolean;
  coordinates?: { lat: number; lng: number };
  rating: number;
  totalRatings: number;
  followersCount: number;
  isFeatured: boolean;
  isActive: boolean;
  responseTimeHours: number;
  fulfillmentScore: number;
  isDemo: boolean;
}

const storeSchema = new Schema<IStore>(
  {
    sellerId: { type: Schema.Types.ObjectId, ref: 'SellerProfile', required: true, index: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    description: { type: String, default: '' },
    logo: { type: String },
    banner: { type: String },
    category: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true, index: true },
    openingHours: { type: String, default: '9:00 AM - 9:00 PM' },
    localPickupEnabled: { type: Boolean, default: false },
    coordinates: {
      lat: Number,
      lng: Number,
    },
    rating: { type: Number, default: 4.5, min: 0, max: 5 },
    totalRatings: { type: Number, default: 0 },
    followersCount: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    responseTimeHours: { type: Number, default: 2 },
    fulfillmentScore: { type: Number, default: 96 },
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const Store = mongoose.model<IStore>('Store', storeSchema);

export interface IProductVariant {
  sku: string;
  name: string;
  size?: string;
  color?: string;
  price: number;
  mrp: number;
  stock: number;
  reservedStock: number;
  lowStockThreshold: number;
  image?: string;
}

export interface IProduct extends Document {
  _id: Types.ObjectId;
  sellerId: Types.ObjectId;
  ownerUserId: Types.ObjectId;
  storeId: Types.ObjectId;
  categoryId: Types.ObjectId;
  categorySlug: string;
  subcategory?: string;
  brand: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  highlights: string[];
  images: string[];
  videoUrl?: string;
  price: number;
  mrp: number;
  discountPercent: number;
  stock: number;
  reservedStock: number;
  lowStockThreshold: number;
  sku: string;
  variants: IProductVariant[];
  specifications: Record<string, string>;
  compatibilityTags: string[];
  tags: string[];
  missionTags: string[];
  occasionTags: string[];
  styleTags: string[];
  colorPalette: string[];
  warranty: string;
  returnPolicyDays: number;
  isReturnable: boolean;
  isReplaceable: boolean;
  isSubscriptionEligible: boolean;
  deliveryDays: number;
  shippingFee: number;
  weightKg: number;
  ecoScore: number;
  carbonKg: number;
  isLocalHandmade: boolean;
  isFlashSale: boolean;
  flashSaleEndsAt?: Date;
  isFeatured: boolean;
  isRefurbished: boolean;
  approvalStatus: ApprovalStatus;
  rejectionReason?: string;
  isActive: boolean;
  rating: number;
  reviewCount: number;
  soldCount: number;
  viewsCount: number;
  serviceablePincodes: string[];
  priceHistory: { date: Date; price: number }[];
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const variantSchema = new Schema<IProductVariant>(
  {
    sku: { type: String, required: true },
    name: { type: String, required: true },
    size: String,
    color: String,
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, required: true, min: 0 },
    stock: { type: Number, required: true, min: 0 },
    reservedStock: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 5 },
    image: String,
  },
  { _id: false }
);

const productSchema = new Schema<IProduct>(
  {
    sellerId: { type: Schema.Types.ObjectId, ref: 'SellerProfile', required: true, index: true },
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    storeId: { type: Schema.Types.ObjectId, ref: 'Store', required: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    categorySlug: { type: String, required: true, index: true },
    subcategory: { type: String },
    brand: { type: String, required: true, trim: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    shortDescription: { type: String, default: '' },
    description: { type: String, required: true },
    highlights: { type: [String], default: [] },
    images: { type: [String], default: [] },
    videoUrl: { type: String },
    price: { type: Number, required: true, min: 0, index: true },
    mrp: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 95 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    reservedStock: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 8 },
    sku: { type: String, required: true, unique: true },
    variants: { type: [variantSchema], default: [] },
    specifications: { type: Schema.Types.Mixed, default: {} },
    compatibilityTags: { type: [String], default: [], index: true },
    tags: { type: [String], default: [], index: true },
    missionTags: { type: [String], default: [], index: true },
    occasionTags: { type: [String], default: [] },
    styleTags: { type: [String], default: [] },
    colorPalette: { type: [String], default: [] },
    warranty: { type: String, default: '1 Year Manufacturer Warranty' },
    returnPolicyDays: { type: Number, default: 7 },
    isReturnable: { type: Boolean, default: true },
    isReplaceable: { type: Boolean, default: true },
    isSubscriptionEligible: { type: Boolean, default: false },
    deliveryDays: { type: Number, default: 3, min: 1 },
    shippingFee: { type: Number, default: 0, min: 0 },
    weightKg: { type: Number, default: 0.6 },
    ecoScore: { type: Number, default: 75, min: 1, max: 100 },
    carbonKg: { type: Number, default: 2.1 },
    isLocalHandmade: { type: Boolean, default: false },
    isFlashSale: { type: Boolean, default: false, index: true },
    flashSaleEndsAt: { type: Date },
    isFeatured: { type: Boolean, default: false, index: true },
    isRefurbished: { type: Boolean, default: false },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'suspended'],
      default: 'pending',
      index: true,
    },
    rejectionReason: { type: String },
    isActive: { type: Boolean, default: true, index: true },
    rating: { type: Number, default: 0, min: 0, max: 5, index: true },
    reviewCount: { type: Number, default: 0 },
    soldCount: { type: Number, default: 0, index: true },
    viewsCount: { type: Number, default: 0 },
    serviceablePincodes: { type: [String], default: ['*'] },
    priceHistory: [
      {
        date: { type: Date, required: true },
        price: { type: Number, required: true },
      },
    ],
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

productSchema.index({ title: 'text', description: 'text', brand: 'text', tags: 'text', shortDescription: 'text' });

export const Product = mongoose.model<IProduct>('Product', productSchema);

export interface IInventoryLog extends Document {
  productId: Types.ObjectId;
  sellerId: Types.ObjectId;
  change: number;
  previousStock: number;
  newStock: number;
  reason: 'restock' | 'order_reserved' | 'order_confirmed' | 'order_cancelled' | 'reservation_expired' | 'manual_adjustment' | 'return';
  referenceId?: string;
  note?: string;
  createdAt: Date;
}

const inventoryLogSchema = new Schema<IInventoryLog>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    sellerId: { type: Schema.Types.ObjectId, ref: 'SellerProfile', required: true, index: true },
    change: { type: Number, required: true },
    previousStock: { type: Number, required: true },
    newStock: { type: Number, required: true },
    reason: {
      type: String,
      enum: ['restock', 'order_reserved', 'order_confirmed', 'order_cancelled', 'reservation_expired', 'manual_adjustment', 'return'],
      required: true,
    },
    referenceId: String,
    note: String,
  },
  { timestamps: true }
);

export const InventoryLog = mongoose.model<IInventoryLog>('InventoryLog', inventoryLogSchema);

import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { ApprovalStatus, UserRole } from '@mosaicmarket/shared';

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: UserRole;
  avatar?: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  status: 'active' | 'suspended' | 'deleted';
  language: string;
  preferences: {
    personalizationEnabled: boolean;
    notificationsEmail: boolean;
    notificationsPush: boolean;
    notificationsSms: boolean;
    preferredCategories: string[];
    budgetTier: 'budget' | 'mid' | 'premium';
  };
  loyaltyPoints: number;
  loyaltyTier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
  referralCode: string;
  referredBy?: Types.ObjectId;
  isDemo: boolean;
  recentlyViewed: Types.ObjectId[];
  followedStores: Types.ObjectId[];
  searchHistory: { query: string; createdAt: Date }[];
  resetPasswordToken?: string;
  resetPasswordExpires?: Date;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: [
        'customer',
        'seller',
        'delivery_partner',
        'super_admin',
        'product_moderator',
        'customer_support',
        'finance_manager',
        'operations_manager',
      ],
      default: 'customer',
      index: true,
    },
    avatar: { type: String },
    isEmailVerified: { type: Boolean, default: false },
    isPhoneVerified: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'suspended', 'deleted'], default: 'active', index: true },
    language: { type: String, default: 'en' },
    preferences: {
      personalizationEnabled: { type: Boolean, default: true },
      notificationsEmail: { type: Boolean, default: true },
      notificationsPush: { type: Boolean, default: true },
      notificationsSms: { type: Boolean, default: false },
      preferredCategories: { type: [String], default: [] },
      budgetTier: { type: String, enum: ['budget', 'mid', 'premium'], default: 'mid' },
    },
    loyaltyPoints: { type: Number, default: 100, min: 0 },
    loyaltyTier: { type: String, enum: ['Bronze', 'Silver', 'Gold', 'Platinum'], default: 'Bronze' },
    referralCode: { type: String, unique: true, sparse: true },
    referredBy: { type: Schema.Types.ObjectId, ref: 'User' },
    isDemo: { type: Boolean, default: false, index: true },
    recentlyViewed: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    followedStores: [{ type: Schema.Types.ObjectId, ref: 'Store' }],
    searchHistory: [
      {
        query: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    resetPasswordToken: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>('User', userSchema);

export interface IRefreshSession extends Document {
  userId: Types.ObjectId;
  tokenHash: string;
  userAgent?: string;
  ip?: string;
  expiresAt: Date;
  revokedAt?: Date;
  createdAt: Date;
}

const refreshSessionSchema = new Schema<IRefreshSession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    userAgent: { type: String },
    ip: { type: String },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    revokedAt: { type: Date },
  },
  { timestamps: true }
);

export const RefreshSession = mongoose.model<IRefreshSession>('RefreshSession', refreshSessionSchema);

export interface IAddress extends Document {
  userId: Types.ObjectId;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  landmark?: string;
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
  coordinates?: { lat: number; lng: number };
}

const addressSchema = new Schema<IAddress>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    label: { type: String, default: 'Home' },
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true, index: true },
    landmark: { type: String },
    isDefaultShipping: { type: Boolean, default: false },
    isDefaultBilling: { type: Boolean, default: false },
    coordinates: {
      lat: Number,
      lng: Number,
    },
  },
  { timestamps: true }
);

export const Address = mongoose.model<IAddress>('Address', addressSchema);

export interface ISellerProfile extends Document {
  userId: Types.ObjectId;
  businessName: string;
  ownerName: string;
  businessCategory: string;
  gstNumber?: string;
  businessAddress: {
    line1: string;
    city: string;
    state: string;
    pincode: string;
  };
  contactEmail: string;
  contactPhone: string;
  bankDetails: {
    accountHolder: string;
    bankName: string;
    accountLast4: string;
    ifsc: string;
  };
  verificationDocs: string[];
  approvalStatus: ApprovalStatus;
  rejectionReason?: string;
  commissionRate: number;
  totalEarnings: number;
  pendingBalance: number;
  paidOutTotal: number;
  approvedAt?: Date;
  isDemo: boolean;
}

const sellerProfileSchema = new Schema<ISellerProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    businessName: { type: String, required: true, trim: true },
    ownerName: { type: String, required: true },
    businessCategory: { type: String, required: true },
    gstNumber: { type: String },
    businessAddress: {
      line1: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      pincode: { type: String, required: true },
    },
    contactEmail: { type: String, required: true },
    contactPhone: { type: String, required: true },
    bankDetails: {
      accountHolder: { type: String, default: '' },
      bankName: { type: String, default: '' },
      accountLast4: { type: String, default: '' },
      ifsc: { type: String, default: '' },
    },
    verificationDocs: { type: [String], default: [] },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'suspended'],
      default: 'pending',
      index: true,
    },
    rejectionReason: { type: String },
    commissionRate: { type: Number, default: 10, min: 0, max: 50 },
    totalEarnings: { type: Number, default: 0 },
    pendingBalance: { type: Number, default: 0 },
    paidOutTotal: { type: Number, default: 0 },
    approvedAt: { type: Date },
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const SellerProfile = mongoose.model<ISellerProfile>('SellerProfile', sellerProfileSchema);

export interface IDeliveryProfile extends Document {
  userId: Types.ObjectId;
  vehicleType: 'bicycle' | 'scooter' | 'motorcycle' | 'van';
  vehicleNumber: string;
  licenseNumber: string;
  servicePincodes: string[];
  city: string;
  isOnline: boolean;
  approvalStatus: ApprovalStatus;
  rejectionReason?: string;
  rating: number;
  completedDeliveries: number;
  failedDeliveries: number;
  totalEarnings: number;
  currentLocation?: { lat: number; lng: number; updatedAt: Date };
  maxActiveCapacity: number;
  bankDetails?: {
    accountHolder: string;
    accountLast4: string;
    ifsc: string;
  };
  isDemo: boolean;
}

const deliveryProfileSchema = new Schema<IDeliveryProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    vehicleType: { type: String, enum: ['bicycle', 'scooter', 'motorcycle', 'van'], default: 'motorcycle' },
    vehicleNumber: { type: String, required: true },
    licenseNumber: { type: String, required: true },
    servicePincodes: { type: [String], default: ['751001', '751002', '751003', '560001', '110001', '400001'] },
    city: { type: String, required: true },
    isOnline: { type: Boolean, default: true, index: true },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'suspended'],
      default: 'pending',
      index: true,
    },
    rejectionReason: { type: String },
    rating: { type: Number, default: 4.8 },
    completedDeliveries: { type: Number, default: 0 },
    failedDeliveries: { type: Number, default: 0 },
    totalEarnings: { type: Number, default: 0 },
    currentLocation: {
      lat: Number,
      lng: Number,
      updatedAt: Date,
    },
    maxActiveCapacity: { type: Number, default: 5 },
    bankDetails: {
      accountHolder: String,
      accountLast4: String,
      ifsc: String,
    },
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const DeliveryProfile = mongoose.model<IDeliveryProfile>('DeliveryProfile', deliveryProfileSchema);

import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IWishlist extends Document {
  userId: Types.ObjectId;
  productIds: Types.ObjectId[];
}

const wishlistSchema = new Schema<IWishlist>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    productIds: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
  },
  { timestamps: true }
);

export const Wishlist = mongoose.model<IWishlist>('Wishlist', wishlistSchema);

export interface IReview extends Document {
  productId: Types.ObjectId;
  userId: Types.ObjectId;
  userName: string;
  rating: number;
  title: string;
  comment: string;
  images: string[];
  verifiedPurchase: boolean;
  helpfulCount: number;
  suspiciousSignal: boolean;
  suspiciousReason?: string;
  createdAt: Date;
}

const reviewSchema = new Schema<IReview>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, required: true, maxlength: 140 },
    comment: { type: String, required: true, maxlength: 2000 },
    images: { type: [String], default: [] },
    verifiedPurchase: { type: Boolean, default: false },
    helpfulCount: { type: Number, default: 0 },
    suspiciousSignal: { type: Boolean, default: false },
    suspiciousReason: String,
  },
  { timestamps: true }
);

export const Review = mongoose.model<IReview>('Review', reviewSchema);

export interface IProductQuestion extends Document {
  productId: Types.ObjectId;
  userId: Types.ObjectId;
  userName: string;
  question: string;
  answer?: string;
  answeredBy?: string;
  answeredAt?: Date;
}

const productQuestionSchema = new Schema<IProductQuestion>(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    question: { type: String, required: true },
    answer: String,
    answeredBy: String,
    answeredAt: Date,
  },
  { timestamps: true }
);

export const ProductQuestion = mongoose.model<IProductQuestion>('ProductQuestion', productQuestionSchema);

export interface INotification extends Document {
  userId: Types.ObjectId;
  type: 'order' | 'delivery' | 'return' | 'promotion' | 'price_drop' | 'stock' | 'system' | 'support';
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['order', 'delivery', 'return', 'promotion', 'price_drop', 'stock', 'system', 'support'],
      default: 'system',
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    link: String,
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);

export interface ISupportTicket extends Document {
  ticketNumber: string;
  userId: Types.ObjectId;
  userName: string;
  category: 'order' | 'payment' | 'delivery' | 'return' | 'account' | 'seller' | 'other';
  priority: 'low' | 'medium' | 'high';
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  orderNumber?: string;
  replies: { senderName: string; senderRole: string; text: string; createdAt: Date }[];
}

const supportTicketSchema = new Schema<ISupportTicket>(
  {
    ticketNumber: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userName: { type: String, required: true },
    category: {
      type: String,
      enum: ['order', 'payment', 'delivery', 'return', 'account', 'seller', 'other'],
      default: 'other',
    },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    subject: { type: String, required: true },
    message: { type: String, required: true },
    status: { type: String, enum: ['open', 'in_progress', 'resolved', 'closed'], default: 'open' },
    orderNumber: String,
    replies: [
      {
        senderName: String,
        senderRole: String,
        text: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const SupportTicket = mongoose.model<ISupportTicket>('SupportTicket', supportTicketSchema);

export interface ICommunityRoom extends Document {
  code: string;
  title: string;
  description: string;
  hostUserId: Types.ObjectId;
  hostName: string;
  budget?: number;
  occasion?: string;
  members: { userId?: Types.ObjectId; name: string }[];
  sharedProducts: {
    productId: Types.ObjectId;
    addedBy: string;
    votes: string[];
    note?: string;
  }[];
  messages: { senderName: string; text: string; createdAt: Date }[];
  isPublic: boolean;
  isDemo: boolean;
}

const communityRoomSchema = new Schema<ICommunityRoom>(
  {
    code: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    hostUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    hostName: { type: String, required: true },
    budget: Number,
    occasion: String,
    members: [{ userId: { type: Schema.Types.ObjectId, ref: 'User' }, name: String }],
    sharedProducts: [
      {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        addedBy: String,
        votes: { type: [String], default: [] },
        note: String,
      },
    ],
    messages: [
      {
        senderName: String,
        text: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
    isPublic: { type: Boolean, default: true },
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const CommunityRoom = mongoose.model<ICommunityRoom>('CommunityRoom', communityRoomSchema);

export interface IGroupBuyCampaign extends Document {
  title: string;
  productId: Types.ObjectId;
  groupPrice: number;
  regularPrice: number;
  minParticipants: number;
  maxParticipants: number;
  participants: { userId: Types.ObjectId; name: string; joinedAt: Date }[];
  endsAt: Date;
  status: 'active' | 'completed' | 'expired';
  isDemo: boolean;
}

const groupBuySchema = new Schema<IGroupBuyCampaign>(
  {
    title: { type: String, required: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    groupPrice: { type: Number, required: true },
    regularPrice: { type: Number, required: true },
    minParticipants: { type: Number, default: 3 },
    maxParticipants: { type: Number, default: 25 },
    participants: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User' },
        name: String,
        joinedAt: { type: Date, default: Date.now },
      },
    ],
    endsAt: { type: Date, required: true },
    status: { type: String, enum: ['active', 'completed', 'expired'], default: 'active' },
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const GroupBuyCampaign = mongoose.model<IGroupBuyCampaign>('GroupBuyCampaign', groupBuySchema);

export interface IAuditLog extends Document {
  actorUserId?: Types.ObjectId;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
  isDemo: boolean;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true },
    entityId: String,
    details: { type: Schema.Types.Mixed, default: {} },
    isDemo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);

export interface IPlatformSetting extends Document {
  key: string;
  defaultCommissionRate: number;
  taxPercent: number;
  freeShippingThreshold: number;
  standardShippingFee: number;
  returnWindowDays: number;
  loyaltyPointsPerHundred: number;
  maintenanceMode: boolean;
}

const platformSettingSchema = new Schema<IPlatformSetting>(
  {
    key: { type: String, unique: true, default: 'global' },
    defaultCommissionRate: { type: Number, default: 10 },
    taxPercent: { type: Number, default: 18 },
    freeShippingThreshold: { type: Number, default: 999 },
    standardShippingFee: { type: Number, default: 49 },
    returnWindowDays: { type: Number, default: 7 },
    loyaltyPointsPerHundred: { type: Number, default: 2 },
    maintenanceMode: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const PlatformSetting = mongoose.model<IPlatformSetting>('PlatformSetting', platformSettingSchema);

export interface IPriceAlert extends Document {
  userId: Types.ObjectId;
  productId: Types.ObjectId;
  targetPrice: number;
  alertType: 'price_drop' | 'back_in_stock';
  triggered: boolean;
}

const priceAlertSchema = new Schema<IPriceAlert>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    targetPrice: { type: Number, default: 0 },
    alertType: { type: String, enum: ['price_drop', 'back_in_stock'], default: 'price_drop' },
    triggered: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const PriceAlert = mongoose.model<IPriceAlert>('PriceAlert', priceAlertSchema);

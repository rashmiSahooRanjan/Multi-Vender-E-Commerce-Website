# Database Design — MosaicMarket AI (MongoDB + Mongoose)

## Multi-Vendor Core Separation
- **`User`**: Core identity, hashed password (`bcryptjs`), role enum, loyalty tier/points, referral code, recently viewed, followed stores.
- **`SellerProfile` & `Store`**: Independent business verification state (`pending` → `approved` → `rejected` / `suspended`), configurable commission rate, financial balances (`pendingBalance`, `paidOutTotal`), local pickup support.
- **`DeliveryProfile`**: Vehicle & license metadata, service PIN codes, duty toggle (`isOnline`), location coordinates updated only while on duty.
- **`Product` & `InventoryLog`**: Seller/store ownership, variants, specs, `compatibilityTags`, `missionTags`, `ecoScore`, `carbonKg`, `priceHistory`, and full stock movement audit log.
- **`Order` → `SubOrder` → `Payment` → `DeliveryTask`**: One parent customer order splits automatically into seller-specific `SubOrder` documents with independent fulfillment timelines, commissions, tracking numbers, and delivery tasks.
- **`Review` & `ProductQuestion`**: Tracks `verifiedPurchase` and moderation flags (`suspiciousSignal`) feeding AI Trust Lens.
- **`CommunityRoom` & `GroupBuyCampaign`**: Shared shopping rooms with voting/chat and participant-validated group-buy drops.
- **`AuditLog`, `Settlement`, `ReturnRequest`, `SupportTicket`, `Notification`, `PlatformSetting`**: Full operational governance & auditable history.

export type Role = 'CUSTOMER' | 'SELLER' | 'ADMIN';

export interface User {
  id: string; name: string; email: string; phone?: string | null; role: Role; avatarUrl?: string | null;
  emailVerified: boolean; mfaEnabled: boolean; mfaSetupRequired?: boolean; createdAt: string;
  sellerProfile?: { id: string; slug: string; businessName: string; status: SellerStatus; isVerified: boolean } | null;
}
export type SellerStatus = 'DRAFT' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export interface SellerMini { id: string; businessName: string; slug: string; city: string; state?: string; isVerified: boolean }

export interface ProductCard {
  id: string; title: string; slug: string; basePrice: number; isCustomizable: boolean; madeToOrder: boolean; productionDays: number;
  ratingAvg: string | number; ratingCount: number; garmentType: string; tags: string[];
  images: { url: string; alt: string }[]; category: { name: string; slug: string }; seller: SellerMini;
}

export type OptionType = 'FABRIC' | 'COLOR' | 'STYLE' | 'NECKLINE' | 'SLEEVE' | 'LENGTH' | 'FIT' | 'PATTERN' | 'EMBROIDERY';
export interface CustomizationOption { id: string; type: OptionType; label: string; value: string; priceDelta: number; fabric?: { texture: string | null } | null; color?: { hex: string } | null }

export interface ProductDetail extends Omit<ProductCard, 'images' | 'seller'> {
  description: string; sizes: string[]; returnPolicy: 'STANDARD_RETURN' | 'ALTERATION_ONLY' | 'NO_RETURN'; sellerId: string;
  images: { id: string; url: string; alt: string }[]; options: CustomizationOption[]; inventory: { size: string; quantity: number }[];
  seller: Designer;
}

export interface Designer extends SellerMini {
  sellerType: 'DESIGNER' | 'TAILOR' | 'BOUTIQUE' | 'CREATOR'; tagline?: string | null; bio?: string | null; specializations: string[]; services: string[];
  experienceYears: number; startingPrice: number; pricingInfo?: string | null; avatarUrl?: string | null; coverUrl?: string | null;
  ratingAvg: string | number; ratingCount: number; verifiedAt?: string | null; createdAt: string; capacity?: { avgProductionDays: number } | null;
  portfolio?: { id?: string; imageUrl: string; title: string; description?: string | null }[]; load?: { level: LoadLevel };
}
export type LoadLevel = 'available' | 'busy' | 'full' | 'paused';

export type OrderStatus = 'PLACED' | 'PAYMENT_CONFIRMED' | 'SELLER_ACCEPTED' | 'MATERIAL_PREPARATION' | 'CUTTING' | 'STITCHING' | 'EMBROIDERY' | 'QUALITY_CHECK' | 'PACKAGING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'REJECTED';

export interface Review { id: string; rating: number; text?: string | null; createdAt: string; customer: { name: string }; product?: { title: string } }

export interface CartLine {
  id: string; quantity: number; size: string | null; notes: string | null; quoteId: string | null; measurement: { id: string; label: string } | null;
  unitPrice: number; lineTotal: number; selected: { type: string; label: string; priceDelta: number }[]; problem: string | null;
  product: { id: string; title: string; slug: string; image: string | null; garmentType: string; productionDays: number; seller: SellerMini };
}
export interface Cart { lines: CartLine[]; subtotal: number; count: number }

export interface Address { id: string; label: string; fullName: string; phone: string; line1: string; line2?: string | null; city: string; state: string; postalCode: string; isDefault: boolean }
export interface Measurement { id: string; label: string; unit: string; chest?: string | null; waist?: string | null; hips?: string | null; shoulder?: string | null; sleeveLength?: string | null; inseam?: string | null; height?: string | null; notes?: string | null }

export interface OrderDetail {
  id: string; orderNumber: string; status: OrderStatus; statusLabel: string; subtotal: number; shippingFee: number; total: number;
  commissionAmount?: number; sellerEarning?: number; commissionRate?: string; createdAt: string; estimatedDeliveryDate: string | null; deliveredAt: string | null;
  trackingCarrier: string | null; trackingNumber: string | null; cancelReason: string | null; customerId: string;
  shippingAddress: { fullName: string; phone: string; line1: string; line2?: string; city: string; state: string; postalCode: string };
  items: { id: string; productId: string; title: string; imageUrl: string | null; size: string | null; quantity: number; unitPrice: number; lineTotal: number; notes: string | null; measurementSnapshot: Record<string, string | null> | null; customizations: { id: string; type: string; label: string; priceDelta: number }[] }[];
  stages: { id: string; status: OrderStatus; note: string | null; createdAt: string }[];
  payment: { id: string; status: string; method: string | null; amount: number; refundedAmount: number } | null;
  refunds: { id: string; amount: number; status: string; reason: string; createdAt: string }[];
  seller: SellerMini; customer: { id: string; name: string };
  reviews: { id: string; productId: string; rating: number }[];
  disputes: { id: string; type: string; reason: string; description: string; status: string; sellerResponse: string | null; resolution: string | null; resolutionNote: string | null; createdAt: string; evidence: { id: string; note: string; createdAt: string }[] }[];
  allowedTransitions: OrderStatus[];
}

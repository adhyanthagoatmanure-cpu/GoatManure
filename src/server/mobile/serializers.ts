import { normalizeProductImages } from "@/lib/utils";

type VariantLike = {
  id: string;
  weightLabel: string;
  weightValue?: number;
  weightUnit?: string;
  originalPrice: number;
  offerPrice: number;
  stock: number;
  isDefault?: boolean;
};

type ProductLike = {
  id: string;
  name: string;
  slug: string;
  shortDescription: string | null;
  description?: string;
  howToUse?: string | null;
  shippingInfo?: string | null;
  images: unknown;
  avgRating: number;
  reviewCount: number;
  featured?: boolean;
  category?: { name: string; slug: string } | null;
  variants?: VariantLike[];
  benefits?: Array<{ id: string; title: string; icon: string | null }>;
  reviews?: Array<{
    id: string;
    authorName: string;
    rating: number;
    comment: string;
    createdAt: Date;
  }>;
};

export function formatPrice(amount: number) {
  return {
    amount,
    currency: "INR",
    display: new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount),
  };
}

export function formatProduct(product: ProductLike) {
  const images = normalizeProductImages(product.images);
  const variants = product.variants?.map(formatVariant) ?? [];
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    shortDescription: product.shortDescription,
    images,
    image: images[0] ?? null,
    avgRating: product.avgRating,
    reviewCount: product.reviewCount,
    featured: product.featured ?? false,
    category: product.category ?? null,
    variants,
    price: variants.length ? {
      min: formatPrice(Math.min(...variants.map((variant) => variant.offerPrice.amount))),
      max: formatPrice(Math.max(...variants.map((variant) => variant.offerPrice.amount))),
    } : null,
  };
}

export function formatProductDetails(product: ProductLike) {
  return {
    ...formatProduct(product),
    description: product.description ?? "",
    howToUse: product.howToUse ?? null,
    shippingInfo: product.shippingInfo ?? null,
    benefits: product.benefits ?? [],
    reviews: (product.reviews ?? []).map((review) => ({
      id: review.id,
      authorName: review.authorName,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt.toISOString(),
    })),
  };
}

export function formatVariant(variant: VariantLike) {
  return {
    id: variant.id,
    weightLabel: variant.weightLabel,
    weightValue: variant.weightValue ?? null,
    weightUnit: variant.weightUnit ?? null,
    originalPrice: formatPrice(variant.originalPrice),
    offerPrice: formatPrice(variant.offerPrice),
    stock: variant.stock,
    inStock: variant.stock > 0,
    isDefault: variant.isDefault ?? false,
  };
}

export function formatCartLine(line: {
  variantId: string;
  productId: string;
  productName: string;
  productSlug: string;
  image: string | null;
  weightLabel: string;
  unitPrice: number;
  originalPrice: number;
  quantity: number;
  lineTotal: number;
  availableStock: number;
}) {
  return {
    ...line,
    unitPrice: formatPrice(line.unitPrice),
    originalPrice: formatPrice(line.originalPrice),
    lineTotal: formatPrice(line.lineTotal),
  };
}

export function formatOrder(order: {
  id: string;
  orderNumber: string;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  shipmentStatus: string;
  trackingNumber: string | null;
  shippingProvider: string | null;
  shippingSnapshot: unknown;
  createdAt: Date;
  items: Array<{
    id: string;
    productName: string;
    weightLabel: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }>;
  statusHistory?: Array<{ status: string; createdAt: Date }>;
  payment?: { provider: string; status: string; amount: number } | null;
}) {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    subtotal: formatPrice(order.subtotal),
    discountAmount: formatPrice(order.discountAmount),
    shippingFee: formatPrice(order.shippingFee),
    totalAmount: formatPrice(order.totalAmount),
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    shipmentStatus: order.shipmentStatus,
    trackingNumber: order.trackingNumber,
    shippingProvider: order.shippingProvider,
    shippingAddress: order.shippingSnapshot,
    createdAt: order.createdAt.toISOString(),
    items: order.items.map((item) => ({
      ...item,
      unitPrice: formatPrice(item.unitPrice),
      lineTotal: formatPrice(item.lineTotal),
    })),
    statusHistory: (order.statusHistory ?? []).map((entry) => ({
      status: entry.status,
      createdAt: entry.createdAt.toISOString(),
    })),
    payment: order.payment ? {
      provider: order.payment.provider,
      status: order.payment.status,
      amount: formatPrice(order.payment.amount),
    } : null,
  };
}

export function formatTestimonial(testimonial: {
  id: string;
  customerName: string;
  location: string | null;
  rating: number;
  review: string;
  image: string | null;
  isDemo: boolean;
}) {
  return {
    ...testimonial,
    isDemo: testimonial.isDemo,
  };
}

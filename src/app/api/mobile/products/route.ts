import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { jsonError, jsonOk } from "@/server/mobile/http";
import { formatProduct } from "@/server/mobile/serializers";

export const dynamic = "force-dynamic";

function numberParam(value: string | null, fallback: number, max: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, max) : null;
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const page = numberParam(params.get("page"), 1, 100_000);
  const pageSize = numberParam(params.get("pageSize"), 12, 50);
  const minPrice = params.has("minPrice") ? Number(params.get("minPrice")) : undefined;
  const maxPrice = params.has("maxPrice") ? Number(params.get("maxPrice")) : undefined;
  const sort = params.get("sort") ?? "newest";
  if (page === null || pageSize === null ||
      (minPrice !== undefined && (!Number.isFinite(minPrice) || minPrice < 0)) ||
      (maxPrice !== undefined && (!Number.isFinite(maxPrice) || maxPrice < 0)) ||
      (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) ||
      !["newest", "price_asc", "price_desc", "rating"].includes(sort)) {
    return jsonError("Invalid catalogue filters.", 400, { code: "INVALID_FILTERS" });
  }

  const query = params.get("q")?.trim().slice(0, 100);
  const category = params.get("category")?.trim();
  const variantPrice: Prisma.ProductVariantWhereInput = {
    ...(minPrice !== undefined ? { offerPrice: { gte: minPrice } } : {}),
    ...(maxPrice !== undefined ? { offerPrice: { lte: maxPrice } } : {}),
  };
  const where: Prisma.ProductWhereInput = {
    status: "ACTIVE",
    ...(query ? { OR: [{ name: { contains: query } }, { shortDescription: { contains: query } }] } : {}),
    ...(category ? { category: { slug: category } } : {}),
    ...(minPrice !== undefined || maxPrice !== undefined ? { variants: { some: variantPrice } } : {}),
  };

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    sort === "rating" ? { avgRating: "desc" } : { createdAt: "desc" };
  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true, name: true, slug: true, shortDescription: true, images: true,
        avgRating: true, reviewCount: true, featured: true,
        category: { select: { name: true, slug: true } },
        variants: {
          orderBy: { sortOrder: "asc" },
          select: { id: true, weightLabel: true, weightValue: true, weightUnit: true, originalPrice: true, offerPrice: true, stock: true, isDefault: true },
        },
      },
    }),
    prisma.product.count({ where }),
  ]);

  if (sort === "price_asc" || sort === "price_desc") {
    products.sort((a, b) => {
      const aPrice = Math.min(...a.variants.map((variant) => variant.offerPrice), Number.POSITIVE_INFINITY);
      const bPrice = Math.min(...b.variants.map((variant) => variant.offerPrice), Number.POSITIVE_INFINITY);
      return sort === "price_asc" ? aPrice - bPrice : bPrice - aPrice;
    });
  }

  return jsonOk({
    items: products.map(formatProduct),
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    filters: {
      q: query ?? null,
      category: category ?? null,
      minPrice: minPrice ?? null,
      maxPrice: maxPrice ?? null,
      sort,
    },
  });
}

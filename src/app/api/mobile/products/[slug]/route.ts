import { getProductBySlug, getRelatedProducts } from "@/server/services/product.service";
import { jsonError, jsonOk } from "@/server/mobile/http";
import { formatProduct, formatProductDetails } from "@/server/mobile/serializers";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product || product.status !== "ACTIVE") {
    return jsonError("Product not found.", 404, { code: "NOT_FOUND" });
  }
  const related = await getRelatedProducts(product.id, product.categoryId, 4);
  return jsonOk({
    product: formatProductDetails(product),
    relatedProducts: related.map(formatProduct),
  });
}

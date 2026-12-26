import { getCategoriesWithProductCount } from "@/server/services/product.service";
import { jsonOk } from "@/server/mobile/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const categories = await getCategoriesWithProductCount();
  return jsonOk({
    items: categories.map(({ _count, ...category }) => ({
      ...category,
      productCount: _count.products,
    })),
  });
}

import { prisma } from "@/lib/prisma";
import { getCategoriesWithProductCount, getFeaturedProducts } from "@/server/services/product.service";
import { jsonOk } from "@/server/mobile/http";
import { formatProduct, formatTestimonial } from "@/server/mobile/serializers";

export const dynamic = "force-dynamic";

export async function GET() {
  const [categories, products, testimonials, blogPosts] = await Promise.all([
    getCategoriesWithProductCount(),
    getFeaturedProducts(8),
    prisma.testimonial.findMany({
      where: { isPublished: true },
      orderBy: { sortOrder: "asc" },
      take: 8,
      select: { id: true, customerName: true, location: true, rating: true, review: true, image: true, isDemo: true },
    }),
    prisma.blogPost.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
      take: 4,
      select: { id: true, title: true, slug: true, excerpt: true, featuredImage: true, category: true, author: true, publishedAt: true },
    }),
  ]);
  return jsonOk({
    categories: categories.map(({ _count, ...category }) => ({
      ...category,
      productCount: _count.products,
    })),
    featuredProducts: products.map(formatProduct),
    testimonials: testimonials.map(formatTestimonial),
    latestBlogPosts: blogPosts,
  });
}

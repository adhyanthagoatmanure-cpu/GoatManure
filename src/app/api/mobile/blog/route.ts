import { prisma } from "@/lib/prisma";
import { jsonError, jsonOk } from "@/server/mobile/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const parsedPage = Number(params.get("page") ?? 1);
  const parsedPageSize = Number(params.get("pageSize") ?? 12);
  if (!Number.isInteger(parsedPage) || parsedPage < 1 ||
      !Number.isInteger(parsedPageSize) || parsedPageSize < 1 || parsedPageSize > 50) {
    return jsonError("Invalid pagination.", 400, { code: "INVALID_INPUT" });
  }
  const page = Math.min(100_000, parsedPage);
  const pageSize = parsedPageSize;
  const category = params.get("category")?.trim();
  const [posts, total, categories] = await Promise.all([
    prisma.blogPost.findMany({
      where: { status: "PUBLISHED", ...(category ? { category } : {}) },
      orderBy: { publishedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: { id: true, title: true, slug: true, excerpt: true, featuredImage: true, category: true, author: true, publishedAt: true },
    }),
    prisma.blogPost.count({ where: { status: "PUBLISHED", ...(category ? { category } : {}) } }),
    prisma.blogPost.findMany({
      where: { status: "PUBLISHED", category: { not: null } },
      distinct: ["category"],
      select: { category: true },
      orderBy: { category: "asc" },
    }),
  ]);
  return jsonOk({
    items: posts,
    categories: categories.flatMap(({ category: value }) => value ? [value] : []),
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  });
}

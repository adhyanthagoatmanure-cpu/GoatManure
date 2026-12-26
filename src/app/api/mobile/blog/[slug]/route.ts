import { prisma } from "@/lib/prisma";
import { jsonError, jsonOk } from "@/server/mobile/http";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await prisma.blogPost.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: {
      id: true, title: true, slug: true, excerpt: true, content: true,
      featuredImage: true, category: true, author: true, publishedAt: true,
      comments: {
        where: { isApproved: true },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, authorName: true, comment: true, createdAt: true },
      },
    },
  });
  if (!post) return jsonError("Blog post not found.", 404, { code: "NOT_FOUND" });
  return jsonOk(post);
}

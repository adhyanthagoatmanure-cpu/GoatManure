import { prisma } from "@/lib/prisma";
import { jsonOk } from "@/server/mobile/http";
import { formatTestimonial } from "@/server/mobile/serializers";

export const dynamic = "force-dynamic";

export async function GET() {
  const testimonials = await prisma.testimonial.findMany({
    where: { isPublished: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, customerName: true, location: true, rating: true, review: true, image: true, isDemo: true },
  });
  return jsonOk({ items: testimonials.map(formatTestimonial) });
}

import { prisma } from "@/lib/prisma";
import { getMobileRequestUser } from "@/server/mobile/request-session";
import { jsonError, jsonOk } from "@/server/mobile/http";
import { mobileOrderInclude } from "@/server/mobile/order-queries";
import { formatOrder } from "@/server/mobile/serializers";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const account = await getMobileRequestUser(request);
  if (!account) return jsonError("Sign in to view your orders.", 401, { code: "UNAUTHENTICATED" });
  const params = new URL(request.url).searchParams;
  const parsedPage = Number(params.get("page") ?? 1);
  const parsedPageSize = Number(params.get("pageSize") ?? 10);
  if (!Number.isInteger(parsedPage) || parsedPage < 1 || parsedPage > 100_000 ||
      !Number.isInteger(parsedPageSize) || parsedPageSize < 1 || parsedPageSize > 50) {
    return jsonError("Invalid pagination.", 400, { code: "INVALID_INPUT" });
  }

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where: { userId: account.id },
      include: mobileOrderInclude,
      orderBy: { createdAt: "desc" },
      skip: (parsedPage - 1) * parsedPageSize,
      take: parsedPageSize,
    }),
    prisma.order.count({ where: { userId: account.id } }),
  ]);
  return jsonOk({
    items: orders.map(formatOrder),
    pagination: { page: parsedPage, pageSize: parsedPageSize, total, totalPages: Math.ceil(total / parsedPageSize) },
  });
}

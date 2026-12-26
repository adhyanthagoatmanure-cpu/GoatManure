import { prisma } from "@/lib/prisma";
import { getMobileRequestUser } from "@/server/mobile/request-session";
import { jsonError, jsonOk } from "@/server/mobile/http";
import { mobileOrderInclude } from "@/server/mobile/order-queries";
import { formatOrder } from "@/server/mobile/serializers";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const account = await getMobileRequestUser(request);
  if (!account) return jsonError("Sign in to view this order.", 401, { code: "UNAUTHENTICATED" });
  const { id } = await params;
  const order = await prisma.order.findFirst({
    where: { id, userId: account.id },
    include: mobileOrderInclude,
  });
  if (!order) return jsonError("Order not found.", 404, { code: "NOT_FOUND" });
  return jsonOk({ order: formatOrder(order) });
}

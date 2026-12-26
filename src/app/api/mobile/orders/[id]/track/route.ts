import { prisma } from "@/lib/prisma";
import { getMobileRequestUser } from "@/server/mobile/request-session";
import { jsonError, jsonOk } from "@/server/mobile/http";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const account = await getMobileRequestUser(request);
  if (!account) return jsonError("Sign in to track this order.", 401, { code: "UNAUTHENTICATED" });
  const { id } = await params;
  const order = await prisma.order.findFirst({
    where: { id, userId: account.id },
    select: {
      id: true,
      orderNumber: true,
      orderStatus: true,
      shipmentStatus: true,
      trackingNumber: true,
      shippingProvider: true,
      statusHistory: {
        select: { status: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!order) return jsonError("Order not found.", 404, { code: "NOT_FOUND" });
  return jsonOk({
    orderId: order.id,
    orderNumber: order.orderNumber,
    orderStatus: order.orderStatus,
    shipmentStatus: order.shipmentStatus,
    trackingNumber: order.trackingNumber,
    shippingProvider: order.shippingProvider,
    statusHistory: order.statusHistory.map((entry) => ({
      ...entry,
      createdAt: entry.createdAt.toISOString(),
    })),
  });
}

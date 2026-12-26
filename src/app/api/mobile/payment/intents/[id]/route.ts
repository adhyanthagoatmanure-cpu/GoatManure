import { prisma } from "@/lib/prisma";
import { getMobileRequestUser } from "@/server/mobile/request-session";
import { jsonError, jsonOk } from "@/server/mobile/http";
import { formatPrice } from "@/server/mobile/serializers";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const account = await getMobileRequestUser(request);
  if (!account) return jsonError("Sign in to check this payment.", 401, { code: "UNAUTHENTICATED" });
  const { id } = await params;
  const intent = await prisma.paymentIntent.findFirst({
    where: { id, userId: account.id },
    select: { id: true, status: true, amount: true, expiresAt: true, createdOrderId: true, updatedAt: true },
  });
  if (!intent) return jsonError("Payment attempt not found.", 404, { code: "NOT_FOUND" });
  return jsonOk({
    id: intent.id,
    status: intent.status,
    amount: formatPrice(intent.amount),
    expiresAt: intent.expiresAt.toISOString(),
    updatedAt: intent.updatedAt.toISOString(),
    orderId: intent.createdOrderId,
  });
}

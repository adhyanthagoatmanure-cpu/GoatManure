import { z } from "zod";
import { consumeWhatsAppOtpLoginTicket } from "@/server/auth/whatsapp-otp";
import { getWhatsAppOtpRequestIp } from "@/server/auth/whatsapp-otp-core";
import { issueMobileAuthResponse } from "@/server/mobile/auth-service";
import { jsonError, jsonOk } from "@/server/mobile/http";
import { createRateLimiter } from "@/server/mobile/rate-limit";
import { mobileAccountDenial } from "@/server/mobile/session";

export const dynamic = "force-dynamic";
const ticketSchema = z.object({ authenticationTicket: z.string().min(40).max(64) }).strict();
const ticketLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });

export async function POST(request: Request) {
  const parsed = ticketSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid authentication ticket.", 400, { code: "INVALID_INPUT" });
  const limit = ticketLimiter.hit(getWhatsAppOtpRequestIp(request.headers));
  if (!limit.allowed) return jsonError("Too many attempts. Please try again later.", 429, { code: "RATE_LIMITED" });

  const account = await consumeWhatsAppOtpLoginTicket(parsed.data.authenticationTicket);
  if (!account) return jsonError("The ticket is invalid, expired, or already used.", 401, { code: "INVALID_TICKET" });
  const denial = mobileAccountDenial(account);
  if (denial === "ADMIN_ACCOUNT") {
    return jsonError("Administrator accounts sign in on the dashboard, not in the mobile app.", 403, { code: denial });
  }
  if (denial === "SUSPENDED") return jsonError("Account suspended.", 403, { code: denial });
  return jsonOk(await issueMobileAuthResponse(account));
}

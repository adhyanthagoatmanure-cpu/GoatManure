import { z } from "zod";
import { getWhatsAppOtpRequestIp } from "@/server/auth/whatsapp-otp-core";
import { verifyMobilePassword, issueMobileAuthResponse } from "@/server/mobile/auth-service";
import { jsonError, jsonOk } from "@/server/mobile/http";
import { createRateLimiter } from "@/server/mobile/rate-limit";

export const dynamic = "force-dynamic";
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(256),
}).strict();
const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });

export async function POST(request: Request) {
  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Enter a valid e-mail and password.", 400, { code: "INVALID_INPUT" });

  const limit = loginLimiter.hit(getWhatsAppOtpRequestIp(request.headers));
  if (!limit.allowed) return jsonError("Too many login attempts. Please try again later.", 429, { code: "RATE_LIMITED" });

  const account = await verifyMobilePassword(parsed.data.email, parsed.data.password);
  if (!account) return jsonError("The e-mail or password is incorrect.", 401, { code: "INVALID_CREDENTIALS" });
  return jsonOk(await issueMobileAuthResponse(account));
}

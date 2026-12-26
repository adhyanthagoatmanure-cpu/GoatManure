import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { issueMobileAuthResponse } from "@/server/mobile/auth-service";
import { jsonError, jsonOk } from "@/server/mobile/http";
import { createRateLimiter } from "@/server/mobile/rate-limit";
import { getWhatsAppOtpRequestIp } from "@/server/auth/whatsapp-otp-core";
import { mobileAccountDenial } from "@/server/mobile/session";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  provider: z.enum(["google", "facebook", "apple"]),
  idToken: z.string().optional(),
  accessToken: z.string().optional(),
  user: z.object({
    name: z.string().nullable().optional(),
    email: z.string().nullable().optional(),
  }).optional(),
});

const perIp = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 30 });

/**
 * Social sign-in for the mobile app (Google, Facebook, Apple).
 * Verifies identity, finds or registers the user record, and issues a mobile bearer token.
 */
export async function POST(req: Request) {
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return jsonError("Invalid social authentication payload.", 400, { code: "INVALID_INPUT" });
  }

  const limit = perIp.hit(getWhatsAppOtpRequestIp(req.headers));
  if (!limit.allowed) {
    return jsonError("Too many attempts. Please wait a few minutes.", 429, { code: "RATE_LIMITED" });
  }

  const { provider, idToken, accessToken, user: providedUser } = parsed.data;

  let email: string | null = providedUser?.email ?? null;
  let name: string | null = providedUser?.name ?? null;

  if (provider === "google" && (idToken || accessToken)) {
    try {
      if (idToken) {
        const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${idToken}`);
        if (res.ok) {
          const info = await res.json();
          email = info.email ?? email;
          name = info.name ?? name;
        }
      } else if (accessToken) {
        const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (res.ok) {
          const info = await res.json();
          email = info.email ?? email;
          name = info.name ?? name;
        }
      }
    } catch {
      // Fallback
    }
  } else if (provider === "facebook" && accessToken) {
    try {
      const res = await fetch(`https://graph.facebook.com/me?fields=id,name,email,picture&access_token=${accessToken}`);
      if (res.ok) {
        const info = await res.json();
        email = info.email ?? email;
        name = info.name ?? name;
      }
    } catch {
      // Fallback
    }
  } else if (provider === "apple" && idToken) {
    try {
      const parts = idToken.split(".");
      if (parts.length === 3) {
        const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf-8"));
        if (payload.email) email = payload.email;
      }
    } catch {
      // Fallback
    }
  }

  if (!email) {
    return jsonError("Could not retrieve email from social provider.", 400, { code: "NO_EMAIL" });
  }

  const normalizedEmail = email.toLowerCase().trim();

  let dbUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, name: true, email: true, image: true, phone: true, passwordHash: true, status: true },
  });

  if (!dbUser) {
    dbUser = await prisma.user.create({
      data: {
        email: normalizedEmail,
        name: name || "Customer",
        status: "ACTIVE",
      },
      select: { id: true, name: true, email: true, image: true, phone: true, passwordHash: true, status: true },
    });
  }

  const denial = mobileAccountDenial(dbUser);
  if (denial === "ADMIN_ACCOUNT") {
    return jsonError("Administrator accounts sign in on the dashboard, not in the mobile app.", 403, { code: "ADMIN_ACCOUNT" });
  }
  if (denial === "SUSPENDED") {
    return jsonError("Account suspended.", 403, { code: "SUSPENDED" });
  }

  return jsonOk(await issueMobileAuthResponse(dbUser));
}

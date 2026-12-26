import { createPublicKey, verify as verifySignature } from "node:crypto";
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
  idToken: z.string().min(1).max(8192).optional(),
  accessToken: z.string().min(1).max(8192).optional(),
  user: z.object({
    name: z.string().trim().max(120).nullable().optional(),
  }).optional(),
}).strict();

type AppleJwk = { kid: string; kty: string; n: string; e: string };
const perIp = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 30 });
let appleJwks: { keys: AppleJwk[]; expiresAt: number } | null = null;

class ProviderUnavailableError extends Error {}

async function fetchProviderJson(url: string, init?: RequestInit) {
  const response = await fetch(url, { ...init, cache: "no-store" });
  if (response.status >= 500) throw new ProviderUnavailableError();
  if (!response.ok) return null;
  return response.json() as Promise<Record<string, unknown>>;
}

function isVerified(value: unknown) {
  return value === true || value === "true";
}

async function verifyGoogle(idToken?: string, accessToken?: string) {
  const clientIds = (process.env.MOBILE_GOOGLE_CLIENT_IDS || process.env.GOOGLE_CLIENT_ID || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (clientIds.length === 0) throw new ProviderUnavailableError();

  if (idToken) {
    const info = await fetchProviderJson(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
    );
    if (!info || typeof info.aud !== "string" || !clientIds.includes(info.aud) ||
        !isVerified(info.email_verified) || typeof info.email !== "string") {
      return null;
    }
    return { email: info.email, name: typeof info.name === "string" ? info.name : null };
  }
  if (!accessToken) return null;

  const tokenInfo = await fetchProviderJson(
    `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`,
  );
  if (!tokenInfo || typeof tokenInfo.aud !== "string" || !clientIds.includes(tokenInfo.aud)) return null;
  const profile = await fetchProviderJson("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!profile || !isVerified(profile.email_verified) || typeof profile.email !== "string") return null;
  return { email: profile.email, name: typeof profile.name === "string" ? profile.name : null };
}

async function verifyFacebook(accessToken?: string) {
  const appId = process.env.FACEBOOK_APP_ID?.trim() || process.env.FACEBOOK_CLIENT_ID?.trim();
  const appSecret = process.env.FACEBOOK_CLIENT_SECRET?.trim();
  if (!appId || !appSecret) throw new ProviderUnavailableError();
  if (!accessToken) return null;

  const debugUrl = new URL("https://graph.facebook.com/debug_token");
  debugUrl.searchParams.set("input_token", accessToken);
  debugUrl.searchParams.set("access_token", `${appId}|${appSecret}`);
  const debug = await fetchProviderJson(debugUrl.toString());
  const debugData = debug?.data;
  if (!debugData || typeof debugData !== "object") return null;
  const data = debugData as Record<string, unknown>;
  if (data.is_valid !== true || data.app_id !== appId) return null;

  const profileUrl = new URL("https://graph.facebook.com/me");
  profileUrl.searchParams.set("fields", "id,name,email");
  profileUrl.searchParams.set("access_token", accessToken);
  const profile = await fetchProviderJson(profileUrl.toString());
  if (
    !profile ||
    (typeof data.user_id === "string" && profile.id !== data.user_id) ||
    typeof profile.email !== "string"
  ) return null;
  return { email: profile.email, name: typeof profile.name === "string" ? profile.name : null };
}

function decodeBase64Url(value: string) {
  return Buffer.from(value, "base64url");
}

async function getAppleKeys(): Promise<AppleJwk[]> {
  if (appleJwks && appleJwks.expiresAt > Date.now()) return appleJwks.keys;
  const response = await fetch("https://appleid.apple.com/auth/keys", { cache: "no-store" });
  if (!response.ok) throw new ProviderUnavailableError();
  const body = await response.json() as { keys?: AppleJwk[] };
  if (!Array.isArray(body.keys)) throw new ProviderUnavailableError();
  appleJwks = { keys: body.keys, expiresAt: Date.now() + 6 * 60 * 60 * 1000 };
  return body.keys;
}

async function verifyApple(idToken?: string) {
  const configuredAudiences = (process.env.APPLE_CLIENT_ID ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (configuredAudiences.length === 0) throw new ProviderUnavailableError();
  if (!idToken) return null;

  const segments = idToken.split(".");
  if (segments.length !== 3) return null;
  let header: { alg?: string; kid?: string };
  let claims: Record<string, unknown>;
  try {
    header = JSON.parse(decodeBase64Url(segments[0]).toString("utf8"));
    claims = JSON.parse(decodeBase64Url(segments[1]).toString("utf8"));
  } catch {
    return null;
  }
  if (header.alg !== "RS256" || !header.kid || claims.iss !== "https://appleid.apple.com") return null;
  const audience = claims.aud;
  if (
    typeof audience !== "string" ||
    !configuredAudiences.includes(audience) ||
    typeof claims.exp !== "number" ||
    claims.exp <= Math.floor(Date.now() / 1000) ||
    typeof claims.iat !== "number" ||
    (typeof claims.iat === "number" && claims.iat > Math.floor(Date.now() / 1000) + 60) ||
    typeof claims.sub !== "string" ||
    typeof claims.email !== "string" ||
    !claims.email.trim() ||
    !isVerified(claims.email_verified)
  ) return null;

  const jwk = (await getAppleKeys()).find((key) => key.kid === header.kid && key.kty === "RSA");
  if (!jwk) return null;
  const key = createPublicKey({ key: { kty: jwk.kty, n: jwk.n, e: jwk.e }, format: "jwk" });
  const valid = verifySignature(
    "sha256",
    Buffer.from(`${segments[0]}.${segments[1]}`),
    key,
    decodeBase64Url(segments[2]),
  );
  if (!valid) return null;
  return {
    email: claims.email,
    name: typeof claims.name === "string" ? claims.name : null,
  };
}

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return jsonError("Invalid social authentication payload.", 400, { code: "INVALID_INPUT" });
  }
  const limit = perIp.hit(getWhatsAppOtpRequestIp(request.headers));
  if (!limit.allowed) {
    return jsonError("Too many attempts. Please wait a few minutes.", 429, { code: "RATE_LIMITED" });
  }

  try {
    const identity = parsed.data.provider === "google"
      ? await verifyGoogle(parsed.data.idToken, parsed.data.accessToken)
      : parsed.data.provider === "facebook"
        ? await verifyFacebook(parsed.data.accessToken)
        : await verifyApple(parsed.data.idToken);
    if (!identity?.email?.trim()) {
      return jsonError("The social sign-in token is invalid or does not contain a verified e-mail.", 401, { code: "INVALID_SOCIAL_TOKEN" });
    }

    const email = identity.email.toLowerCase().trim();
    const dbUser = await prisma.user.upsert({
      where: { email },
      create: {
        email,
        name: identity.name || parsed.data.user?.name || "Customer",
        status: "ACTIVE",
      },
      update: {},
      select: { id: true, name: true, email: true, image: true, phone: true, role: true, status: true },
    });

    const denial = mobileAccountDenial(dbUser);
    if (denial === "ADMIN_ACCOUNT") {
      return jsonError("Administrator accounts sign in on the dashboard, not in the mobile app.", 403, { code: denial });
    }
    if (denial === "SUSPENDED") return jsonError("Account suspended.", 403, { code: denial });
    return jsonOk(await issueMobileAuthResponse(dbUser));
  } catch (error) {
    if (error instanceof ProviderUnavailableError) {
      return jsonError("Social sign-in is temporarily unavailable.", 503, { code: "PROVIDER_UNAVAILABLE" });
    }
    console.error("[mobile-social-auth] Authentication failed", error);
    return jsonError("Unable to complete social sign-in.", 503, { code: "AUTHENTICATION_UNAVAILABLE" });
  }
}

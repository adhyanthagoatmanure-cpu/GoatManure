import { decode, encode, type JWT } from "next-auth/jwt";

export const MOBILE_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60;
const MOBILE_TOKEN_SALT = "adhyantha-mobile-bearer";

function getSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET?.trim();
  if (!secret) throw new Error("NEXTAUTH_SECRET is required for mobile authentication.");
  return secret;
}

export async function mintMobileToken(userId: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const token: JWT = {
    sub: userId,
    iat: now,
    exp: now + MOBILE_TOKEN_TTL_SECONDS,
    jti: crypto.randomUUID(),
  };
  return encode({
    token,
    secret: getSecret(),
    salt: MOBILE_TOKEN_SALT,
    maxAge: MOBILE_TOKEN_TTL_SECONDS,
  });
}

export async function verifyMobileToken(token: string): Promise<string | null> {
  if (!token || token.length > 8192) return null;
  const secret = getSecret();
  try {
    const decoded = await decode({ token, secret, salt: MOBILE_TOKEN_SALT });
    return typeof decoded?.sub === "string" && decoded.sub ? decoded.sub : null;
  } catch {
    return null;
  }
}

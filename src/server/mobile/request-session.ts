import { resolveMobileUser } from "@/server/mobile/session";

export async function getMobileRequestUser(request: Request) {
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  return token ? resolveMobileUser(token) : null;
}

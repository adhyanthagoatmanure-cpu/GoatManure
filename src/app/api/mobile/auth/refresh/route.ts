import { getMobileRequestUser } from "@/server/mobile/request-session";
import { issueMobileAuthResponse } from "@/server/mobile/auth-service";
import { jsonError, jsonOk } from "@/server/mobile/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const account = await getMobileRequestUser(request);
  if (!account) return jsonError("Sign in again to continue.", 401, { code: "UNAUTHENTICATED" });
  return jsonOk(await issueMobileAuthResponse(account));
}

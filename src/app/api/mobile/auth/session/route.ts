import { getMobileRequestUser } from "@/server/mobile/request-session";
import { jsonError, jsonOk } from "@/server/mobile/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const account = await getMobileRequestUser(request);
  if (!account) return jsonError("Sign in to continue.", 401, { code: "UNAUTHENTICATED" });
  return jsonOk({
    user: {
      id: account.id,
      name: account.name,
      email: account.email,
      image: account.image,
      phone: account.phone,
      role: "CUSTOMER",
    },
  });
}

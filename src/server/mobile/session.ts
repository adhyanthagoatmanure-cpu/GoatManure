import type { Session } from "next-auth";
import { prisma } from "@/lib/prisma";
import { isConfiguredAdminEmail } from "@/lib/admin-identity";
import { verifyMobileToken } from "@/server/mobile/token";

export type MobileAccount = {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  phone: string | null;
  role: string;
  status: string;
};

export function mobileAccountDenial(account: Pick<MobileAccount, "role" | "status" | "email">) {
  if (account.role === "ADMIN" || isConfiguredAdminEmail(account.email)) return "ADMIN_ACCOUNT" as const;
  if (account.status !== "ACTIVE") return "SUSPENDED" as const;
  return null;
}

export function createMobileSession(account: MobileAccount): Session {
  return {
    user: {
      id: account.id,
      name: account.name,
      email: account.email,
      image: account.image,
      role: "CUSTOMER",
      phone: account.phone,
    },
    expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  };
}

export async function resolveMobileUser(token: string): Promise<MobileAccount | null> {
  const userId = await verifyMobileToken(token);
  if (!userId) return null;

  const account = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, image: true, phone: true, role: true, status: true },
  });
  if (!account || mobileAccountDenial(account)) return null;
  return account;
}

export async function resolveMobileSession(token: string): Promise<Session | null> {
  const account = await resolveMobileUser(token);
  return account ? createMobileSession(account) : null;
}

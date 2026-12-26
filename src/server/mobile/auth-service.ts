import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { MOBILE_TOKEN_TTL_SECONDS, mintMobileToken } from "@/server/mobile/token";
import { mobileAccountDenial, type MobileAccount } from "@/server/mobile/session";

export async function verifyMobilePassword(email: string, password: string): Promise<MobileAccount | null> {
  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      phone: true,
      role: true,
      status: true,
      passwordHash: true,
    },
  });
  if (!user?.passwordHash || mobileAccountDenial(user)) return null;
  if (!(await bcrypt.compare(password, user.passwordHash))) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    phone: user.phone,
    role: user.role,
    status: user.status,
  };
}

export async function issueMobileAuthResponse(account: MobileAccount) {
  const denial = mobileAccountDenial(account);
  if (denial) throw new Error(`Mobile authentication denied: ${denial}`);

  const token = await mintMobileToken(account.id);
  return {
    token,
    tokenType: "Bearer",
    expiresIn: MOBILE_TOKEN_TTL_SECONDS,
    user: {
      id: account.id,
      name: account.name,
      email: account.email,
      image: account.image,
      phone: account.phone,
      role: "CUSTOMER" as const,
    },
  };
}

import { getPayUConfig } from "@/server/payment/payu-provider";
import { SITE, SHIPPING_CONFIG } from "@/lib/config";
import { jsonOk } from "@/server/mobile/http";

export const dynamic = "force-dynamic";

export async function GET() {
  return jsonOk({
    app: { name: SITE.name, shortName: SITE.shortName },
    business: {
      supportEmail: SITE.supportEmail,
      supportPhone: SITE.supportPhone,
      whatsappPhone: SITE.whatsappPhone,
      address: SITE.address,
      locationLabel: SITE.locationLabel,
      mapEmbedUrl: SITE.mapEmbedUrl,
      mapDirectionsUrl: SITE.mapDirectionsUrl,
    },
    shipping: SHIPPING_CONFIG,
    features: {
      passwordLogin: true,
      whatsappOtpLogin: true,
      googleSignIn: Boolean(process.env.MOBILE_GOOGLE_CLIENT_IDS || process.env.GOOGLE_CLIENT_ID),
      facebookSignIn: Boolean((process.env.FACEBOOK_APP_ID || process.env.FACEBOOK_CLIENT_ID) && process.env.FACEBOOK_CLIENT_SECRET),
      appleSignIn: Boolean(process.env.APPLE_CLIENT_ID),
      onlinePayments: Boolean(getPayUConfig()),
      cashOnDelivery: true,
      reviews: true,
    },
  });
}

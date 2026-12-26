import assert from "node:assert/strict";
import { test } from "node:test";
import { MOBILE_TOKEN_TTL_SECONDS, mintMobileToken, verifyMobileToken } from "../src/server/mobile/token";
import { mobileAccountDenial } from "../src/server/mobile/session";
import { createRateLimiter } from "../src/server/mobile/rate-limit";

test("mobile JWE bearer tokens are verifiable and expire after 30 days", async () => {
  const originalSecret = process.env.NEXTAUTH_SECRET;
  process.env.NEXTAUTH_SECRET = "mobile-token-test-secret-at-least-32-characters";
  try {
    const token = await mintMobileToken("customer-123");
    assert.equal(token.split(".").length, 5);
    assert.equal(await verifyMobileToken(token), "customer-123");
    const tampered = token.split(".");
    tampered[3] = `${tampered[3][0] === "a" ? "b" : "a"}${tampered[3].slice(1)}`;
    assert.equal(await verifyMobileToken(tampered.join(".")), null);
    assert.equal(MOBILE_TOKEN_TTL_SECONDS, 30 * 24 * 60 * 60);
  } finally {
    if (originalSecret === undefined) delete process.env.NEXTAUTH_SECRET;
    else process.env.NEXTAUTH_SECRET = originalSecret;
  }
});

test("mobile sessions deny admin identities and non-active accounts", () => {
  assert.equal(mobileAccountDenial({ role: "ADMIN", status: "ACTIVE", email: "customer@example.com" }), "ADMIN_ACCOUNT");
  assert.equal(mobileAccountDenial({ role: "CUSTOMER", status: "ACTIVE", email: "adhyanthagoatmanure@gmail.com" }), "ADMIN_ACCOUNT");
  assert.equal(mobileAccountDenial({ role: "CUSTOMER", status: "SUSPENDED", email: "customer@example.com" }), "SUSPENDED");
  assert.equal(mobileAccountDenial({ role: "CUSTOMER", status: "ACTIVE", email: "customer@example.com" }), null);
});

test("mobile login rate limits are enforced per key and reset after the window", () => {
  const limiter = createRateLimiter({ windowMs: 1000, max: 2 });
  assert.equal(limiter.hit("ip-a", 100).allowed, true);
  assert.equal(limiter.hit("ip-a", 200).allowed, true);
  assert.equal(limiter.hit("ip-a", 300).allowed, false);
  assert.equal(limiter.hit("ip-b", 300).allowed, true);
  assert.equal(limiter.hit("ip-a", 1100).allowed, true);
});

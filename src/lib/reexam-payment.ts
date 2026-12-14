import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const REEXAM_FEE_PER_COURSE_CENTS = 2500;

const requestSchema = z.object({
  resultIds: z.array(z.string().min(1).max(64)).min(1).max(20),
});

const claimsSchema = z.object({
  version: z.literal(1),
  paymentId: z.string().min(1).max(64),
  outcome: z.enum(["PAID", "FAILED"]),
  amountCents: z.number().int().positive().max(100_000_000),
  expiresAt: z.number().int().positive(),
  nonce: z.string().uuid(),
});

export type PaymentCallbackClaims = z.infer<typeof claimsSchema>;
export type PaymentOutcome = PaymentCallbackClaims["outcome"];

export function parseReexamSelection(input: unknown) {
  return requestSchema.safeParse(input);
}

export function calculateReexamAmountCents(courseCount: number) {
  if (!Number.isInteger(courseCount) || courseCount < 1) throw new RangeError("Course count must be a positive integer.");
  return courseCount * REEXAM_FEE_PER_COURSE_CENTS;
}

function signatureFor(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function signPaymentCallback(
  input: Omit<PaymentCallbackClaims, "version" | "nonce"> & { nonce?: string },
  secret: string,
) {
  const claims = claimsSchema.parse({ version: 1, nonce: randomUUID(), ...input });
  const encodedPayload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${encodedPayload}.${signatureFor(encodedPayload, secret)}`;
}

export function verifyPaymentCallback(token: string, secret: string, now = Date.now()): PaymentCallbackClaims | null {
  const [encodedPayload, providedSignature, ...extraParts] = token.split(".");
  if (!encodedPayload || !providedSignature || extraParts.length > 0) return null;

  const expectedSignature = Buffer.from(signatureFor(encodedPayload, secret), "base64url");
  const receivedSignature = Buffer.from(providedSignature, "base64url");
  if (expectedSignature.length !== receivedSignature.length || !timingSafeEqual(expectedSignature, receivedSignature)) return null;

  try {
    const claims = claimsSchema.safeParse(JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8")));
    if (!claims.success || claims.data.expiresAt <= now) return null;
    return claims.data;
  } catch {
    return null;
  }
}

export async function processSignedPaymentCallback(
  token: string,
  secret: string,
  updateIfPending: (claims: PaymentCallbackClaims, tokenHash: string) => Promise<boolean | "AMOUNT_MISMATCH">,
  now = Date.now(),
) {
  const claims = verifyPaymentCallback(token, secret, now);
  if (!claims) return { kind: "INVALID" as const };

  const applied = await updateIfPending(claims, createHash("sha256").update(token).digest("hex"));
  if (applied === "AMOUNT_MISMATCH") return { kind: "AMOUNT_MISMATCH" as const, claims };
  return { kind: applied ? "APPLIED" as const : "IGNORED" as const, claims };
}

export function getMockPaymentSecret(secret = process.env.MOCK_PAYMENT_SECRET) {
  if (!secret || secret.length < 32 || secret.startsWith("replace-") || secret.startsWith("generate-")) {
    throw new Error("MOCK_PAYMENT_SECRET must be set to a random value of at least 32 characters.");
  }
  return secret;
}

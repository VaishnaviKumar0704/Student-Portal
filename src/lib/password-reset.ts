import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";

export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
export const GENERIC_RESET_RESPONSE = "If an account matches those details, a password reset link will be available shortly.";

export const resetPasswordSchema = z.string().min(12, "Use at least 12 characters.").max(128)
  .regex(/[a-z]/, "Include a lowercase letter.")
  .regex(/[A-Z]/, "Include an uppercase letter.")
  .regex(/[0-9]/, "Include a number.")
  .regex(/[^A-Za-z0-9]/, "Include a symbol.");

export function hashResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createPasswordResetToken(now = Date.now()) {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashResetToken(token), expiresAt: new Date(now + RESET_TOKEN_TTL_MS) };
}

export function isResetTokenActive(expiresAt: Date, now = new Date()) {
  return expiresAt.getTime() > now.getTime();
}

export async function requestPasswordReset(
  identifier: string,
  deps: {
    findUser: (identifier: string) => Promise<{ id: string } | null>;
    saveToken: (userId: string, tokenHash: string, expiresAt: Date) => Promise<void>;
    logLink: (url: string) => void;
  },
  baseUrl: string,
  now = Date.now(),
) {
  const user = await deps.findUser(identifier.trim());
  if (!user) return GENERIC_RESET_RESPONSE;
  const reset = createPasswordResetToken(now);
  await deps.saveToken(user.id, reset.tokenHash, reset.expiresAt);
  const link = new URL("/reset-password", baseUrl);
  link.searchParams.set("token", reset.token);
  deps.logLink(link.toString());
  return GENERIC_RESET_RESPONSE;
}

export type ResetResult = "SUCCESS" | "INVALID_TOKEN" | "WEAK_PASSWORD";

export async function completePasswordReset(
  token: string,
  password: string,
  resetAtomically: (tokenHash: string, passwordHash: string, now: Date) => Promise<boolean>,
  now = new Date(),
): Promise<ResetResult> {
  if (!resetPasswordSchema.safeParse(password).success) return "WEAK_PASSWORD";
  if (!token || token.length > 256) return "INVALID_TOKEN";
  const passwordHash = await bcrypt.hash(password, 12);
  return await resetAtomically(hashResetToken(token), passwordHash, now) ? "SUCCESS" : "INVALID_TOKEN";
}

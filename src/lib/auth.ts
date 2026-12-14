import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE, SESSION_DURATION_SECONDS } from "@/lib/auth-constants";

const credentialSchema = z.object({
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(128),
});

const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function authenticate(identifier: unknown, password: unknown) {
  const parsed = credentialSchema.safeParse({ identifier, password });
  if (!parsed.success) return null;

  const normalized = parsed.data.identifier;
  const user = await prisma.user.findFirst({
    where: {
      isActive: true,
      OR: [
        { email: normalized.toLowerCase(), role: UserRole.ADMIN },
        {
          role: UserRole.STUDENT,
          student: { is: { studentNumber: { equals: normalized.toUpperCase(), mode: "insensitive" } } },
        },
      ],
    },
    select: { id: true, email: true, passwordHash: true, role: true, student: { select: { studentNumber: true } } },
  });

  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) return null;
  return { id: user.id, email: user.email, role: user.role, studentNumber: user.student?.studentNumber ?? null };
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_SECONDS * 1000);
  await prisma.session.create({ data: { userId, tokenHash: digest(token), expiresAt } });
  return { token, expiresAt };
}

export async function deleteSession(token: string | undefined) {
  if (!token) return;
  await prisma.session.deleteMany({ where: { tokenHash: digest(token) } });
}

export async function getCurrentUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: digest(token) },
    select: { userId: true, expiresAt: true },
  });
  if (!session || session.expiresAt <= new Date()) return null;

  return prisma.user.findFirst({
    where: { id: session.userId, isActive: true },
    select: { id: true, email: true, role: true, student: { select: { id: true, studentNumber: true } } },
  });
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_DURATION_SECONDS,
};

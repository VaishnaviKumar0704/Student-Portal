import { withSafeApiErrors } from "@/lib/safe-api";
import { TicketCategory, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rejectCrossOriginRequest } from "@/lib/csrf";

const createTicketSchema = z.object({
  subject: z.string().trim().min(3).max(120),
  category: z.nativeEnum(TicketCategory),
  message: z.string().trim().min(10).max(5000),
});

async function postHandler(request: Request) {
  const csrfResponse = rejectCrossOriginRequest(request);
  if (csrfResponse) return csrfResponse;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (user.role !== UserRole.STUDENT || !user.student) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid ticket details." }, { status: 400 }); }
  const parsed = createTicketSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Check the subject, category, and message." }, { status: 400 });

  const ticket = await prisma.ticket.create({
    data: {
      studentId: user.student.id,
      reference: `NF-TKT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      subject: parsed.data.subject,
      category: parsed.data.category,
      description: parsed.data.message,
    },
    select: { id: true },
  });
  return NextResponse.json({ id: ticket.id }, { status: 201 });
}

export const POST = withSafeApiErrors(postHandler);

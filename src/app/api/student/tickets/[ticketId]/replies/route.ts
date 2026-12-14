import { withSafeApiErrors } from "@/lib/safe-api";
import { TicketStatus, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rejectCrossOriginRequest } from "@/lib/csrf";
import { routeIdSchema } from "@/lib/input-validation";
import { buildStudentTicketWhere } from "@/lib/ticket-queries";

type RepliesRouteContext = { params: Promise<{ ticketId: string }> };
const replySchema = z.object({ message: z.string().trim().min(2).max(5000) });

async function postHandler(request: Request, context: RepliesRouteContext) {
  const csrfResponse = rejectCrossOriginRequest(request);
  if (csrfResponse) return csrfResponse;
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (user.role !== UserRole.STUDENT || !user.student) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const rawParams = await context.params;
  const parsedId = routeIdSchema.safeParse(rawParams.ticketId);
  if (!parsedId.success) return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  const ticketId = parsedId.data;

  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid reply." }, { status: 400 }); }
  const parsed = replySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a reply of at least two characters." }, { status: 400 });

  const ticket = await prisma.ticket.findFirst({
    where: buildStudentTicketWhere(ticketId, user.student.id),
    select: { id: true, status: true },
  });
  if (!ticket) return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  if (ticket.status === TicketStatus.CLOSED) return NextResponse.json({ error: "Closed tickets cannot receive replies." }, { status: 409 });

  const reply = await prisma.ticketReply.create({
    data: { ticketId: ticket.id, authorId: user.id, message: parsed.data.message },
    select: { id: true },
  });
  return NextResponse.json({ id: reply.id }, { status: 201 });
}

export const POST = withSafeApiErrors(postHandler);

import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminRoute } from "@/lib/admin-api";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { routeIdSchema } from "@/lib/input-validation";

type TicketRouteContext = { params: Promise<{ ticketId: string }> };
const replySchema = z.object({ message: z.string().trim().min(2).max(5000) });

export const POST = withAdminRoute(async (admin, request: Request, context: TicketRouteContext) => {
  const rawParams = await context.params;
  const parsedId = routeIdSchema.safeParse(rawParams.ticketId);
  if (!parsedId.success) return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  const ticketId = parsedId.data;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid reply." }, { status: 400 }); }
  const parsed = replySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Enter a reply of at least two characters." }, { status: 400 });
  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId }, select: { id: true, status: true } });
  if (!ticket) return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  if (ticket.status === "CLOSED") return NextResponse.json({ error: "Closed tickets cannot receive replies." }, { status: 409 });

  const reply = await prisma.$transaction(async (tx) => {
    const created = await tx.ticketReply.create({ data: { ticketId, authorId: admin.id, message: parsed.data.message }, select: { id: true } });
    await writeAuditLog(tx, {
      actorId: admin.id,
      action: "TICKET_ADMIN_REPLY_CREATED",
      entityType: "Ticket",
      entityId: ticketId,
      metadata: { replyId: created.id },
    });
    return created;
  });
  return NextResponse.json({ id: reply.id }, { status: 201 });
});

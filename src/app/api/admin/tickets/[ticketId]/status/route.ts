import { TicketStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminRoute } from "@/lib/admin-api";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { routeIdSchema } from "@/lib/input-validation";

type TicketRouteContext = { params: Promise<{ ticketId: string }> };
const statusSchema = z.object({ status: z.nativeEnum(TicketStatus) });

export const PATCH = withAdminRoute(async (admin, request: Request, context: TicketRouteContext) => {
  const rawParams = await context.params;
  const parsedId = routeIdSchema.safeParse(rawParams.ticketId);
  if (!parsedId.success) return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  const ticketId = parsedId.data;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid status." }, { status: 400 }); }
  const parsed = statusSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid ticket status." }, { status: 400 });
  const existing = await prisma.ticket.findUnique({ where: { id: ticketId }, select: { id: true, status: true } });
  if (!existing) return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  if (existing.status === parsed.data.status) return NextResponse.json({ status: existing.status });

  const ticket = await prisma.$transaction(async (tx) => {
    const updated = await tx.ticket.update({ where: { id: ticketId }, data: { status: parsed.data.status }, select: { id: true, status: true } });
    await writeAuditLog(tx, {
      actorId: admin.id,
      action: "TICKET_STATUS_CHANGED",
      entityType: "Ticket",
      entityId: ticketId,
      metadata: { from: existing.status, to: updated.status },
    });
    return updated;
  });
  return NextResponse.json({ status: ticket.status });
});

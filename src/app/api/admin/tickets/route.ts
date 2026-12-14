import { TicketStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminRoute } from "@/lib/admin-api";
import { prisma } from "@/lib/prisma";
import { buildAdminTicketWhere } from "@/lib/ticket-queries";

export const GET = withAdminRoute(async (_admin, request: Request) => {
  const statuses = new URL(request.url).searchParams.getAll("status");
  const parsedStatus = z.array(z.nativeEnum(TicketStatus)).max(1).safeParse(statuses);
  if (!parsedStatus.success) return NextResponse.json({ error: "Invalid ticket status." }, { status: 400 });
  const status = parsedStatus.data[0];
  const tickets = await prisma.ticket.findMany({
    where: buildAdminTicketWhere(status),
    orderBy: { updatedAt: "desc" },
    include: { student: { select: { studentNumber: true, firstName: true, lastName: true } } },
  });
  return NextResponse.json({ tickets });
});

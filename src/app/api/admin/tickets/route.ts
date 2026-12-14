import { TicketStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminRoute } from "@/lib/admin-api";
import { prisma } from "@/lib/prisma";
import { buildAdminTicketWhere } from "@/lib/ticket-queries";

export const GET = withAdminRoute(async (_admin, request: Request) => {
  const rawStatus = new URL(request.url).searchParams.get("status") ?? undefined;
  const parsedStatus = rawStatus ? z.nativeEnum(TicketStatus).safeParse(rawStatus) : undefined;
  if (parsedStatus && !parsedStatus.success) return NextResponse.json({ error: "Invalid ticket status." }, { status: 400 });
  const tickets = await prisma.ticket.findMany({
    where: buildAdminTicketWhere(parsedStatus?.success ? parsedStatus.data : undefined),
    orderBy: { updatedAt: "desc" },
    include: { student: { select: { studentNumber: true, firstName: true, lastName: true } } },
  });
  return NextResponse.json({ tickets });
});

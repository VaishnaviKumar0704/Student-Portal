import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";
import { buildStudentTicketListWhere, buildStudentTicketWhere } from "@/lib/ticket-queries";

async function getStudentIdentity() {
  const user = await requireRole("STUDENT");
  if (!user.student) notFound();
  return { user, studentId: user.student.id };
}

export async function getMyTickets() {
  const { studentId } = await getStudentIdentity();
  return prisma.ticket.findMany({
    where: buildStudentTicketListWhere(studentId),
    orderBy: { updatedAt: "desc" },
    select: { id: true, reference: true, subject: true, category: true, status: true, createdAt: true, updatedAt: true },
  });
}

export async function getMyTicket(ticketId: string) {
  const { studentId } = await getStudentIdentity();
  const ticket = await prisma.ticket.findFirst({
    where: buildStudentTicketWhere(ticketId, studentId),
    include: {
      replies: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: { role: true } } },
      },
    },
  });
  if (!ticket) notFound();
  return ticket;
}

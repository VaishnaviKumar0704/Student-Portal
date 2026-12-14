import { TicketStatus, type Prisma } from "@prisma/client";

export function buildStudentTicketWhere(ticketIdFromRoute: string, studentIdFromSession: string): Prisma.TicketWhereInput {
  return { id: ticketIdFromRoute, studentId: studentIdFromSession };
}

export function buildStudentTicketListWhere(studentIdFromSession: string): Prisma.TicketWhereInput {
  return { studentId: studentIdFromSession };
}

export function buildAdminTicketWhere(status?: TicketStatus): Prisma.TicketWhereInput {
  return status ? { status } : {};
}

import type { Prisma } from "@prisma/client";

export type AuditEvent = {
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
};

export async function writeAuditLog(tx: Pick<Prisma.TransactionClient, "auditLog">, event: AuditEvent) {
  return tx.auditLog.create({ data: event });
}

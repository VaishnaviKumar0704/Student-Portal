import { PaymentPurpose, PaymentStatus, type Prisma } from "@prisma/client";

export function buildOwnPaymentWhere(paymentIdFromRoute: string, studentIdFromSession: string): Prisma.PaymentWhereInput {
  return {
    id: paymentIdFromRoute,
    studentId: studentIdFromSession,
    purpose: PaymentPurpose.REEXAM,
  };
}

export function buildOwnReceiptWhere(paymentIdFromRoute: string, studentIdFromSession: string): Prisma.PaymentWhereInput {
  return {
    ...buildOwnPaymentWhere(paymentIdFromRoute, studentIdFromSession),
    status: PaymentStatus.PAID,
  };
}

import { AcademicApplicationStatus, PaymentPurpose, PaymentStatus, ReexamStatus, type Prisma } from "@prisma/client";

export function buildOwnPaymentWhere(paymentIdFromRoute: string, studentIdFromSession: string): Prisma.PaymentWhereInput {
  return {
    id: paymentIdFromRoute,
    studentId: studentIdFromSession,
  };
}

export function buildOwnReceiptWhere(paymentIdFromRoute: string, studentIdFromSession: string): Prisma.PaymentWhereInput {
  return {
    ...buildOwnPaymentWhere(paymentIdFromRoute, studentIdFromSession),
    status: PaymentStatus.PAID,
  };
}

export function buildOwnRegistrationWhere(registrationIdFromRoute: string, studentIdFromSession: string): Prisma.ReexamRegistrationWhereInput {
  return { id: registrationIdFromRoute, studentId: studentIdFromSession };
}

export function buildOwnPendingRegistrationWhere(registrationIdFromRoute: string, studentIdFromSession: string): Prisma.ReexamRegistrationWhereInput {
  return { ...buildOwnRegistrationWhere(registrationIdFromRoute, studentIdFromSession), status: ReexamStatus.PENDING };
}

export function buildPendingPaymentForRegistrationWhere(registrationId: string, studentIdFromSession: string): Prisma.PaymentWhereInput {
  return {
    studentId: studentIdFromSession,
    purpose: PaymentPurpose.REEXAM,
    status: PaymentStatus.PENDING,
    registrations: { some: { id: registrationId, studentId: studentIdFromSession, status: ReexamStatus.PENDING } },
  };
}

export function buildOwnPendingPaymentWhere(paymentIdFromRoute: string, studentIdFromSession: string): Prisma.PaymentWhereInput {
  return {
    ...buildOwnPaymentWhere(paymentIdFromRoute, studentIdFromSession),
    status: PaymentStatus.PENDING,
    OR: [
      { purpose: PaymentPurpose.REEXAM, registrations: { some: { studentId: studentIdFromSession, status: ReexamStatus.PENDING } } },
      { purpose: PaymentPurpose.ACADEMIC_REQUEST, academicApplications: { some: { studentId: studentIdFromSession, status: AcademicApplicationStatus.PENDING_PAYMENT } } },
    ],
  };
}

export function buildOwnOpenMockPaymentWhere(paymentIdFromRoute: string, studentIdFromSession: string): Prisma.PaymentWhereInput {
  return {
    ...buildOwnPaymentWhere(paymentIdFromRoute, studentIdFromSession),
    OR: [
      { status: { not: PaymentStatus.PENDING } },
      { status: PaymentStatus.PENDING, OR: [
        { purpose: PaymentPurpose.REEXAM, registrations: { some: { studentId: studentIdFromSession, status: ReexamStatus.PENDING } } },
        { purpose: PaymentPurpose.ACADEMIC_REQUEST, academicApplications: { some: { studentId: studentIdFromSession, status: AcademicApplicationStatus.PENDING_PAYMENT } } },
      ] },
    ],
  };
}

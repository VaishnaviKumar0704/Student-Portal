import { PaymentPurpose, PaymentStatus } from "@prisma/client";
import { calculateReexamAmountCents } from "@/lib/reexam-payment";

export type ReexamRegistrationState = "PENDING" | "CONFIRMED" | "PAYMENT_FAILED" | "REGISTERED" | "CANCELLED";
export type RegistrationPlan = "CREATE" | "REOPEN_FAILED" | "REOPEN_CANCELLED" | "BLOCK";

export function planReexamRegistration(status: ReexamRegistrationState | undefined): RegistrationPlan {
  if (!status) return "CREATE";
  if (status === "PAYMENT_FAILED") return "REOPEN_FAILED";
  if (status === "CANCELLED") return "REOPEN_CANCELLED";
  return "BLOCK";
}

export function canRetryReexamPayment(status: ReexamRegistrationState) {
  return status === "PAYMENT_FAILED";
}

export function canContinueReexamPayment(status: ReexamRegistrationState) {
  return status === "PENDING";
}

export function canCancelReexamRegistration(status: ReexamRegistrationState, hasPaidPayment = false) {
  return status === "PENDING" && !hasPaidPayment;
}

export function reexamRegistrationLabel(status: ReexamRegistrationState | undefined) {
  switch (status) {
    case "PENDING": return "Pending payment";
    case "PAYMENT_FAILED": return "Payment failed";
    case "CONFIRMED":
    case "REGISTERED": return "Registered";
    case "CANCELLED":
    case undefined: return "Available";
  }
}

export function buildPendingReexamPaymentData(studentId: string, registrationIds: string[], courseCount: number) {
  return {
    studentId,
    purpose: PaymentPurpose.REEXAM,
    amount: calculateReexamAmountCents(courseCount) / 100,
    currency: "USD",
    status: PaymentStatus.PENDING,
    registrations: { connect: registrationIds.map((id) => ({ id })) },
  };
}

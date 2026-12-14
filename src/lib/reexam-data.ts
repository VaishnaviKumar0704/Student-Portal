import { PaymentStatus } from "@prisma/client";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";
import { buildOwnOpenMockPaymentWhere, buildOwnReceiptWhere } from "@/lib/reexam-queries";

export async function getOwnMockPayment(paymentId: string) {
  const user = await requireRole("STUDENT");
  if (!user.student) notFound();
  const payment = await prisma.payment.findFirst({
    where: buildOwnOpenMockPaymentWhere(paymentId, user.student.id),
    include: {
      registrations: {
        include: { course: { select: { code: true, title: true } }, term: { select: { name: true } } },
      },
      academicApplications: { include: { course: { select: { code: true, title: true } }, term: { select: { name: true } } } },
    },
  });
  if (!payment) notFound();
  return payment;
}

export async function getOwnPaidReceipt(paymentId: string) {
  const user = await requireRole("STUDENT");
  if (!user.student) notFound();
  const payment = await prisma.payment.findFirst({
    where: buildOwnReceiptWhere(paymentId, user.student.id),
    include: {
      registrations: {
        include: { course: { select: { code: true, title: true } }, term: { select: { name: true } } },
      },
      academicApplications: { include: { course: { select: { code: true, title: true } }, term: { select: { name: true } } } },
    },
  });
  if (!payment || payment.status !== PaymentStatus.PAID) notFound();
  return payment;
}

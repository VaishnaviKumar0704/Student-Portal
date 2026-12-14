import { PaymentPurpose, Prisma, ReexamStatus, ResultStatus, UserRole } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateReexamAmountCents, parseReexamSelection } from "@/lib/reexam-payment";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  if (user.role !== UserRole.STUDENT || !user.student) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Choose one or more failed courses." }, { status: 400 });
  }

  const parsed = parseReexamSelection({ resultIds: formData.getAll("resultIds") });
  if (!parsed.success) return NextResponse.json({ error: "Choose one or more failed courses." }, { status: 400 });

  const studentId = user.student.id;
  const resultIds = [...new Set(parsed.data.resultIds)];
  const failedResults = await prisma.result.findMany({
    where: { id: { in: resultIds }, studentId, status: ResultStatus.FAIL },
    select: { id: true, courseId: true, termId: true },
  });
  if (failedResults.length !== resultIds.length) {
    return NextResponse.json({ error: "One or more selected courses are unavailable for re-examination." }, { status: 400 });
  }

  const duplicate = await prisma.reexamRegistration.findFirst({
    where: {
      studentId,
      OR: failedResults.map(({ courseId, termId }) => ({ courseId, termId })),
    },
    select: { id: true },
  });
  if (duplicate) {
    return NextResponse.json({ error: "A selected course already has a re-examination registration." }, { status: 409 });
  }

  const amountCents = calculateReexamAmountCents(failedResults.length);
  try {
    const payment = await prisma.$transaction(async (tx) => {
      const registrations = [];
      for (const result of failedResults) {
        registrations.push(await tx.reexamRegistration.create({
          data: {
            studentId,
            courseId: result.courseId,
            termId: result.termId,
            resultId: result.id,
            status: ReexamStatus.PENDING,
          },
          select: { id: true },
        }));
      }
      return tx.payment.create({
        data: {
          studentId,
          purpose: PaymentPurpose.REEXAM,
          amount: amountCents / 100,
          currency: "USD",
          status: "PENDING",
          registrations: { connect: registrations.map(({ id }) => ({ id })) },
        },
        select: { id: true },
      });
    });
    return NextResponse.redirect(new URL(`/pay/mock?paymentId=${encodeURIComponent(payment.id)}`, request.url), 303);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "A selected course already has a re-examination registration." }, { status: 409 });
    }
    throw error;
  }
}

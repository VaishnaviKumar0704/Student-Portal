import { withSafeApiErrors } from "@/lib/safe-api";
import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { buildOwnAcademicApplicationWhere } from "@/lib/academic-applications";
import { routeIdSchema } from "@/lib/input-validation";

async function getHandler(_request: NextRequest, context: { params: Promise<{ applicationId: string }> }) {
  const user = await requireRole("STUDENT");
  if (!user.student) return NextResponse.json({ error: "Student account required." }, { status: 403 });
  const rawParams = await context.params;
  const parsedId = routeIdSchema.safeParse(rawParams.applicationId);
  if (!parsedId.success) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  const applicationId = parsedId.data;
  const application = await prisma.academicApplication.findFirst({
    where: buildOwnAcademicApplicationWhere(applicationId, user.student.id),
    include: { course: { select: { code: true, title: true } }, term: { select: { name: true } }, payments: { select: { id: true, status: true, amount: true, receiptNumber: true, paidAt: true } } },
  });
  if (!application) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  return NextResponse.json({ application });
}

export const GET = withSafeApiErrors(getHandler);

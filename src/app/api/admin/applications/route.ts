import { NextResponse } from "next/server";
import { withAdminRoute } from "@/lib/admin-api";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { adminApplicationUpdateSchema } from "@/lib/academic-applications";

export const GET = withAdminRoute(async () => {
  const applications = await prisma.academicApplication.findMany({ include: { student: { select: { studentNumber: true, firstName: true, lastName: true } }, course: { select: { code: true, title: true } }, term: { select: { name: true } } }, orderBy: { updatedAt: "desc" } });
  return NextResponse.json({ applications });
});

export const PATCH = withAdminRoute(async (admin, request: Request) => {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid application update." }, { status: 400 }); }
  const parsed = adminApplicationUpdateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid application status and remark." }, { status: 400 });
  const existing = await prisma.academicApplication.findUnique({ where: { id: parsed.data.applicationId }, select: { id: true, status: true, remark: true } });
  if (!existing) return NextResponse.json({ error: "Application not found." }, { status: 404 });
  const updated = await prisma.$transaction(async (tx) => {
    const application = await tx.academicApplication.update({ where: { id: existing.id }, data: { status: parsed.data.status, remark: parsed.data.remark } });
    await writeAuditLog(tx, { actorId: admin.id, action: "ACADEMIC_APPLICATION_UPDATED", entityType: "AcademicApplication", entityId: application.id, metadata: { fromStatus: existing.status, toStatus: application.status, previousRemark: existing.remark, remark: application.remark } });
    return application;
  });
  return NextResponse.json({ application: updated });
});

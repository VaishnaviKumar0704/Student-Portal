import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminRoute } from "@/lib/admin-api";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { routeIdSchema } from "@/lib/input-validation";

type NoticeRouteContext = { params: Promise<{ noticeId: string }> };
const noticeSchema = z.object({
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(5).max(10_000),
  publishedAt: z.string().datetime({ offset: true }),
});

export const PATCH = withAdminRoute(async (admin, request: Request, context: NoticeRouteContext) => {
  const rawParams = await context.params;
  const parsedId = routeIdSchema.safeParse(rawParams.noticeId);
  if (!parsedId.success) return NextResponse.json({ error: "Notice not found." }, { status: 404 });
  const noticeId = parsedId.data;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid notice." }, { status: 400 }); }
  const parsed = noticeSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Check the title, body, and publish date." }, { status: 400 });

  const existing = await prisma.notice.findUnique({ where: { id: noticeId }, select: { id: true, title: true, body: true, publishedAt: true } });
  if (!existing) return NextResponse.json({ error: "Notice not found." }, { status: 404 });
  const publishedAt = new Date(parsed.data.publishedAt);
  const notice = await prisma.$transaction(async (tx) => {
    const updated = await tx.notice.update({
      where: { id: noticeId },
      data: { title: parsed.data.title, body: parsed.data.body, publishedAt, authorId: admin.id },
      select: { id: true, title: true, publishedAt: true },
    });
    await writeAuditLog(tx, {
      actorId: admin.id,
      action: "NOTICE_UPDATED",
      entityType: "Notice",
      entityId: noticeId,
      metadata: {
        before: { title: existing.title, body: existing.body, publishedAt: existing.publishedAt.toISOString() },
        after: { title: parsed.data.title, body: parsed.data.body, publishedAt: publishedAt.toISOString() },
      },
    });
    return updated;
  });
  return NextResponse.json({ notice });
});

export const DELETE = withAdminRoute(async (admin, _request: Request, context: NoticeRouteContext) => {
  void _request;
  const rawParams = await context.params;
  const parsedId = routeIdSchema.safeParse(rawParams.noticeId);
  if (!parsedId.success) return NextResponse.json({ error: "Notice not found." }, { status: 404 });
  const noticeId = parsedId.data;
  const existing = await prisma.notice.findUnique({ where: { id: noticeId }, select: { id: true, title: true, body: true, publishedAt: true } });
  if (!existing) return NextResponse.json({ error: "Notice not found." }, { status: 404 });

  await prisma.$transaction(async (tx) => {
    await tx.notice.delete({ where: { id: noticeId } });
    await writeAuditLog(tx, {
      actorId: admin.id,
      action: "NOTICE_DELETED",
      entityType: "Notice",
      entityId: noticeId,
      metadata: { title: existing.title, body: existing.body, publishedAt: existing.publishedAt.toISOString() },
    });
  });
  return NextResponse.json({ success: true });
});

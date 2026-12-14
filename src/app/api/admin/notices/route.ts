import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminRoute } from "@/lib/admin-api";
import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const noticeSchema = z.object({
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(5).max(10_000),
  publishedAt: z.string().datetime({ offset: true }),
});

function makeSlug(title: string) {
  const base = title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "notice";
  return `${base}-${randomUUID().slice(0, 8)}`;
}

export const GET = withAdminRoute(async () => {
  const notices = await prisma.notice.findMany({ orderBy: { publishedAt: "desc" }, select: { id: true, slug: true, title: true, body: true, publishedAt: true } });
  return NextResponse.json({ notices });
});

export const POST = withAdminRoute(async (admin, request: Request) => {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid notice." }, { status: 400 }); }
  const parsed = noticeSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Check the title, body, and publish date." }, { status: 400 });
  const publishedAt = new Date(parsed.data.publishedAt);

  const notice = await prisma.$transaction(async (tx) => {
    const created = await tx.notice.create({
      data: { slug: makeSlug(parsed.data.title), title: parsed.data.title, body: parsed.data.body, publishedAt, authorId: admin.id },
      select: { id: true, title: true, publishedAt: true },
    });
    await writeAuditLog(tx, {
      actorId: admin.id,
      action: "NOTICE_CREATED",
      entityType: "Notice",
      entityId: created.id,
      metadata: { title: created.title, publishedAt: created.publishedAt.toISOString() },
    });
    return created;
  });
  return NextResponse.json({ notice }, { status: 201 });
});

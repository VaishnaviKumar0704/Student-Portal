import { NextResponse } from "next/server";
import { withAdminRoute } from "@/lib/admin-api";
import { prisma } from "@/lib/prisma";

export const GET = withAdminRoute(async () => {
  const entries = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { actor: { select: { email: true } } },
  });
  return NextResponse.json({ entries });
});

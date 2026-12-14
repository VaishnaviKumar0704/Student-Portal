import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import type { ResolvedResultRow } from "@/lib/admin-results";

export async function publishResultRows(actorId: string, rows: ResolvedResultRow[]) {
  await prisma.$transaction(async (tx) => {
    for (const row of rows) {
      const result = await tx.result.upsert({
        where: { studentId_courseId_termId: { studentId: row.studentId, courseId: row.courseId, termId: row.termId } },
        update: {
          score: row.marks,
          grade: row.grade,
          status: row.status,
          publishedAt: new Date(),
        },
        create: {
          studentId: row.studentId,
          courseId: row.courseId,
          termId: row.termId,
          score: row.marks,
          grade: row.grade,
          status: row.status,
          publishedAt: new Date(),
        },
        select: { id: true },
      });
      await writeAuditLog(tx, {
        actorId,
        action: "RESULT_PUBLISHED",
        entityType: "Result",
        entityId: result.id,
        metadata: {
          studentNumber: row.studentNumber,
          courseCode: row.courseCode,
          term: row.term,
          marks: row.marks,
          grade: row.grade,
          status: row.status,
        },
      });
    }
  });
  return rows.length;
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminRoute } from "@/lib/admin-api";
import { resolveResultRows } from "@/lib/admin-results";
import { publishResultRows } from "@/lib/result-publishing";

const singleResultSchema = z.object({
  studentId: z.string().trim().min(1).max(40),
  courseCode: z.string().trim().min(1).max(40),
  term: z.coerce.number().int().positive(),
  marks: z.coerce.number().min(0).max(100),
});

export const POST = withAdminRoute(async (admin, request: Request) => {
  let input: unknown;
  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) input = await request.json();
    else { const formData = await request.formData(); input = Object.fromEntries(formData.entries()); }
  } catch { return NextResponse.json({ error: "Invalid result entry." }, { status: 400 }); }
  const parsed = singleResultSchema.safeParse(input);
  if (!parsed.success) return NextResponse.json({ error: "Check the student ID, course, term, and marks." }, { status: 400 });

  const resolved = await resolveResultRows([{
    rowNumber: 1,
    studentId: parsed.data.studentId,
    courseCode: parsed.data.courseCode,
    term: parsed.data.term,
    marks: parsed.data.marks,
  }]);
  if (resolved.errors.length > 0 || resolved.rows.length !== 1) {
    return NextResponse.json({ error: resolved.errors[0]?.errors.join(" ") ?? "Could not validate this result." }, { status: 400 });
  }

  await publishResultRows(admin.id, resolved.rows);
  return NextResponse.json({ success: true });
});

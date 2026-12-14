import { withSafeApiErrors } from "@/lib/safe-api";
import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/rbac";
import { getStudentResults } from "@/lib/student-data";
import { buildSessionResultPdfData, generateResultPdf } from "@/lib/result-pdf";
import { z } from "zod";

const pdfQuerySchema = z.object({ term: z.string().max(10).regex(/^\d+$/) });

async function getHandler(request: NextRequest) {
  const user = await requireRole("STUDENT");
  if (!user.student) return NextResponse.json({ error: "Student account required." }, { status: 403 });
  const query = pdfQuerySchema.safeParse({ term: request.nextUrl.searchParams.get("term") });
  if (!query.success) return NextResponse.json({ error: "Choose a valid term." }, { status: 400 });
  const data = await getStudentResults({ term: query.data.term, programme: "all" });
  if (!data.selectedTerm) return NextResponse.json({ error: "Choose a term to download." }, { status: 400 });
  const pdf = generateResultPdf(buildSessionResultPdfData(user.student.id, data.student, data.selectedTerm.name, data.sgpa, data.results));
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="northfield-result-${data.selectedTerm.sequence}.pdf"`, "Cache-Control": "private, no-store" },
  });
}

export const GET = withSafeApiErrors(getHandler);

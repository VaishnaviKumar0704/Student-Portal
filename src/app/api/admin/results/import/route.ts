import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminRoute } from "@/lib/admin-api";
import { resolveResultRows } from "@/lib/admin-results";
import { publishResultRows } from "@/lib/result-publishing";
import { MAX_RESULTS_CSV_BYTES, validateResultCsvText } from "@/lib/results-csv";

const fileSchema = z.instanceof(File).refine((file) => file.size > 0 && file.size <= MAX_RESULTS_CSV_BYTES, "Choose a CSV file no larger than 1 MB.");
const contentLengthSchema = z.string().regex(/^\d+$/).transform(Number);

export const POST = withAdminRoute(async (admin, request: Request) => {
  const contentLength = contentLengthSchema.safeParse(request.headers.get("content-length"));
  if (!contentLength.success) return NextResponse.json({ error: "A valid upload size is required." }, { status: 411 });
  if (contentLength.data > MAX_RESULTS_CSV_BYTES + 64_000) return NextResponse.json({ error: "CSV file must be no larger than 1 MB." }, { status: 413 });
  let formData: FormData;
  try { formData = await request.formData(); } catch { return NextResponse.json({ error: "Upload a CSV file." }, { status: 400 }); }
  const file = fileSchema.safeParse(formData.get("file"));
  if (!file.success) return NextResponse.json({ error: file.error.issues[0]?.message ?? "Choose a CSV file." }, { status: 400 });

  const parsed = validateResultCsvText(await file.data.text());
  const resolved = parsed.rows.length > 0 ? await resolveResultRows(parsed.rows) : { rows: [], errors: [] };
  const errors = [...parsed.errors, ...resolved.errors];
  if (errors.length > 0 || parsed.rows.length === 0 || resolved.rows.length !== parsed.rows.length) {
    return NextResponse.json({ error: "Import stopped. Fix every row error before importing.", errors }, { status: 400 });
  }

  const imported = await publishResultRows(admin.id, resolved.rows);
  return NextResponse.json({ success: true, imported });
});

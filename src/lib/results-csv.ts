import { ResultStatus } from "@prisma/client";
import { z } from "zod";

export const MAX_RESULTS_CSV_BYTES = 1_000_000;
export const MAX_RESULTS_CSV_ROWS = 500;

export type RawResultCsvRow = { rowNumber: number; studentId: string; courseCode: string; term: number; marks: number };
export type CsvRowError = { rowNumber: number; errors: string[] };

const csvInputSchema = z.object({
  studentId: z.string().trim().min(1, "Student ID is required.").max(40),
  courseCode: z.string().trim().min(1, "Course code is required.").max(40),
  term: z.string().trim().regex(/^\d+$/, "Term must be a positive term number.").transform(Number).pipe(z.number().int().positive()),
  marks: z.string().trim().regex(/^\d{1,3}(?:\.\d{1,2})?$/, "Marks must be a number from 0 to 100.").transform(Number).pipe(z.number().min(0).max(100)),
});

function parseCsvRecords(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some((value) => value.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (quoted) return { rows: [] as string[][], error: "The CSV contains an unclosed quoted field." };
  row.push(field);
  if (row.some((value) => value.trim() !== "")) rows.push(row);
  return { rows, error: null };
}

export function validateResultCsvText(text: string) {
  const parsedCsv = parseCsvRecords(text);
  if (parsedCsv.error) return { rows: [] as RawResultCsvRow[], errors: [{ rowNumber: 1, errors: [parsedCsv.error] }] };
  if (parsedCsv.rows.length === 0) return { rows: [] as RawResultCsvRow[], errors: [{ rowNumber: 1, errors: ["The CSV is empty."] }] };

  const headers = parsedCsv.rows[0].map((header, index) => (index === 0 ? header.replace(/^\uFEFF/, "") : header).trim().toLowerCase());
  const expectedHeaders = ["studentid", "coursecode", "term", "marks"];
  if (headers.length !== expectedHeaders.length || headers.some((header, index) => header !== expectedHeaders[index])) {
    return { rows: [] as RawResultCsvRow[], errors: [{ rowNumber: 1, errors: ["Use the header: studentId,courseCode,term,marks."] }] };
  }

  const records = parsedCsv.rows.slice(1);
  if (records.length === 0) return { rows: [] as RawResultCsvRow[], errors: [{ rowNumber: 2, errors: ["The CSV must contain at least one result row."] }] };
  if (records.length > MAX_RESULTS_CSV_ROWS) {
    return { rows: [] as RawResultCsvRow[], errors: [{ rowNumber: 1, errors: [`Upload no more than ${MAX_RESULTS_CSV_ROWS} result rows at a time.`] }] };
  }

  const rows: RawResultCsvRow[] = [];
  const errors: CsvRowError[] = [];
  const seen = new Set<string>();
  records.forEach((record, index) => {
    const rowNumber = index + 2;
    if (record.length !== expectedHeaders.length) {
      errors.push({ rowNumber, errors: [`Expected ${expectedHeaders.length} columns but found ${record.length}.`] });
      return;
    }
    const result = csvInputSchema.safeParse({
      studentId: record[0],
      courseCode: record[1],
      term: record[2],
      marks: record[3],
    });
    if (!result.success) {
      errors.push({ rowNumber, errors: result.error.issues.map((issue) => issue.message) });
      return;
    }
    const normalized = { ...result.data, rowNumber };
    const key = `${normalized.studentId.toUpperCase()}|${normalized.courseCode.toUpperCase()}|${normalized.term}`;
    if (seen.has(key)) {
      errors.push({ rowNumber, errors: ["This student, course, and term are duplicated in the CSV."] });
      return;
    }
    seen.add(key);
    rows.push(normalized);
  });
  return { rows, errors };
}

export function gradeForMarks(marks: number) {
  if (marks >= 85) return "A";
  if (marks >= 70) return "B";
  if (marks >= 60) return "C";
  if (marks >= 50) return "D";
  return "F";
}

export function statusForMarks(marks: number) {
  return marks >= 50 ? ResultStatus.PASS : ResultStatus.FAIL;
}

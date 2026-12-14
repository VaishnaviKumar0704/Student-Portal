import { prisma } from "@/lib/prisma";
import { gradeForMarks, statusForMarks, type RawResultCsvRow } from "@/lib/results-csv";

export type ResolvedResultRow = RawResultCsvRow & {
  studentId: string;
  courseId: string;
  termId: string;
  studentNumber: string;
  courseCode: string;
  termName: string;
  grade: string;
  status: "PASS" | "FAIL";
};

export type ResolvedResultRowError = { rowNumber: number; errors: string[] };

export async function resolveResultRows(rows: RawResultCsvRow[]) {
  const studentNumbers = [...new Set(rows.map((row) => row.studentId))];
  const courseCodes = [...new Set(rows.map((row) => row.courseCode))];
  const termSequences = [...new Set(rows.map((row) => row.term))];
  const [students, courses] = await Promise.all([
    prisma.student.findMany({ where: { studentNumber: { in: studentNumbers } }, select: { id: true, studentNumber: true, programmeId: true } }),
    prisma.course.findMany({ where: { code: { in: courseCodes } }, select: { id: true, code: true, programmeId: true } }),
  ]);
  const programmeIds = [...new Set(students.map((student) => student.programmeId))];
  const terms = await prisma.term.findMany({
    where: { programmeId: { in: programmeIds }, sequence: { in: termSequences } },
    select: { id: true, programmeId: true, sequence: true, name: true },
  });
  const studentByNumber = new Map(students.map((student) => [student.studentNumber.toUpperCase(), student]));
  const courseByCode = new Map(courses.map((course) => [course.code.toUpperCase(), course]));
  const termByProgrammeSequence = new Map(terms.map((term) => [`${term.programmeId}|${term.sequence}`, term]));
  const validRows: ResolvedResultRow[] = [];
  const errors: ResolvedResultRowError[] = [];

  for (const row of rows) {
    const rowErrors: string[] = [];
    const student = studentByNumber.get(row.studentId.toUpperCase());
    const course = courseByCode.get(row.courseCode.toUpperCase());
    if (!student) rowErrors.push(`Student ID ${row.studentId} was not found.`);
    if (!course) rowErrors.push(`Course ${row.courseCode} was not found.`);
    if (student && course && student.programmeId !== course.programmeId) {
      rowErrors.push(`Course ${row.courseCode} is not part of ${row.studentId}'s programme.`);
    }
    const term = student ? termByProgrammeSequence.get(`${student.programmeId}|${row.term}`) : undefined;
    if (student && !term) rowErrors.push(`Term ${row.term} was not found for ${row.studentId}'s programme.`);
    if (rowErrors.length > 0 || !student || !course || !term) {
      errors.push({ rowNumber: row.rowNumber, errors: rowErrors });
      continue;
    }
    validRows.push({
      ...row,
      studentId: student.id,
      studentNumber: student.studentNumber,
      courseId: course.id,
      courseCode: course.code,
      termId: term.id,
      termName: term.name,
      grade: gradeForMarks(row.marks),
      status: statusForMarks(row.marks),
    });
  }
  return { rows: validRows, errors };
}

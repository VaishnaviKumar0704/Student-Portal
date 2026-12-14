export type ResultPdfData = {
  name: string;
  studentId: string;
  programme: string;
  term: string;
  sgpa: number | null;
  courses: Array<{ code: string; title: string; marks: string; grade: string }>;
};

export function buildSessionResultPdfData<T extends { id: string; firstName: string; lastName: string; studentNumber: string; programme: { name: string } }>(
  sessionStudentId: string,
  student: T,
  term: string,
  sgpa: number | null,
  results: Array<{ studentId: string; course: { code: string; title: string }; score: { toFixed: (digits: number) => string }; grade: string }>,
): ResultPdfData {
  if (student.id !== sessionStudentId) throw new Error("PDF student does not match the authenticated session.");
  return {
    name: `${student.firstName} ${student.lastName}`,
    studentId: student.studentNumber,
    programme: student.programme.name,
    term,
    sgpa,
    courses: results.filter((result) => result.studentId === sessionStudentId).map((result) => ({
      code: result.course.code, title: result.course.title, marks: result.score.toFixed(2), grade: result.grade,
    })),
  };
}

function pdfText(value: string) {
  return value.normalize("NFKD").replace(/[^\x20-\x7E]/g, "?").replace(/([\\()])/g, "\\$1");
}

function textLine(value: string, x: number, y: number, size = 10, color = "0.16 0.22 0.34") {
  return `BT /F1 ${size} Tf ${color} rg ${x} ${y} Td (${pdfText(value)}) Tj ET\n`;
}

export function generateResultPdf(data: ResultPdfData) {
  const pages: string[] = [];
  const rowsPerPage = 24;
  const chunks = Array.from({ length: Math.max(1, Math.ceil(data.courses.length / rowsPerPage)) }, (_, index) => data.courses.slice(index * rowsPerPage, (index + 1) * rowsPerPage));
  for (const [pageIndex, courses] of chunks.entries()) {
    let content = "0.12 0.22 0.45 rg 0 730 612 62 re f\n";
    content += textLine("NORTHFIELD UNIVERSITY", 44, 760, 15, "1 1 1");
    content += textLine("OFFICIAL ACADEMIC RESULT", 44, 741, 9, "0.86 0.90 0.98");
    content += textLine(`Student: ${data.name}`, 44, 700, 11);
    content += textLine(`Student ID: ${data.studentId}`, 44, 680, 10);
    content += textLine(`Programme: ${data.programme}`, 44, 662, 10);
    content += textLine(`Term: ${data.term}`, 44, 644, 10);
    content += textLine(`SGPA: ${data.sgpa === null ? "Not available" : data.sgpa.toFixed(2)}`, 430, 680, 12, "0.12 0.22 0.45");
    content += "0.84 0.87 0.91 RG 44 624 m 568 624 l S\n";
    content += textLine("COURSE", 44, 604, 8, "0.38 0.43 0.53");
    content += textLine("TITLE", 190, 604, 8, "0.38 0.43 0.53");
    content += textLine("MARKS", 450, 604, 8, "0.38 0.43 0.53");
    content += textLine("GRADE", 520, 604, 8, "0.38 0.43 0.53");
    let y = 582;
    courses.forEach((course, index) => {
      if (index % 2 === 0) content += `0.96 0.97 0.99 rg 42 ${y - 7} 528 20 re f\n`;
      content += textLine(course.code.slice(0, 20), 48, y, 9);
      content += textLine(course.title.slice(0, 38), 190, y, 9);
      content += textLine(course.marks, 454, y, 9);
      content += textLine(course.grade.slice(0, 8), 524, y, 9);
      y -= 22;
    });
    content += textLine(`Page ${pageIndex + 1} of ${chunks.length}`, 485, 34, 8, "0.45 0.49 0.56");
    content += textLine("Student academic record · Generated securely from your portal account", 44, 34, 8, "0.45 0.49 0.56");
    pages.push(content);
  }

  const objects: string[] = ["<< /Type /Catalog /Pages 2 0 R >>", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  const pageRefs = pages.map((_, index) => `${4 + index * 2} 0 R`);
  objects[1] = `<< /Type /Pages /Kids [${pageRefs.join(" ")}] /Count ${pages.length} >>`;
  pages.forEach((content, index) => {
    const pageObjectId = 4 + index * 2;
    const streamObjectId = pageObjectId + 1;
    objects[pageObjectId - 1] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${streamObjectId} 0 R >>`;
    objects[streamObjectId - 1] = `<< /Length ${Buffer.byteLength(content, "ascii")} >>\nstream\n${content}endstream`;
  });
  let output = "%PDF-1.4\n%Northfield\n";
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(Buffer.byteLength(output, "ascii")); output += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xrefOffset = Buffer.byteLength(output, "ascii");
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => { output += `${String(offset).padStart(10, "0")} 00000 n \n`; });
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(output, "ascii");
}

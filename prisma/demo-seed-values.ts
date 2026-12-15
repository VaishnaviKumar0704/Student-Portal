import { ResultStatus } from "@prisma/client";

export function getSeededResultValues(studentIndex: number, termSequence: number, courseIndex: number) {
  const seededFailure = studentIndex < 3 && termSequence === 1 && (courseIndex === 0 || courseIndex === 2);
  const score = seededFailure
    ? 42 + courseIndex
    : 60 + ((studentIndex * 7 + termSequence * 9 + courseIndex * 5) % 41);
  const status = score >= 50 ? ResultStatus.PASS : ResultStatus.FAIL;
  const grade = score < 50 ? "F" : score >= 85 ? "A" : score >= 70 ? "B" : score >= 60 ? "C" : "D";
  return { score, grade, status };
}

import type { Prisma } from "@prisma/client";

/** Student identity always comes from the authenticated session, never a request parameter. */
export function buildStudentResultsWhere(
  studentIdFromSession: string,
  programmeIdFromSession: string,
  termIdFromProgramme?: string,
): Prisma.ResultWhereInput {
  return {
    studentId: studentIdFromSession,
    course: { programmeId: programmeIdFromSession },
    ...(termIdFromProgramme ? { termId: termIdFromProgramme } : {}),
  };
}

export function isOwnProgrammeFilter(requestedProgrammeId: string | undefined, programmeIdFromSession: string) {
  return !requestedProgrammeId || requestedProgrammeId === "all" || requestedProgrammeId === programmeIdFromSession;
}

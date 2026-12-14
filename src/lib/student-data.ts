import { ReexamStatus, ResultStatus } from "@prisma/client";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";
import { buildStudentResultsWhere, isOwnProgrammeFilter } from "@/lib/student-queries";
import { studentResultsQuerySchema } from "@/lib/input-validation";

async function getSessionStudent() {
  const user = await requireRole("STUDENT");
  if (!user.student) redirect("/login");
  return prisma.student.findUniqueOrThrow({
    where: { id: user.student.id },
    include: { programme: true, user: { select: { email: true } } },
  });
}

export function resolveCurrentTermName(
  terms: { name: string; startsAt: Date | null; endsAt: Date | null }[],
  latestResultTermName: string | null,
  now = new Date(),
) {
  const term = terms.find((candidate) => candidate.startsAt && candidate.startsAt <= now && (!candidate.endsAt || candidate.endsAt >= now));
  return term?.name ?? latestResultTermName ?? "Not set";
}

async function getLatestResultTermName(studentId: string, programmeId: string) {
  const latestResult = await prisma.result.findFirst({
    where: { studentId, publishedAt: { not: null }, term: { programmeId } },
    orderBy: { term: { sequence: "desc" } },
    select: { term: { select: { name: true } } },
  });
  return latestResult?.term.name ?? null;
}

export async function getStudentDashboardData() {
  const student = await getSessionStudent();
  const now = new Date();
  const [terms, latestResultTermName, notices, reexamRegistrations, pendingReexams] = await Promise.all([
    prisma.term.findMany({ where: { programmeId: student.programmeId }, orderBy: { sequence: "asc" } }),
    getLatestResultTermName(student.id, student.programmeId),
    prisma.notice.findMany({
      where: { publishedAt: { lte: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      orderBy: { publishedAt: "desc" },
      take: 3,
      select: { id: true, title: true, body: true, publishedAt: true },
    }),
    prisma.reexamRegistration.findMany({
      where: { studentId: student.id },
      orderBy: { registeredAt: "desc" },
      take: 3,
      include: { course: { select: { code: true, title: true } }, term: { select: { name: true } } },
    }),
    prisma.reexamRegistration.count({
      where: { studentId: student.id, status: { in: [ReexamStatus.PENDING, ReexamStatus.REGISTERED] } },
    }),
  ]);

  return {
    student,
    currentTerm: resolveCurrentTermName(terms, latestResultTermName, now),
    notices,
    pendingReexams,
    reexamRegistrations,
  };
}

export async function getStudentFailedCourses() {
  const student = await getSessionStudent();
  return prisma.result.findMany({
    where: { studentId: student.id, status: ResultStatus.FAIL },
    include: {
      course: { select: { code: true, title: true, credits: true } },
      term: { select: { name: true, sequence: true } },
      reexamRegistrations: {
        where: { studentId: student.id },
        select: { id: true, status: true },
      },
    },
    orderBy: [{ term: { sequence: "asc" } }, { course: { code: "asc" } }],
  });
}

export async function getStudentProfileData() {
  const student = await getSessionStudent();
  const [terms, latestResultTermName] = await Promise.all([
    prisma.term.findMany({
      where: { programmeId: student.programmeId },
      orderBy: { sequence: "asc" },
      select: { name: true, startsAt: true, endsAt: true },
    }),
    getLatestResultTermName(student.id, student.programmeId),
  ]);
  return { student, currentTerm: resolveCurrentTermName(terms, latestResultTermName) };
}

export async function getStudentNotices() {
  await getSessionStudent();
  const now = new Date();
  return prisma.notice.findMany({
    where: { publishedAt: { lte: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
    orderBy: { publishedAt: "desc" },
    select: { id: true, title: true, body: true, publishedAt: true },
  });
}

function gradePoints(grade: string, status: ResultStatus) {
  if (status === ResultStatus.FAIL) return 0;
  const normalized = grade.trim().toUpperCase();
  const points: Record<string, number> = {
    "A+": 4, A: 4, "A-": 3.7,
    "B+": 3.3, B: 3, "B-": 2.7,
    "C+": 2.3, C: 2, "C-": 1.7,
    "D+": 1.3, D: 1, "D-": 0.7,
    F: 0,
  };
  return points[normalized] ?? 0;
}

function calculateGpa(results: { grade: string; status: ResultStatus; course: { credits: number } }[]) {
  const credits = results.reduce((total, result) => total + result.course.credits, 0);
  if (credits === 0) return null;
  const weightedPoints = results.reduce(
    (total, result) => total + gradePoints(result.grade, result.status) * result.course.credits,
    0,
  );
  return Number((weightedPoints / credits).toFixed(2));
}

export async function getStudentResults(searchParams: Record<string, string | string[] | undefined>) {
  const student = await getSessionStudent();
  const validatedSearchParams = studentResultsQuerySchema.safeParse(searchParams);
  const safeSearchParams = validatedSearchParams.success ? validatedSearchParams.data : { term: "invalid", programme: undefined };
  const terms = await prisma.term.findMany({
    where: { programmeId: student.programmeId },
    orderBy: { sequence: "asc" },
    select: { id: true, name: true, sequence: true },
  });
  const termFilter = safeSearchParams.term;
  const requestedSequence = termFilter && /^\d+$/.test(termFilter) ? Number(termFilter) : undefined;
  const selectedTerm = termFilter === "all"
    ? undefined
    : requestedSequence === undefined
      ? terms.at(-1)
      : terms.find((term) => term.sequence === requestedSequence);
  const termFilterIsInvalid = termFilter !== undefined && termFilter !== "all" && !selectedTerm;
  const programmeFilter = safeSearchParams.programme;
  const programmeFilterIsAllowed = isOwnProgrammeFilter(programmeFilter, student.programmeId);

  const allResults = programmeFilterIsAllowed
    ? await prisma.result.findMany({
      where: buildStudentResultsWhere(student.id, student.programmeId),
      include: {
        course: { select: { code: true, title: true, credits: true } },
        term: { select: { id: true, name: true, sequence: true } },
        academicApplications: { where: { studentId: student.id }, include: { payments: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, status: true } } } },
      },
      orderBy: [{ term: { sequence: "asc" } }, { course: { code: "asc" } }],
    })
    : [];
  const visibleResults = selectedTerm
    ? allResults.filter((result) => result.term.id === selectedTerm.id)
    : termFilterIsInvalid || !programmeFilterIsAllowed ? [] : allResults;

  return {
    student,
    terms,
    selectedTerm,
    selectedTermValue: selectedTerm ? String(selectedTerm.sequence) : "all",
    selectedProgramme: programmeFilter === student.programmeId ? student.programmeId : "all",
    results: visibleResults,
    sgpa: selectedTerm ? calculateGpa(allResults.filter((result) => result.term.id === selectedTerm.id)) : null,
    cgpa: calculateGpa(allResults),
    hasResults: allResults.length > 0,
  };
}

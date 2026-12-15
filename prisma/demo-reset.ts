import { PrismaClient } from "@prisma/client";
import { getSeededResultValues } from "./demo-seed-values";

const demoStudentNumbers = Array.from({ length: 40 }, (_, index) => `NF-${String(index + 1).padStart(3, "0")}`);
const resetStudentsWithFailures = ["NF-001", "NF-002", "NF-003"];
const seededPublishedAt = new Date("2026-06-01T00:00:00Z");

async function main(args: string[]) {
  if (!args.includes("--confirm")) {
    console.error("Refusing to reset demo data without the explicit --confirm flag.");
    console.error("Run: npm run demo:reset -- --confirm");
    process.exitCode = 1;
    return;
  }

  const { loadEnvConfig } = await import("@next/env");
  loadEnvConfig(process.cwd());
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("Demo reset requires DATABASE_URL.");
    process.exitCode = 1;
    return;
  }

  let databaseHost: string;
  try {
    databaseHost = new URL(databaseUrl).hostname;
  } catch {
    console.error("Demo reset could not determine the database host from DATABASE_URL.");
    process.exitCode = 1;
    return;
  }

  console.log(`Target database host: ${databaseHost}`);
  const prisma = new PrismaClient();
  try {
    const counts = await prisma.$transaction(async (tx) => {
      const students = await tx.student.findMany({
        where: { studentNumber: { in: demoStudentNumbers } },
        select: { id: true, studentNumber: true, programmeId: true },
      });
      if (students.length !== demoStudentNumbers.length) throw new Error("The full demo student set is not present.");

      const programmeIds = [...new Set(students.map((student) => student.programmeId))];
      const [terms, courses] = await Promise.all([
        tx.term.findMany({ where: { programmeId: { in: programmeIds }, sequence: 1 }, select: { id: true, programmeId: true } }),
        tx.course.findMany({ where: { programmeId: { in: programmeIds } }, orderBy: [{ programmeId: "asc" }, { code: "asc" }], select: { id: true, programmeId: true } }),
      ]);
      const termByProgramme = new Map(terms.map((term) => [term.programmeId, term]));
      const coursesByProgramme = new Map<string, string[]>();
      for (const course of courses) {
        const programmeCourses = coursesByProgramme.get(course.programmeId) ?? [];
        if (programmeCourses.length < 4) programmeCourses.push(course.id);
        coursesByProgramme.set(course.programmeId, programmeCourses);
      }
      const failureResults = students.flatMap((student) => {
        if (!resetStudentsWithFailures.includes(student.studentNumber)) return [];
        const term = termByProgramme.get(student.programmeId);
        const programmeCourses = coursesByProgramme.get(student.programmeId) ?? [];
        if (!term || programmeCourses.length < 4) throw new Error("Term 1 courses are missing for a demo programme.");
        const studentIndex = Number(student.studentNumber.slice(-3)) - 1;
        return [0, 2].map((courseIndex) => ({
          studentId: student.id,
          courseId: programmeCourses[courseIndex]!,
          termId: term.id,
          ...getSeededResultValues(studentIndex, 1, courseIndex),
          publishedAt: seededPublishedAt,
        }));
      });

      const studentIds = students.map((student) => student.id);
      const registrations = await tx.reexamRegistration.deleteMany({ where: { studentId: { in: studentIds } } });
      const applications = await tx.academicApplication.deleteMany({ where: { studentId: { in: studentIds } } });
      const payments = await tx.payment.deleteMany({ where: { studentId: { in: studentIds } } });
      const tickets = await tx.ticket.deleteMany({ where: { studentId: { in: studentIds } } });
      for (const result of failureResults) {
        await tx.result.upsert({
          where: { studentId_courseId_termId: { studentId: result.studentId, courseId: result.courseId, termId: result.termId } },
          update: { score: result.score, grade: result.grade, status: result.status, publishedAt: result.publishedAt },
          create: result,
        });
      }
      return { registrations: registrations.count, payments: payments.count, applications: applications.count, tickets: tickets.count };
    });

    console.log(`Deleted ${counts.registrations} re-exam registrations, ${counts.payments} payments, ${counts.applications} academic applications, and ${counts.tickets} tickets for demo students.`);
    console.log("Restored the two Term 1 failed courses for NF-001, NF-002, and NF-003.");
  } catch {
    console.error("Demo reset failed. No diagnostic details were printed.");
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

void main(process.argv.slice(2));

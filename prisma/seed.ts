import { PrismaClient, ResultStatus, TicketPriority, TicketStatus, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const demoAdmin = { email: "admin@northfield.edu", password: "NorthfieldAdmin2026!" };
const demoStudent = { email: "student01@northfield.edu", password: "NorthfieldStudent2026!" };

const programmes = [
  { code: "BSC-CS", name: "Bachelor of Science in Computing" },
  { code: "BA-DES", name: "Bachelor of Arts in Design" },
] as const;

const noticeContent = [
  ["welcome", "Welcome to Northfield University", "The student portal is open for the new academic year."],
  ["term-dates", "Academic term dates", "Review your term calendar and key dates in the student portal."],
  ["results-window", "Results publication window", "Results will appear in your account after review is complete."],
  ["library-hours", "Library hours", "The library has extended study hours during assessment periods."],
  ["advising", "Academic advising appointments", "Book an advising appointment through your programme office."],
  ["reexam-guide", "Re-examination registration guide", "Check eligibility and registration dates before submitting a re-examination request."],
  ["support", "Student support services", "Contact the student support team if you need help accessing campus services."],
  ["maintenance", "Portal maintenance notice", "Scheduled maintenance will be announced here ahead of time."],
] as const;

async function main() {
  const currentYear = new Date().getUTCFullYear();
  const currentTermDates = {
    startsAt: new Date(Date.UTC(currentYear, 0, 1)),
    endsAt: new Date(Date.UTC(currentYear + 1, 11, 31, 23, 59, 59)),
  };
  const adminHash = await bcrypt.hash(demoAdmin.password, 12);
  const studentHash = await bcrypt.hash(demoStudent.password, 12);

  const admin = await prisma.user.upsert({
    where: { email: demoAdmin.email },
    update: { passwordHash: adminHash, role: UserRole.ADMIN, isActive: true },
    create: { email: demoAdmin.email, passwordHash: adminHash, role: UserRole.ADMIN },
  });

  const programmeRecords = await Promise.all(programmes.map((programme) =>
    prisma.programme.upsert({ where: { code: programme.code }, update: { name: programme.name }, create: programme }),
  ));

  const students = [];
  for (let index = 1; index <= 40; index += 1) {
    const programme = programmeRecords[index <= 20 ? 0 : 1];
    const number = String(index).padStart(3, "0");
    const email = `student${String(index).padStart(2, "0")}@northfield.edu`;
    const user = await prisma.user.upsert({
      where: { email },
      update: { passwordHash: studentHash, role: UserRole.STUDENT, isActive: true },
      create: { email, passwordHash: studentHash, role: UserRole.STUDENT },
    });
    const student = await prisma.student.upsert({
      where: { studentNumber: `NF-${number}` },
      update: { userId: user.id, programmeId: programme.id },
      create: {
        userId: user.id,
        studentNumber: `NF-${number}`,
        firstName: `Student${number}`,
        lastName: index % 2 === 0 ? "River" : "Parker",
        admissionYear: 2024,
        programmeId: programme.id,
      },
    });
    students.push(student);
  }

  const termsByProgramme = new Map<string, { id: string; sequence: number }[]>();
  const coursesByProgramme = new Map<string, { id: string; code: string }[][]>();
  for (const programme of programmeRecords) {
    const terms = [];
    const termCourses = [];
    for (let sequence = 1; sequence <= 3; sequence += 1) {
      const term = await prisma.term.upsert({
        where: { programmeId_sequence: { programmeId: programme.id, sequence } },
        update: { name: `Term ${sequence}`, ...(sequence === 3 ? currentTermDates : {}) },
        create: { programmeId: programme.id, sequence, name: `Term ${sequence}`, ...(sequence === 3 ? currentTermDates : {}) },
      });
      terms.push({ id: term.id, sequence });
      const courses = [];
      for (let courseNumber = 1; courseNumber <= 4; courseNumber += 1) {
        const code = `${programme.code}-${sequence}${String(courseNumber).padStart(2, "0")}`;
        const course = await prisma.course.upsert({
          where: { code },
          update: { title: `${programme.name} Foundations ${sequence}.${courseNumber}` },
          create: {
            programmeId: programme.id,
            code,
            title: `${programme.name} Foundations ${sequence}.${courseNumber}`,
            credits: 3,
          },
        });
        courses.push({ id: course.id, code });
      }
      termCourses.push(courses);
    }
    termsByProgramme.set(programme.id, terms);
    coursesByProgramme.set(programme.id, termCourses);
  }

  for (const [index, student] of students.entries()) {
    const terms = termsByProgramme.get(student.programmeId)!;
    const coursesByTerm = coursesByProgramme.get(student.programmeId)!;
    for (const term of terms) {
      for (const [courseIndex, course] of coursesByTerm[term.sequence - 1].entries()) {
        const seededFailure = index === 0 && term.sequence === 1 && (courseIndex === 0 || courseIndex === 2);
        const score = seededFailure ? 42 + courseIndex : 60 + ((index * 7 + term.sequence * 9 + courseIndex * 5) % 41);
        const status = score >= 50 ? ResultStatus.PASS : ResultStatus.FAIL;
        const grade = score < 50 ? "F" : score >= 85 ? "A" : score >= 70 ? "B" : score >= 60 ? "C" : "D";
        await prisma.result.upsert({
          where: { studentId_courseId_termId: { studentId: student.id, courseId: course.id, termId: term.id } },
          update: { score, grade, status, publishedAt: new Date("2026-06-01T00:00:00Z") },
          create: {
            studentId: student.id,
            courseId: course.id,
            termId: term.id,
            score,
            grade,
            status,
            publishedAt: new Date("2026-06-01T00:00:00Z"),
          },
        });
      }
    }
  }

  for (const [slug, title, body] of noticeContent) {
    await prisma.notice.upsert({
      where: { slug },
      update: { title, body, authorId: admin.id },
      create: { slug, title, body, authorId: admin.id },
    });
  }

  for (let index = 1; index <= 10; index += 1) {
    const student = students[(index * 3 - 1) % students.length];
    const reference = `NF-TKT-${String(index).padStart(4, "0")}`;
    const ticket = await prisma.ticket.upsert({
      where: { reference },
      update: { studentId: student.id },
      create: {
        reference,
        studentId: student.id,
        subject: ["Portal access", "Course registration", "Results question", "Profile update"][index % 4],
        description: `Demo support request ${index} for the student services team.`,
        status: index % 3 === 0 ? TicketStatus.IN_PROGRESS : TicketStatus.OPEN,
        priority: index % 4 === 0 ? TicketPriority.HIGH : TicketPriority.NORMAL,
      },
    });
    await prisma.ticketReply.upsert({
      where: { id: `demo-reply-${String(index).padStart(2, "0")}` },
      update: { ticketId: ticket.id, authorId: admin.id },
      create: {
        id: `demo-reply-${String(index).padStart(2, "0")}`,
        ticketId: ticket.id,
        authorId: admin.id,
        message: "Thanks for contacting student services. We are reviewing your request.",
      },
    });
  }

  console.log("Northfield University demo logins");
  console.log(`Admin:   ${demoAdmin.email} / ${demoAdmin.password}`);
  console.log(`Student: NF-001 / ${demoStudent.password} (student01@northfield.edu)`);
  console.log("All 40 student accounts use their NF-001 through NF-040 student ID and the same demo password.");
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());

import { getStudentProfileData } from "@/lib/student-data";

const details = [
  ["Full name", (student: Awaited<ReturnType<typeof getStudentProfileData>>["student"]) => `${student.firstName} ${student.lastName}`],
  ["Student ID", (student: Awaited<ReturnType<typeof getStudentProfileData>>["student"]) => student.studentNumber],
  ["Programme", (student: Awaited<ReturnType<typeof getStudentProfileData>>["student"]) => `${student.programme.name} (${student.programme.code})`],
  ["Email", (student: Awaited<ReturnType<typeof getStudentProfileData>>["student"]) => student.user.email],
  ["Enrollment year", (student: Awaited<ReturnType<typeof getStudentProfileData>>["student"]) => String(student.admissionYear)],
] as const;

export default async function StudentProfilePage() {
  const { student, currentTerm } = await getStudentProfileData();
  return (
    <main className="mx-auto max-w-4xl px-5 py-9 sm:px-8 sm:py-12">
      <p className="text-sm font-medium text-indigo-700">Your account</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Profile</h1>
      <p className="mt-2 text-slate-600">Your student record and programme details.</p>
      <dl className="mt-8 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-6">
        {details.map(([label, getValue]) => (
          <div key={label} className="grid gap-1 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
            <dt className="text-sm text-slate-500">{label}</dt>
            <dd className="text-sm font-medium text-slate-900">{getValue(student)}</dd>
          </div>
        ))}
        <div className="grid gap-1 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
          <dt className="text-sm text-slate-500">Current term</dt>
          <dd className="text-sm font-medium text-slate-900">{currentTerm}</dd>
        </div>
      </dl>
    </main>
  );
}

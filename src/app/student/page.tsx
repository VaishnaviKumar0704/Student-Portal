import Link from "next/link";
import { Suspense } from "react";
import { getStudentDashboardData } from "@/lib/student-data";

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

async function StudentDashboardContent() {
  const { student, currentTerm, notices, pendingReexams, reexamRegistrations } = await getStudentDashboardData();
  const displayName = `${student.firstName} ${student.lastName}`;

  return (
    <main className="mx-auto max-w-6xl px-5 py-9 sm:px-8 sm:py-12">
      <div className="mb-8">
        <p className="text-sm font-medium text-indigo-700">Student dashboard</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Welcome, {student.firstName}</h1>
        <p className="mt-2 text-slate-600">Your academic details and university updates in one place.</p>
      </div>

      <section aria-label="Profile summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">Student</p>
          <p className="mt-2 font-semibold">{displayName}</p>
          <p className="mt-1 text-sm text-slate-600">{student.studentNumber}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">Programme</p>
          <p className="mt-2 font-semibold">{student.programme.name}</p>
          <p className="mt-1 text-sm text-slate-600">{student.programme.code}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">Enrollment year</p>
          <p className="mt-2 font-semibold">{student.admissionYear}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">Email</p>
          <p className="mt-2 break-words text-sm font-semibold">{student.user.email}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-600">Current term</p>
          <p className="mt-2 font-semibold">{currentTerm}</p>
        </div>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Latest notices</h2>
              <p className="mt-1 text-sm text-slate-600">Recent updates from Northfield University.</p>
            </div>
            <Link href="/student/notices" className="text-sm font-medium text-indigo-700 hover:text-indigo-900">View all</Link>
          </div>
          {notices.length === 0 ? (
            <p className="mt-6 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">There are no notices to show right now.</p>
          ) : (
            <ul className="mt-5 divide-y divide-slate-100">
              {notices.map((notice) => (
                <li key={notice.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-medium">{notice.title}</h3>
                    <time className="text-xs text-slate-600" dateTime={notice.publishedAt.toISOString()}>{formatDate(notice.publishedAt)}</time>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{notice.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <Link href="/student/reexams" className="rounded-xl border border-amber-200 bg-amber-50 p-6 transition hover:border-amber-300">
          <p className="text-sm font-medium text-amber-900">Pending re-exams</p>
          <p className="mt-3 text-4xl font-semibold tracking-tight text-amber-950">{pendingReexams}</p>
          <p className="mt-2 text-sm text-amber-900">{pendingReexams === 1 ? "registration awaiting payment" : "registrations awaiting payment"}</p>
          {reexamRegistrations.length > 0 && (
            <ul className="mt-4 space-y-2 border-t border-amber-200 pt-4 text-xs text-amber-950">
              {reexamRegistrations.map((registration) => (
                <li key={registration.id} className="flex justify-between gap-3">
                  <span>{registration.course.code} · {registration.term.name}</span>
                  <span className="font-semibold">{registration.status.replaceAll("_", " ")}</span>
                </li>
              ))}
            </ul>
          )}
          <span className="mt-5 inline-block text-sm font-medium text-amber-950">View registrations →</span>
        </Link>
      </div>
    </main>
  );
}

export default function StudentDashboardPage() {
  return <Suspense fallback={<main className="mx-auto max-w-6xl px-5 py-12 text-sm text-slate-600 sm:px-8">Loading your dashboard…</main>}><StudentDashboardContent/></Suspense>;
}

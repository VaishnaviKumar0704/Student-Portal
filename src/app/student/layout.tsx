import type { ReactNode } from "react";
import Link from "next/link";
import { Suspense } from "react";
import { LogoutButton } from "@/components/logout-button";
import { requireRole } from "@/lib/rbac";

async function StudentShell({ children }: { children: ReactNode }) {
  const user = await requireRole("STUDENT");
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-5 sm:px-8">
          <div className="flex items-center justify-between gap-4">
            <Link href="/student" className="text-lg font-semibold tracking-tight text-indigo-800">
              Northfield University
            </Link>
            <div className="flex items-center gap-4">
              <span className="hidden text-sm text-slate-600 sm:inline">{user.student?.studentNumber}</span>
              <LogoutButton />
            </div>
          </div>
          <nav aria-label="Student navigation" className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
            <Link href="/student" className="text-slate-700 hover:text-indigo-700">Dashboard</Link>
            <Link href="/student/profile" className="text-slate-700 hover:text-indigo-700">Profile</Link>
            <Link href="/student/results" className="text-slate-700 hover:text-indigo-700">Results</Link>
            <Link href="/student/reexams" className="text-slate-700 hover:text-indigo-700">Re-exams</Link>
            <Link href="/student/notices" className="text-slate-700 hover:text-indigo-700">Notices</Link>
            <Link href="/student/tickets" className="text-slate-700 hover:text-indigo-700">Support</Link>
          </nav>
        </div>
      </header>
      {children}
    </div>
  );
}

function StudentLoading() {
  return <div className="mx-auto max-w-6xl px-5 py-12 text-sm text-slate-600 sm:px-8">Loading your student portal…</div>;
}

export default function StudentLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<StudentLoading />}>
      <StudentShell>{children}</StudentShell>
    </Suspense>
  );
}

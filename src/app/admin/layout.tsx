import type { ReactNode } from "react";
import { Suspense } from "react";
import Link from "next/link";
import { requireRole } from "@/lib/rbac";
import { LogoutButton } from "@/components/logout-button";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" aria-label="Loading administration" />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}

async function AdminShell({ children }: { children: ReactNode }) {
  await requireRole("ADMIN");
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link href="/admin" className="text-lg font-semibold tracking-tight text-indigo-800">Northfield University · Administration</Link>
          <div className="flex items-center gap-5">
            <nav aria-label="Administration navigation" className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
              <Link href="/admin/results" className="text-slate-700 hover:text-indigo-700">Results</Link>
              <Link href="/admin/notices" className="text-slate-700 hover:text-indigo-700">Notices</Link>
              <Link href="/admin/tickets" className="text-slate-700 hover:text-indigo-700">Tickets</Link>
              <Link href="/admin/applications" className="text-slate-700 hover:text-indigo-700">Applications</Link>
              <Link href="/admin/audit" className="text-slate-700 hover:text-indigo-700">Audit log</Link>
            </nav>
            <LogoutButton />
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}

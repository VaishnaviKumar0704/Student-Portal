import { LogoutButton } from "@/components/logout-button";
import { requireRole } from "@/lib/rbac";

export default async function StudentPage() {
  const user = await requireRole("STUDENT");
  return (
    <main className="mx-auto max-w-4xl p-8">
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="text-sm font-medium text-indigo-700">Northfield University</p>
          <h1 className="mt-2 text-3xl font-semibold">Student portal</h1>
          <p className="mt-2 text-slate-600">Welcome, {user.student?.studentNumber}.</p>
        </div>
        <LogoutButton />
      </div>
    </main>
  );
}

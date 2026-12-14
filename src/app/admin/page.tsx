import { LogoutButton } from "@/components/logout-button";
import { requireRole } from "@/lib/rbac";

export default async function AdminPage() {
  const user = await requireRole("ADMIN");
  return (
    <main className="mx-auto max-w-4xl p-8">
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="text-sm font-medium text-indigo-700">Northfield University</p>
          <h1 className="mt-2 text-3xl font-semibold">Administration</h1>
          <p className="mt-2 text-slate-600">Signed in as {user.email}.</p>
        </div>
        <LogoutButton />
      </div>
    </main>
  );
}

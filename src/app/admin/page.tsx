import { requireRole } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export default async function AdminPage() {
  await requireRole("ADMIN");
  const [openTickets, notices, results] = await Promise.all([
    prisma.ticket.count({ where: { status: "OPEN" } }),
    prisma.notice.count({ where: { publishedAt: { lte: new Date() } } }),
    prisma.result.count({ where: { publishedAt: { not: null } } }),
  ]);
  return (
    <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
      <p className="text-sm font-semibold uppercase tracking-widest text-indigo-700">Northfield University</p>
      <h1 className="mt-2 text-3xl font-semibold">Administration overview</h1>
      <p className="mt-2 text-slate-600">A clear view of student support and published academic records.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[['Open tickets', openTickets], ['Published notices', notices], ['Published results', results]].map(([label, count]) => <section key={label} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><p className="text-sm text-slate-600">{label}</p><p className="mt-3 text-4xl font-semibold text-indigo-900">{count}</p></section>)}
      </div>
    </main>
  );
}

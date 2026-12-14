import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";

export default async function AdminAuditPage() {
  await requireRole("ADMIN");
  const entries=await prisma.auditLog.findMany({include:{actor:true},orderBy:{createdAt:"desc"},take:100});
  return <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8"><h1 className="text-3xl font-semibold">Audit log</h1><p className="mt-2 text-slate-600">Latest 100 administrative actions.</p><div className="mt-6 overflow-x-auto rounded-2xl border bg-white"><table className="w-full text-left text-sm"><thead className="bg-slate-50"><tr>{["When","Actor","Action","Record","Details"].map(x=><th key={x} className="p-3 font-semibold">{x}</th>)}</tr></thead><tbody>{entries.map(e=><tr key={e.id} className="border-t"><td className="p-3 whitespace-nowrap">{e.createdAt.toLocaleString()}</td><td className="p-3">{e.actor.email}</td><td className="p-3">{e.action}</td><td className="p-3">{e.entityType} · {e.entityId}</td><td className="p-3">{e.metadata?JSON.stringify(e.metadata):"—"}</td></tr>)}</tbody></table></div></main>;
}

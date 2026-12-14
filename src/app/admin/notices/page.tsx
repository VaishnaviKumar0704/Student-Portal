import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";
import { NoticeForm, NoticeDeleteButton } from "@/components/admin-forms";

export default async function AdminNoticesPage() {
  await requireRole("ADMIN");
  const notices = await prisma.notice.findMany({ orderBy: { publishedAt: "desc" } });
  return <main className="mx-auto grid max-w-7xl gap-6 px-5 py-10 sm:px-8"><div><h1 className="text-3xl font-semibold">Notices</h1><p className="mt-2 text-slate-600">Create and manage student announcements.</p></div><NoticeForm/><div className="grid gap-4">{notices.map(n=><article key={n.id} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex items-start justify-between gap-4"><div><h2 className="text-lg font-semibold">{n.title}</h2><p className="mt-1 text-xs text-slate-600">Publishes {n.publishedAt.toLocaleString()}</p></div><NoticeDeleteButton id={n.id}/></div><p className="mt-3 whitespace-pre-wrap text-slate-700">{n.body}</p><details className="mt-4"><summary className="cursor-pointer text-sm font-medium text-indigo-800">Edit notice</summary><div className="mt-3"><NoticeForm notice={{id:n.id,title:n.title,body:n.body,publishedAt:n.publishedAt.toISOString().slice(0,16)}}/></div></details></article>)}</div></main>;
}

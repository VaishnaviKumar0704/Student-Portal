import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";
import { z } from "zod";

export default async function AdminTicketsPage({searchParams}:{searchParams:Promise<{status?:string}>}) {
  await requireRole("ADMIN");
  const querySchema=z.object({status:z.enum(["OPEN","IN_PROGRESS","RESOLVED","CLOSED"]).optional()}); const parsedQuery=querySchema.safeParse(await searchParams); if(!parsedQuery.success)notFound(); const valid=parsedQuery.data.status;
  const tickets=await prisma.ticket.findMany({where:valid?{status:valid}:undefined,include:{student:true},orderBy:{updatedAt:"desc"}});
  return <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8"><div className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-semibold">Student tickets</h1><p className="mt-2 text-slate-600">Review and respond to support requests.</p></div><nav className="flex gap-2 text-sm">{["ALL","OPEN","IN_PROGRESS","RESOLVED","CLOSED"].map(s=><Link key={s} href={s==="ALL"?"/admin/tickets":`/admin/tickets?status=${s}`} className="rounded-full border px-3 py-1.5">{s.replace("_"," ")}</Link>)}</nav></div><div className="mt-6 grid gap-3">{tickets.map(t=><Link key={t.id} href={`/admin/tickets/${t.id}`} className="rounded-xl border border-slate-200 bg-white p-5 hover:border-indigo-300"><div className="flex justify-between gap-4"><h2 className="font-semibold">{t.subject}</h2><span className="text-sm text-indigo-800">{t.status.replace("_"," ")}</span></div><p className="mt-2 text-sm text-slate-600">{t.reference} · {t.student.studentNumber} · {t.category}</p><p className="mt-2 line-clamp-2 text-sm text-slate-600">{t.description}</p></Link>)}</div>{!tickets.length&&<p className="mt-8 text-slate-600">No tickets match this filter.</p>}</main>;
}

import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";
import { AdminTicketStatus } from "@/components/admin-forms";
import { TicketReplyForm } from "@/components/ticket-reply-form";
import { routeIdSchema } from "@/lib/input-validation";

export default async function AdminTicketPage({params}:{params:Promise<{ticketId:string}>}) {
  await requireRole("ADMIN"); const rawParams=await params; const parsedParams=routeIdSchema.safeParse(rawParams.ticketId); if(!parsedParams.success)notFound(); const ticketId=parsedParams.data;
  const ticket=await prisma.ticket.findUnique({where:{id:ticketId},include:{student:true,replies:{include:{author:true},orderBy:{createdAt:"asc"}}}}); if(!ticket)notFound();
  return <main className="mx-auto max-w-4xl px-5 py-10 sm:px-8"><Link href="/admin/tickets" className="text-sm text-indigo-800">← All tickets</Link><div className="mt-4 flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm text-slate-600">{ticket.reference} · {ticket.student.studentNumber} · {ticket.category}</p><h1 className="mt-2 text-3xl font-semibold">{ticket.subject}</h1></div><AdminTicketStatus id={ticket.id} status={ticket.status}/></div><section className="mt-6 rounded-xl border bg-white p-5"><p className="whitespace-pre-wrap">{ticket.description}</p><p className="mt-3 text-xs text-slate-600">Submitted {ticket.createdAt.toLocaleString()}</p></section><div className="mt-5 grid gap-3">{ticket.replies.map(r=><article key={r.id} className="rounded-xl border bg-white p-5"><p className="whitespace-pre-wrap">{r.message}</p><p className="mt-3 text-xs text-slate-600">{r.author.email} · {r.createdAt.toLocaleString()}</p></article>)}</div>{ticket.status!=="CLOSED"&&<TicketReplyForm ticketId={ticket.id} endpoint={`/api/admin/tickets/${ticket.id}/replies`}/>}</main>;
}

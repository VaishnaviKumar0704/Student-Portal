import Link from "next/link";
import { notFound } from "next/navigation";
import { TicketStatus } from "@prisma/client";
import { TicketReplyForm } from "@/components/ticket-reply-form";
import { getMyTicket } from "@/lib/student-tickets";
import { routeIdSchema } from "@/lib/input-validation";

type StudentTicketPageProps = { params: Promise<{ ticketId: string }> };

export default async function StudentTicketPage({ params }: StudentTicketPageProps) {
  const rawParams = await params;
  const parsedParams = routeIdSchema.safeParse(rawParams.ticketId);
  if (!parsedParams.success) notFound();
  const ticketId = parsedParams.data;
  const ticket = await getMyTicket(ticketId);
  const replies = [
    { id: `initial-${ticket.id}`, message: ticket.description, createdAt: ticket.createdAt, role: "STUDENT" },
    ...ticket.replies.map((reply) => ({ ...reply, role: reply.author.role })),
  ];

  return (
    <main className="mx-auto max-w-4xl px-5 py-9 sm:px-8 sm:py-12">
      <Link href="/student/tickets" className="text-sm font-medium text-indigo-700 hover:text-indigo-900">← My tickets</Link>
      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-indigo-700">{ticket.reference} · {ticket.category.toLowerCase()}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{ticket.subject}</h1>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{ticket.status.replaceAll("_", " ")}</span>
      </div>
      <section aria-label="Ticket conversation" className="mt-8 space-y-4">
        {replies.map((reply) => (
          <article key={reply.id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-600">
              <span>{reply.role === "ADMIN" ? "Student services" : "You"}</span>
              <time dateTime={reply.createdAt.toISOString()}>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(reply.createdAt)}</time>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{reply.message}</p>
          </article>
        ))}
      </section>
      {ticket.status !== TicketStatus.CLOSED ? (
        <TicketReplyForm ticketId={ticket.id} />
      ) : (
        <p className="mt-6 rounded-lg bg-slate-100 p-4 text-sm text-slate-600">This ticket is closed and no longer accepts replies.</p>
      )}
    </main>
  );
}

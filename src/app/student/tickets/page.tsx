import Link from "next/link";
import { getMyTickets } from "@/lib/student-tickets";

export default async function StudentTicketsPage() {
  const tickets = await getMyTickets();
  return (
    <main className="mx-auto max-w-5xl px-5 py-9 sm:px-8 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-indigo-700">Student support</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">My tickets</h1>
          <p className="mt-2 text-slate-600">View support requests and follow up with the student services team.</p>
        </div>
        <Link href="/student/tickets/new" className="rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800">Raise a ticket</Link>
      </div>
      {tickets.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">You have not raised a ticket yet.</div>
      ) : (
        <ul className="mt-8 space-y-3">
          {tickets.map((ticket) => (
            <li key={ticket.id}>
              <Link href={`/student/tickets/${ticket.id}`} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 hover:border-indigo-200">
                <div>
                  <p className="text-xs font-medium text-slate-500">{ticket.reference} · {ticket.category.toLowerCase()}</p>
                  <h2 className="mt-1 font-semibold">{ticket.subject}</h2>
                  <p className="mt-1 text-xs text-slate-500">Updated {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(ticket.updatedAt)}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{ticket.status.replaceAll("_", " ")}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

import Link from "next/link";
import { NewTicketForm } from "@/components/new-ticket-form";
import { requireRole } from "@/lib/rbac";

export default async function NewStudentTicketPage() {
  await requireRole("STUDENT");
  return (
    <main className="mx-auto max-w-3xl px-5 py-9 sm:px-8 sm:py-12">
      <Link href="/student/tickets" className="text-sm font-medium text-indigo-700 hover:text-indigo-900">← My tickets</Link>
      <p className="mt-6 text-sm font-medium text-indigo-700">Student support</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Raise a ticket</h1>
      <p className="mt-2 text-slate-600">Tell us what you need help with. You can add follow-up messages later.</p>
      <NewTicketForm />
    </main>
  );
}

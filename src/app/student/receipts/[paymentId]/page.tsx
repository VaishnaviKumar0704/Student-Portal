import Link from "next/link";
import { notFound } from "next/navigation";
import { getOwnPaidReceipt } from "@/lib/reexam-data";
import { routeIdSchema } from "@/lib/input-validation";

type ReceiptPageProps = { params: Promise<{ paymentId: string }> };
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export default async function StudentReceiptPage({ params }: ReceiptPageProps) {
  const rawParams = await params;
  const parsedParams = routeIdSchema.safeParse(rawParams.paymentId);
  if (!parsedParams.success) notFound();
  const paymentId = parsedParams.data;
  const payment = await getOwnPaidReceipt(paymentId);

  return (
    <main className="mx-auto max-w-3xl px-5 py-9 sm:px-8 sm:py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-indigo-700">Northfield University</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">Payment receipt</h1>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800">Paid</span>
        </div>

        <dl className="grid gap-5 border-b border-slate-200 py-6 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-slate-600">Receipt number</dt>
            <dd className="mt-1 font-semibold">{payment.receiptNumber ?? "Unavailable"}</dd>
          </div>
          <div>
            <dt className="text-sm text-slate-600">Payment date</dt>
            <dd className="mt-1 font-semibold">{payment.paidAt ? new Intl.DateTimeFormat("en", { dateStyle: "long", timeStyle: "short" }).format(payment.paidAt) : "Unavailable"}</dd>
          </div>
          <div>
            <dt className="text-sm text-slate-600">Amount paid</dt>
            <dd className="mt-1 text-xl font-semibold">{money.format(Number(payment.amount))}</dd>
          </div>
          <div>
            <dt className="text-sm text-slate-600">Status</dt>
            <dd className="mt-1 font-semibold">{payment.status}</dd>
          </div>
        </dl>

        <h2 className="mt-6 font-semibold">Paid items</h2>
        <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 px-4">
          {payment.registrations.map((registration) => (
            <li key={registration.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
              <span className="font-medium">{registration.course.code} · {registration.course.title}</span>
              <span className="text-slate-600">{registration.term.name} · {registration.status}</span>
            </li>
          ))}
          {payment.academicApplications.map((application) => (
            <li key={application.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
              <span className="font-medium">{application.type === "PHOTOCOPY" ? "Photocopy" : "Revaluation"} · {application.course.code} · {application.course.title}</span>
              <span className="text-slate-600">{application.term.name} · {application.status.replaceAll("_", " ")}</span>
            </li>
          ))}
        </ul>
        <Link href={payment.purpose === "ACADEMIC_REQUEST" ? "/student/results" : "/student/reexams"} className="mt-7 inline-block text-sm font-medium text-indigo-700 hover:text-indigo-900">Back to your portal</Link>
      </div>
    </main>
  );
}

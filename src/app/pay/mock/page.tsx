import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { MockGatewayActions } from "@/components/mock-gateway-actions";
import { getOwnMockPayment } from "@/lib/reexam-data";
import { PaymentStatus } from "@prisma/client";
import { paymentIdQuerySchema } from "@/lib/input-validation";

type MockPaymentPageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

async function MockPaymentContent({ searchParams }: MockPaymentPageProps) {
  const params = await searchParams;
  const query = paymentIdQuerySchema.safeParse(params);
  if (!query.success) notFound();
  const paymentId = query.data.paymentId;
  const payment = await getOwnMockPayment(paymentId);
  if (payment.status === PaymentStatus.PAID) redirect(`/student/receipts/${payment.id}`);

  return (
    <main className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-indigo-700">Northfield University · Mock Gateway</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Review payment</h1>
        <p className="mt-2 text-sm text-slate-600">Review the items attached to this payment before using the mock gateway.</p>

        <div className="mt-7 rounded-xl bg-slate-50 p-5">
          <p className="text-sm text-slate-600">Amount due</p>
          <p className="mt-1 text-3xl font-semibold">{money.format(Number(payment.amount))}</p>
        </div>

        <h2 className="mt-7 font-semibold">Items</h2>
        <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 px-4">
          {payment.registrations.map((registration) => (
            <li key={registration.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
              <span className="font-medium">{registration.course.code} · {registration.course.title}</span>
              <span className="text-slate-600">{registration.term.name}</span>
            </li>
          ))}
          {payment.academicApplications.map((application) => (
            <li key={application.id} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
              <span className="font-medium">{application.type === "PHOTOCOPY" ? "Photocopy" : "Revaluation"} · {application.course.code} · {application.course.title}</span>
              <span className="text-slate-600">{application.term.name}</span>
            </li>
          ))}
        </ul>

        {payment.status === PaymentStatus.PENDING ? (
          <MockGatewayActions paymentId={payment.id} />
        ) : (
          <div className="mt-6 rounded-lg bg-rose-50 p-4 text-sm text-rose-900">
            This payment was marked {payment.status.toLowerCase()}. Return to your portal to continue.
            <div><Link href={payment.purpose === "ACADEMIC_REQUEST" ? "/student/results" : "/student/reexams"} className="mt-3 inline-block font-medium underline">Back to your portal</Link></div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function MockPaymentPage(props: MockPaymentPageProps) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-3xl px-5 py-12 text-sm text-slate-600">Loading payment…</main>}>
      <MockPaymentContent {...props} />
    </Suspense>
  );
}

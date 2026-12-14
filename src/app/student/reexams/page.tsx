import Link from "next/link";
import { getStudentFailedCourses } from "@/lib/student-data";
import { REEXAM_FEE_PER_COURSE_CENTS } from "@/lib/reexam-payment";
import { canRetryReexamPayment, planReexamRegistration, reexamRegistrationLabel, type ReexamRegistrationState } from "@/lib/reexam-registration";
import { RetryReexamPaymentButton } from "@/components/retry-reexam-payment-button";
import { PendingReexamActions } from "@/components/pending-reexam-actions";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export default async function StudentReexamPage() {
  const failedCourses = await getStudentFailedCourses();
  const availableCourses = failedCourses.filter((result) =>
    planReexamRegistration(result.reexamRegistrations[0]?.status as ReexamRegistrationState | undefined) !== "BLOCK",
  );

  return (
    <main className="mx-auto max-w-5xl px-5 py-9 sm:px-8 sm:py-12">
      <p className="text-sm font-medium text-indigo-700">Academic services</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Re-examination registration</h1>
      <p className="mt-2 max-w-2xl text-slate-600">Select failed courses for a re-examination. The amount due is calculated securely when your registration is submitted.</p>

      {failedCourses.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <h2 className="text-lg font-semibold">No failed courses available</h2>
          <p className="mt-2 text-sm text-slate-600">There are no failed results eligible for re-examination on your record.</p>
          <Link href="/student/results" className="mt-5 inline-block text-sm font-medium text-indigo-700 hover:text-indigo-900">View your results</Link>
        </div>
      ) : (
        <form action="/api/reexams" method="post" className="mt-8">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="font-semibold">Failed courses</h2>
              <p className="mt-1 text-sm text-slate-600">Choose one or more courses. Each course costs {money.format(REEXAM_FEE_PER_COURSE_CENTS / 100)}.</p>
            </div>
            <ul className="divide-y divide-slate-100">
              {failedCourses.map((result) => {
                const existingRegistration = result.reexamRegistrations[0];
                const registrationStatus = existingRegistration?.status as ReexamRegistrationState | undefined;
                const canSelect = planReexamRegistration(registrationStatus) !== "BLOCK";
                return (
                  <li key={result.id} className="flex items-start gap-4 px-5 py-4">
                    <input
                      aria-label={`Select ${result.course.code} for ${result.term.name}`}
                      type="checkbox"
                      name="resultIds"
                      value={result.id}
                      disabled={!canSelect}
                      required={canSelect && availableCourses.length > 0}
                      className="mt-1 size-4 rounded border-slate-300 accent-indigo-700 disabled:opacity-50"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <h3 className="font-medium">{result.course.title}</h3>
                        <span className="text-sm font-semibold text-red-700">{result.grade} · {result.score.toFixed(2)} marks</span>
                      </div>
                      <p className="mt-1 text-sm text-slate-600">{result.course.code} · {result.term.name}</p>
                      <p className="mt-2 text-xs font-medium text-slate-600">Status: {reexamRegistrationLabel(registrationStatus)}</p>
                      {existingRegistration && registrationStatus && canRetryReexamPayment(registrationStatus) && (
                        <RetryReexamPaymentButton registrationId={existingRegistration.id} />
                      )}
                      {existingRegistration && registrationStatus === "PENDING" && (
                        <PendingReexamActions registrationId={existingRegistration.id} />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <p className="text-sm text-slate-600">Your total will be calculated from the selected courses on the server.</p>
            {availableCourses.length > 0 && (
              <button type="submit" className="rounded-lg bg-indigo-700 px-5 py-3 text-sm font-medium text-white hover:bg-indigo-800">
                Continue to mock payment
              </button>
            )}
          </div>
        </form>
      )}
    </main>
  );
}

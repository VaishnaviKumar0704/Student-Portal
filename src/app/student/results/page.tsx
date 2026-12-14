import { getStudentResults } from "@/lib/student-data";
import Link from "next/link";
import { AcademicApplicationActions } from "@/components/academic-application-actions";
import { Suspense } from "react";

type ResultsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function statusLabel(status: string) {
  switch (status) {
    case "PASS": return "Passed";
    case "FAIL": return "Needs re-examination";
    default: return "Incomplete";
  }
}

async function StudentResultsContent({ searchParams }: ResultsPageProps) {
  const data = await getStudentResults(await searchParams);
  const programmeValue = data.selectedProgramme;

  return (
    <main className="mx-auto max-w-6xl px-5 py-9 sm:px-8 sm:py-12">
      <p className="text-sm font-medium text-indigo-700">Academic record</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Results</h1>
      <p className="mt-2 text-slate-600">Your marks and grade point averages across your programme.</p>

      <form method="get" className="mt-7 grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="term" className="mb-2 block text-sm font-medium">Term</label>
          <select id="term" name="term" defaultValue={data.selectedTermValue}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
            <option value="all">All terms</option>
            {data.terms.map((term) => <option key={term.id} value={term.sequence}>{term.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="programme" className="mb-2 block text-sm font-medium">Programme</label>
          <select id="programme" name="programme" defaultValue={programmeValue}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
            <option value="all">All my programmes</option>
            <option value={data.student.programmeId}>{data.student.programme.name}</option>
          </select>
        </div>
        <button type="submit" className="rounded-lg bg-indigo-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-800">Apply filters</button>
      </form>

      <section aria-label="Grade point averages" className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-5">
          <p className="text-sm font-medium text-indigo-900">SGPA{data.selectedTerm ? ` · ${data.selectedTerm.name}` : " · select one term"}</p>
          <p className="mt-2 text-3xl font-semibold text-indigo-950">{data.sgpa?.toFixed(2) ?? "—"}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-600">CGPA · all terms</p>
          <p className="mt-2 text-3xl font-semibold">{data.cgpa?.toFixed(2) ?? "—"}</p>
        </div>
      </section>
      {data.selectedTerm && <Link href={`/api/student/results/pdf?term=${data.selectedTerm.sequence}`} className="mt-5 inline-flex rounded-lg border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-800 hover:bg-indigo-50">Download result PDF</Link>}

      {!data.hasResults ? (
        <div className="mt-7 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <h2 className="text-lg font-semibold">Results are not available yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">When your programme publishes results, your courses, marks, and grades will appear here.</p>
        </div>
      ) : data.results.length === 0 ? (
        <div className="mt-7 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-600">
          No results match those filters. Try another term or programme selection.
        </div>
      ) : (
        <div className="mt-7 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="font-semibold">{data.selectedTerm ? `${data.selectedTerm.name} results` : "All term results"}</h2>
            <p className="mt-1 text-sm text-slate-600">{data.student.programme.name}</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[42rem] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th scope="col" className="px-5 py-3">Course</th>
                  <th scope="col" className="px-5 py-3">Term</th>
                  <th scope="col" className="px-5 py-3">Marks</th>
                  <th scope="col" className="px-5 py-3">Grade</th>
                  <th scope="col" className="px-5 py-3">Result status</th>
                  <th scope="col" className="px-5 py-3">Answer script services</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.results.map((result) => (
                  <tr key={result.id}>
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900">{result.course.title}</p>
                      <p className="mt-1 text-xs text-slate-600">{result.course.code}</p>
                    </td>
                    <td className="px-5 py-4 text-slate-700">{result.term.name}</td>
                    <td className="px-5 py-4 tabular-nums text-slate-700">{result.score.toFixed(2)}</td>
                    <td className="px-5 py-4 font-semibold text-slate-900">{result.grade}</td>
                    <td className="px-5 py-4 text-slate-700">{statusLabel(result.status)}</td>
                    <td className="px-5 py-4"><AcademicApplicationActions resultId={result.id} applications={result.academicApplications.map((application) => ({ type: application.type, status: application.status, payments: application.payments.map((payment) => ({ id: payment.id, status: payment.status })) }))}/></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <p className="mt-4 text-xs leading-5 text-slate-600">Grade point averages use the university letter grade scale, weighted by course credits.</p>
    </main>
  );
}

export default function StudentResultsPage(props: ResultsPageProps) {
  return <Suspense fallback={<main className="mx-auto max-w-6xl px-5 py-12 text-sm text-slate-600 sm:px-8">Loading your results…</main>}><StudentResultsContent {...props}/></Suspense>;
}

"use client";

export function SafeError({ reset }: { reset: () => void }) {
  return <main className="mx-auto max-w-3xl px-5 py-16 text-slate-900"><section role="alert" className="rounded-2xl border border-slate-300 bg-white p-8"><h1 className="text-2xl font-semibold">We couldn’t load this page</h1><p className="mt-3 text-slate-700">Please try again. If the problem continues, contact support.</p><button onClick={reset} className="mt-6 rounded-lg bg-indigo-700 px-4 py-2.5 font-semibold text-white">Try again</button></section></main>;
}

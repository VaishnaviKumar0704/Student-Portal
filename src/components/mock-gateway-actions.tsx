"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Outcome = "PAID" | "FAILED";

export function MockGatewayActions({ paymentId }: { paymentId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState<Outcome | null>(null);
  const [error, setError] = useState("");

  async function submit(outcome: Outcome) {
    setPending(outcome);
    setError("");
    try {
      const response = await fetch("/api/mock-gateway", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId, outcome }),
      });
      const result = await response.json() as { error?: string; redirectTo?: string };
      if (!response.ok) {
        setError(result.error ?? "The mock payment could not be processed.");
        return;
      }
      router.replace(result.redirectTo ?? "/student/reexams");
      router.refresh();
    } catch {
      setError("The mock payment could not be processed. Please try again.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="mt-6">
      <p className="text-sm text-slate-600">This is a mock gateway. No real payment will be taken.</p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <button type="button" disabled={pending !== null} onClick={() => submit("PAID")}
          className="rounded-lg bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60">
          {pending === "PAID" ? "Sending signed callback…" : "Pay successfully"}
        </button>
        <button type="button" disabled={pending !== null} onClick={() => submit("FAILED")}
          className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
          {pending === "FAILED" ? "Sending signed callback…" : "Fail payment"}
        </button>
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
    </div>
  );
}

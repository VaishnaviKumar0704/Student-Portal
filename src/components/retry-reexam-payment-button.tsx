"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RetryReexamPaymentButton({ registrationId }: { registrationId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function retryPayment() {
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/reexams/${encodeURIComponent(registrationId)}/retry`, { method: "POST" });
      const result = await response.json() as { error?: string; redirectTo?: string };
      if (!response.ok) {
        setError(result.error ?? "Unable to retry this payment.");
        return;
      }
      router.push(result.redirectTo ?? "/student/reexams");
      router.refresh();
    } catch {
      setError("Unable to retry this payment right now. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-2">
      <button type="button" onClick={retryPayment} disabled={pending}
        className="rounded-md border border-indigo-300 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-50 disabled:opacity-60">
        {pending ? "Preparing payment…" : "Retry payment"}
      </button>
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}

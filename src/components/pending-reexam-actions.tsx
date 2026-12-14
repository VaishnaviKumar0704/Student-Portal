"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function PendingReexamActions({ registrationId }: { registrationId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"continue" | "cancel" | null>(null);
  const [error, setError] = useState("");

  async function continuePayment() {
    setBusy("continue");
    setError("");
    try {
      const response = await fetch(`/api/reexams/${encodeURIComponent(registrationId)}/continue`, { method: "POST" });
      const result = await response.json() as { error?: string; redirectTo?: string };
      if (!response.ok) {
        setError(result.error ?? "No pending payment is available.");
        return;
      }
      router.push(result.redirectTo ?? "/student/reexams");
    } catch {
      setError("Unable to open the payment right now. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  async function cancelRegistration() {
    setBusy("cancel");
    setError("");
    try {
      const response = await fetch(`/api/reexams/${encodeURIComponent(registrationId)}/cancel`, { method: "POST" });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "This registration cannot be cancelled.");
        return;
      }
      router.refresh();
    } catch {
      setError("Unable to cancel the registration right now. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={continuePayment} disabled={busy !== null}
          className="rounded-md bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60">
          {busy === "continue" ? "Opening payment…" : "Continue payment"}
        </button>
        <button type="button" onClick={cancelRegistration} disabled={busy !== null}
          className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
          {busy === "cancel" ? "Cancelling…" : "Cancel registration"}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function TicketReplyForm({ ticketId, endpoint }: { ticketId: string; endpoint?: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setError("");
    setPending(true);
    const form = new FormData(formElement);
    const action = endpoint ?? `/api/student/tickets/${encodeURIComponent(ticketId)}/replies`;
    try {
      const response = await fetch(action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: form.get("message") }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "Unable to add this reply.");
        return;
      }
      formElement.reset();
      router.refresh();
    } catch {
      setError("Unable to add this reply right now. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
      <label htmlFor="message" className="mb-2 block text-sm font-medium">Add a follow-up</label>
      <textarea id="message" name="message" minLength={2} maxLength={5000} rows={4} required className="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={pending} className="mt-4 rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60">
        {pending ? "Sending…" : "Send reply"}
      </button>
    </form>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

const categories = [
  ["ACADEMIC", "Academic"],
  ["REGISTRATION", "Registration"],
  ["FINANCIAL", "Financial"],
  ["TECHNICAL", "Technical support"],
  ["OTHER", "Other"],
] as const;

export function NewTicketForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const data = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/student/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: data.get("subject"), category: data.get("category"), message: data.get("message") }),
      });
      const result = await response.json() as { id?: string; error?: string };
      if (!response.ok || !result.id) {
        setError(result.error ?? "Unable to create your ticket.");
        return;
      }
      router.push(`/student/tickets/${encodeURIComponent(result.id)}`);
      router.refresh();
    } catch {
      setError("Unable to create your ticket right now. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-7 space-y-5 rounded-xl border border-slate-200 bg-white p-6">
      <div>
        <label htmlFor="subject" className="mb-2 block text-sm font-medium">Subject</label>
        <input id="subject" name="subject" minLength={3} maxLength={120} required className="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
      </div>
      <div>
        <label htmlFor="category" className="mb-2 block text-sm font-medium">Category</label>
        <select id="category" name="category" required className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
          {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="message" className="mb-2 block text-sm font-medium">Message</label>
        <textarea id="message" name="message" minLength={10} maxLength={5000} rows={7} required className="w-full rounded-lg border border-slate-300 px-3 py-2.5" />
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" disabled={pending} className="rounded-lg bg-indigo-700 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60">
        {pending ? "Submitting…" : "Submit ticket"}
      </button>
    </form>
  );
}

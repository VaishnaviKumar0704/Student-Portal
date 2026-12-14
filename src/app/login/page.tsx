import { redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

async function LoginContent() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "ADMIN" ? "/admin" : "/student");

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-12 text-slate-900">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-indigo-700">Northfield University</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Student portal</h1>
        <p className="mt-2 text-sm text-slate-600">Sign in with your student ID or administrator email.</p>
        <div className="mt-8"><LoginForm /></div>
        <Link href="/forgot-password" className="mt-5 inline-block text-sm font-medium text-indigo-700 hover:text-indigo-900">Forgot password?</Link>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">Loading sign-in…</main>}>
      <LoginContent />
    </Suspense>
  );
}

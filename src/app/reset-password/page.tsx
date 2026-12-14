import { Suspense } from "react";
import { ResetPasswordForm } from "./reset-password-form";

export default function ResetPasswordPage(){return <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-12"><section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"><p className="text-sm font-semibold uppercase tracking-widest text-indigo-700">Northfield University</p><h1 className="mt-3 text-3xl font-semibold">Choose a new password</h1><Suspense fallback={<p className="mt-7 text-sm text-slate-500">Loading reset form…</p>}><ResetPasswordForm/></Suspense></section></main>;}

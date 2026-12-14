import Link from "next/link";
import { ForgotPasswordForm } from "./forgot-password-form";

export default function ForgotPasswordPage(){return <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-12"><section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"><p className="text-sm font-semibold uppercase tracking-widest text-indigo-700">Northfield University</p><h1 className="mt-3 text-3xl font-semibold">Reset your password</h1><p className="mt-2 text-sm text-slate-600">Enter your student ID or administrator email. If it matches an account, you’ll receive instructions.</p><ForgotPasswordForm/><Link href="/login" className="mt-5 inline-block text-sm text-indigo-700">Back to sign in</Link></section></main>;}

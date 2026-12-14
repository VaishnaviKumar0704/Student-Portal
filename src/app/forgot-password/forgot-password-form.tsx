"use client";

import { useState, type FormEvent } from "react";

export function ForgotPasswordForm() {
  const [message,setMessage]=useState(""); const [error,setError]=useState(""); const [pending,setPending]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();const form=event.currentTarget;setPending(true);setError("");setMessage("");try{const response=await fetch("/api/auth/password-reset",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({identifier:new FormData(form).get("identifier")})});const data=await response.json() as {message?:string};setMessage(data.message??"If an account matches those details, a password reset link will be available shortly.");}catch{setMessage("If an account matches those details, a password reset link will be available shortly.");}finally{setPending(false);}}
  return <form onSubmit={submit} className="mt-7"><label htmlFor="identifier" className="mb-2 block text-sm font-medium">Student ID or admin email</label><input id="identifier" name="identifier" required maxLength={254} autoComplete="username" className="w-full rounded-lg border border-slate-300 px-3 py-2.5"/>{error&&<p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}{message&&<p role="status" className="mt-3 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-900">{message}</p>}<button disabled={pending} className="mt-4 w-full rounded-lg bg-indigo-700 px-4 py-3 font-semibold text-white disabled:opacity-60">{pending?"Submitting…":"Send reset link"}</button></form>;
}

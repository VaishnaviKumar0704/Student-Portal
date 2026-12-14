"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

async function send(url: string, method: string, body: unknown) {
  const response = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const payload = await response.json().catch(() => ({})) as { error?: string };
  if (!response.ok) throw new Error(payload.error ?? "Unable to save changes.");
}

export function ResultEntryForm() {
  const router = useRouter(); const [error, setError] = useState(""); const [done, setDone] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const formElement=event.currentTarget; setError(""); setDone(false); const form = new FormData(formElement); try { await send("/api/admin/results", "POST", { studentId: form.get("studentId"), courseCode: form.get("courseCode"), term: form.get("term"), marks: form.get("marks") }); setDone(true); formElement.reset(); router.refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Unable to publish result."); } }
  return <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2"><h2 className="text-lg font-semibold sm:col-span-2">Publish one result</h2>{[["studentId","Student ID"],["courseCode","Course code"],["term","Term number"],["marks","Marks (0–100)"]].map(([name,label])=><label key={name} className="text-sm font-medium">{label}<input name={name} required className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" /></label>)}{error&&<p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}{done&&<p className="text-sm text-emerald-700 sm:col-span-2">Result published.</p>}<button className="rounded-lg bg-indigo-700 px-4 py-2.5 font-semibold text-white sm:col-span-2">Publish result</button></form>;
}

export function CsvResultsImporter() {
  const [file, setFile] = useState<File>(); const [preview, setPreview] = useState<{ rows: Array<Record<string, unknown>>; errors: Array<{ rowNumber: number; errors: string[] }> }>(); const [error, setError] = useState(""); const router = useRouter();
  async function upload(url: string) { if (!file) return; const form = new FormData(); form.set("file", file); const response = await fetch(url, { method: "POST", body: form }); const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "Unable to process CSV."); return data; }
  async function doPreview() { setError(""); try { setPreview(await upload("/api/admin/results/preview")); } catch (e) { setError(e instanceof Error ? e.message : "Unable to preview."); } }
  async function doImport() { setError(""); try { await upload("/api/admin/results/import"); setPreview(undefined); setFile(undefined); router.refresh(); } catch (e) { setError(e instanceof Error ? e.message : "Unable to import."); } }
  return <section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-semibold">Import results from CSV</h2><p className="mt-1 text-sm text-slate-600">Columns: studentId, courseCode, term, marks. Up to 1 MB and 500 rows.</p><input type="file" accept=".csv,text/csv" onChange={e=>{setFile(e.target.files?.[0]);setPreview(undefined);}} className="mt-4 block text-sm"/><button type="button" disabled={!file} onClick={doPreview} className="mt-3 rounded-lg border border-indigo-300 px-4 py-2 font-medium text-indigo-800 disabled:opacity-50">Preview CSV</button>{error&&<p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}{preview&&<div className="mt-5"><p className="font-medium">{preview.rows.length} valid rows · {preview.errors.length} row errors</p>{preview.errors.length>0&&<ul className="mt-2 list-inside list-disc text-sm text-red-700">{preview.errors.map((x,i)=><li key={i}>Row {x.rowNumber}: {x.errors.join(" ")}</li>)}</ul>}{preview.rows.length>0&&<div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{["Student ID","Course","Term","Marks","Grade","Status"].map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead><tbody>{preview.rows.map((row,i)=><tr key={i} className="border-t">{["studentId","courseCode","term","marks","grade","status"].map(k=><td key={k} className="p-2">{String(row[k] ?? "")}</td>)}</tr>)}</tbody></table></div>}{preview.rows.length>0&&<button type="button" disabled={preview.errors.length>0} onClick={doImport} className="mt-3 rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white disabled:opacity-50">Import valid CSV</button>}</div>}</section>;
}

export function NoticeForm({ notice }: { notice?: { id: string; title: string; body: string; publishedAt: string } }) {
  const router=useRouter(); const [error,setError]=useState("");
  async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const formElement=e.currentTarget;setError("");const form=new FormData(formElement);const localDate=String(form.get("publishedAt")??"");try{await send(notice?`/api/admin/notices/${notice.id}`:"/api/admin/notices",notice?"PATCH":"POST",{title:form.get("title"),body:form.get("body"),publishedAt:new Date(localDate).toISOString()});router.refresh();}catch(err){setError(err instanceof Error?err.message:"Unable to save notice.");}}
  return <form onSubmit={submit} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4"><input name="title" placeholder="Notice title" required defaultValue={notice?.title} className="rounded-lg border px-3 py-2"/><textarea name="body" placeholder="Notice body" required rows={4} defaultValue={notice?.body} className="rounded-lg border px-3 py-2"/><label className="text-sm">Publish date<input type="datetime-local" name="publishedAt" required defaultValue={notice?.publishedAt} className="mt-1 block rounded-lg border px-3 py-2"/></label>{error&&<p role="alert" className="text-sm text-red-700">{error}</p>}<button className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white">{notice?"Save notice":"Create notice"}</button></form>;
}

export function NoticeDeleteButton({id}:{id:string}){const router=useRouter();return <button onClick={async()=>{await send(`/api/admin/notices/${id}`,"DELETE",{});router.refresh();}} className="text-sm font-medium text-red-700">Delete</button>;}

export function AdminTicketStatus({id,status}:{id:string;status:string}){const router=useRouter();return <select aria-label="Ticket status" value={status} onChange={async e=>{await send(`/api/admin/tickets/${id}/status`,"PATCH",{status:e.target.value});router.refresh();}} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">{["OPEN","IN_PROGRESS","RESOLVED","CLOSED"].map(s=><option key={s}>{s}</option>)}</select>;}

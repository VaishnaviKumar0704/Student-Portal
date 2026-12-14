"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type RequestType="PHOTOCOPY"|"REVALUATION";
type ExistingApplication={type:RequestType;status:"PENDING_PAYMENT"|"SUBMITTED"|"UNDER_REVIEW"|"COMPLETED";payments:Array<{id:string;status:string}>};
const fees:Record<RequestType,string>={PHOTOCOPY:"$10.00",REVALUATION:"$35.00"};
const labels:Record<ExistingApplication["status"],string>={PENDING_PAYMENT:"Pending payment",SUBMITTED:"Submitted",UNDER_REVIEW:"Under review",COMPLETED:"Completed"};

export function AcademicApplicationActions({resultId,applications}:{resultId:string;applications:ExistingApplication[]}){
  const router=useRouter();const [busy,setBusy]=useState<RequestType|null>(null);const [error,setError]=useState("");
  async function apply(type:RequestType){setBusy(type);setError("");try{const response=await fetch("/api/student/academic-applications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({resultId,type})});const payload=await response.json() as {error?:string;redirectTo?:string};if(!response.ok){setError(payload.error??"Unable to open this application.");return;}if(payload.redirectTo)router.push(payload.redirectTo);router.refresh();}catch{setError("Unable to open this application. Please try again.");}finally{setBusy(null);}}
  return <div className="mt-3 flex flex-wrap items-center gap-2">{(["PHOTOCOPY","REVALUATION"] as const).map(type=>{const app=applications.find(item=>item.type===type);const payment=app?.payments[0];const label=app?labels[app.status]:"Apply";const actionLabel=app?.status==="PENDING_PAYMENT"?(payment?.status==="PENDING"?"Continue payment":"Retry payment"):app?undefined:`Apply · ${fees[type]}`;return <div key={type} className="flex flex-wrap items-center gap-2"><span className="text-xs text-slate-500">{type==="PHOTOCOPY"?"Photocopy":"Revaluation"}:</span>{app&&<span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{label}</span>}{actionLabel&&<button type="button" disabled={busy!==null} onClick={()=>apply(type)} className="rounded-lg border border-indigo-200 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 disabled:opacity-60">{busy===type?"Opening…":actionLabel}</button>}</div>;})}{error&&<p role="alert" className="basis-full text-xs text-red-700">{error}</p>}</div>;
}

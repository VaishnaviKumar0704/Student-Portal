"use client";

import { SafeError } from "@/components/safe-error";
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) { return <html lang="en"><body className="bg-slate-50"><SafeError reset={reset}/></body></html>; }

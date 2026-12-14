"use client";

import { SafeError } from "@/components/safe-error";
export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) { return <SafeError reset={reset}/>; }

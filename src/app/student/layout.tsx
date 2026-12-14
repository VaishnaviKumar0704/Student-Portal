import type { ReactNode } from "react";
import { requireRole } from "@/lib/rbac";

export default async function StudentLayout({ children }: { children: ReactNode }) {
  await requireRole("STUDENT");
  return <>{children}</>;
}

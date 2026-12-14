import { forbidden, redirect } from "next/navigation";
import { assertRole, type AuthRole } from "@/lib/authorization";
import { getCurrentUser } from "@/lib/auth";

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireRole(role: AuthRole) {
  const user = await requireUser();
  try {
    assertRole(user, role);
  } catch {
    forbidden();
  }
  return user;
}

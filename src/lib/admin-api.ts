import { createRoleHandler } from "@/lib/authorization";
import type { AuthPrincipal } from "@/lib/authorization";
import { getCurrentUser } from "@/lib/auth";

export function withAdminRoute<Args extends unknown[], Result>(
  handler: (user: { id: string; role: "ADMIN" }, ...args: Args) => Promise<Result> | Result,
) {
  const checkedHandler = (user: AuthPrincipal, ...args: Args) => handler({ id: user.id, role: "ADMIN" }, ...args);
  return createRoleHandler("ADMIN", getCurrentUser, checkedHandler);
}

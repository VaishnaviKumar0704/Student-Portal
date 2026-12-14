import { NextResponse } from "next/server";
import { createRoleHandler, type AuthPrincipal } from "@/lib/authorization";
import { getCurrentUser } from "@/lib/auth";

export function createAdminOverviewHandler(getUser: () => Promise<AuthPrincipal | null> = getCurrentUser) {
  return createRoleHandler("ADMIN", getUser, async (user, request: Request) => {
    void request;
    return NextResponse.json({ email: "email" in user ? user.email : "", role: user.role });
  });
}

export const GET = createAdminOverviewHandler();

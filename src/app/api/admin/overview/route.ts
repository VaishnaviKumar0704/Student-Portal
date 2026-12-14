import { NextResponse } from "next/server";
import { withAdminRoute } from "@/lib/admin-api";

export const GET = withAdminRoute(async (user) => NextResponse.json({ role: user.role }));

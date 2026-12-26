import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { loadOwnedAnalytics } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET() {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await loadOwnedAnalytics(session.user.id, 200);
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Failed to compute analytics" }, { status: 500 });
  }
}

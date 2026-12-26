import { NextResponse } from "next/server";
import { loadAnalytics } from "@/lib/vrtrace";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await loadAnalytics(200);
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Failed to compute analytics" }, { status: 500 });
  }
}

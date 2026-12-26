import { NextResponse } from "next/server";
import { getStorage } from "@/lib/vrtrace";

export const dynamic = "force-dynamic";

export async function GET() {
  const runs = await getStorage().listRuns({ limit: 100 });
  return NextResponse.json({ runs });
}

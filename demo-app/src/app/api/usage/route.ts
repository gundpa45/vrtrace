import { NextRequest, NextResponse } from "next/server";
import { getUserUsageToday, isValidUserId } from "@/lib/vrtrace";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId")?.trim() ?? "";
  if (!isValidUserId(userId)) {
    return NextResponse.json(
      { error: "userId must be 1-64 chars (letters, digits, '.', '_', '-')" },
      { status: 400 },
    );
  }

  try {
    const usage = await getUserUsageToday(userId);
    return NextResponse.json({ userId, ...usage });
  } catch {
    return NextResponse.json({ error: "Failed to load user usage" }, { status: 500 });
  }
}

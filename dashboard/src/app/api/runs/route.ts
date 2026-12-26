import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { listOwnedRuns } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const rawLimit = req.nextUrl.searchParams.get("limit");
    let limit = 100;
    if (rawLimit !== null) {
      const parsed = Number(rawLimit);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 500) {
        return NextResponse.json(
          { error: "limit must be an integer between 1 and 500" },
          { status: 400 },
        );
      }
      limit = parsed;
    }

    const rawProject = req.nextUrl.searchParams.get("project");
    let project: string | undefined;
    if (rawProject !== null && rawProject.trim() !== "") {
      if (rawProject.length > 100) {
        return NextResponse.json(
          { error: "project must be at most 100 characters" },
          { status: 400 },
        );
      }
      project = rawProject.trim();
    }

    const rawUserId = req.nextUrl.searchParams.get("userId");
    let userId: string | undefined;
    if (rawUserId !== null && rawUserId.trim() !== "") {
      if (rawUserId.length > 100) {
        return NextResponse.json(
          { error: "userId must be at most 100 characters" },
          { status: 400 },
        );
      }
      userId = rawUserId.trim();
    }

    const runs = await listOwnedRuns(session.user.id, {
      limit,
      ...(project ? { project } : {}),
      ...(userId ? { userId } : {}),
    });
    return NextResponse.json({ runs });
  } catch {
    return NextResponse.json({ error: "Failed to load runs" }, { status: 500 });
  }
}

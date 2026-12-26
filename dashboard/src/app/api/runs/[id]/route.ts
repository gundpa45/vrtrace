import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { getOwnedRun, getOwnedSpans } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id || id.length > 128 || /[\u0000-\u001f\u007f]/.test(id)) {
    return NextResponse.json({ error: "Invalid run id" }, { status: 400 });
  }

  try {
    const run = await getOwnedRun(session.user.id, id);
    if (!run) {
      // Return 404 for both missing and cross-tenant IDs to prevent enumeration.
      return NextResponse.json({ error: "Run not found" }, { status: 404 });
    }

    const spans = await getOwnedSpans(session.user.id, id);
    return NextResponse.json({ run, spans });
  } catch {
    return NextResponse.json({ error: "Failed to load run" }, { status: 500 });
  }
}

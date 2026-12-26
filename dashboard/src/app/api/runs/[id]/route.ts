import { NextResponse } from "next/server";
import { getStorage } from "@/lib/vrtrace";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!id || id.length > 128 || /[\u0000-\u001f\u007f]/.test(id)) {
    return NextResponse.json({ error: "Invalid run id" }, { status: 400 });
  }

  try {
    const storage = getStorage();
    const run = await storage.getRun(id);

    if (!run) {
      return NextResponse.json({ error: "Run not found" }, { status: 404 });
    }

    const spans = await storage.getSpans(id);
    return NextResponse.json({ run, spans });
  } catch {
    return NextResponse.json({ error: "Failed to load run" }, { status: 500 });
  }
}

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { listApiKeys } from "@/lib/api-keys";
import { ApiKeysManager } from "@/components/ApiKeysManager";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    redirect("/auth/sign-in");
  }

  const keys = await listApiKeys(session.user.id);
  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host") ?? "localhost:3001";
  const proto = hdrs.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const ingestUrl = `${proto}://${host}/api/v1/ingest`;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.025em] text-[#0b0b0f]">
          Settings &amp; API Keys
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Manage your isolated workspace and ingest keys for external apps.
        </p>
      </div>

      <section className="rounded-2xl border border-zinc-200/90 bg-white p-6">
        <h2 className="text-sm font-semibold text-[#0b0b0f]">Workspace account</h2>
        <dl className="mt-4 grid gap-4 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-zinc-500">Name</dt>
            <dd className="mt-1 font-medium text-[#0b0b0f]">
              {session.user.name || "—"}
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500">Email</dt>
            <dd className="mt-1 font-medium text-[#0b0b0f]">{session.user.email}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Workspace owner ID</dt>
            <dd className="mt-1 truncate font-mono text-zinc-700">{session.user.id}</dd>
          </div>
        </dl>
      </section>

      <ApiKeysManager initialKeys={keys} ingestUrl={ingestUrl} />
    </div>
  );
}

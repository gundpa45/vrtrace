"use client";

import { useState } from "react";
import { Check, Copy, KeyRound, Loader2, Trash2 } from "lucide-react";

export interface ApiKeyRow {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: number;
  lastUsedAt: number | null;
  revokedAt: number | null;
}

function formatDate(ts: number | null): string {
  if (ts === null) return "Never";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(ts));
}

export function ApiKeysManager({
  initialKeys,
  ingestUrl,
}: {
  initialKeys: ApiKeyRow[];
  ingestUrl: string;
}) {
  const [keys, setKeys] = useState<ApiKeyRow[]>(initialKeys);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newRawKey, setNewRawKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setNewRawKey(null);
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to create API key");
        return;
      }
      setKeys((prev) => [data.key as ApiKeyRow, ...prev]);
      setNewRawKey(data.apiKey as string);
      setName("");
    } catch {
      setError("Network error creating API key");
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(id: string) {
    setRevokingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/keys/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to revoke API key");
        return;
      }
      setKeys((prev) =>
        prev.map((k) => (k.id === id ? { ...k, revokedAt: Date.now() } : k)),
      );
    } catch {
      setError("Network error revoking API key");
    } finally {
      setRevokingId(null);
    }
  }

  async function copyText(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const curlSnippet = `curl -X POST ${ingestUrl} \\
  -H "Authorization: Bearer vrt_your_api_key" \\
  -H "Content-Type: application/json" \\
  -d '{"run":{"id":"run_1","project":"my-app","userId":"usr_1","startAt":${Date.now()},"endAt":${Date.now() + 250},"status":"success","totalCostUSD":0.0001},"spans":[]}'`;

  return (
    <div className="space-y-6">
      {/* Create key */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-zinc-200/90 bg-white p-6"
      >
        <h2 className="text-sm font-semibold text-[#0b0b0f]">Create ingest API key</h2>
        <p className="mt-1 text-xs text-zinc-500">
          Each key is scoped to your account only and stored as a SHA-256 hash.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            required
            maxLength={64}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. clipforge-prod"
            className="flex-1 rounded-full border border-zinc-200 bg-[#fafafa] px-4 py-2 text-xs text-[#0b0b0f] placeholder-zinc-400 outline-none focus:border-zinc-400 focus:bg-white"
          />
          <button
            type="submit"
            disabled={creating || !name.trim()}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#0b0b0f] px-5 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {creating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <KeyRound className="h-3.5 w-3.5" />
            )}
            <span>{creating ? "Creating..." : "Create key"}</span>
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        {newRawKey && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-xs font-semibold text-emerald-900">
              Copy this key now — you won&apos;t see it again
            </p>
            <div className="mt-2 flex items-center gap-2">
              <code className="min-w-0 flex-1 overflow-x-auto rounded-lg border border-emerald-200 bg-white px-3 py-2 font-mono text-xs text-[#0b0b0f]">
                {newRawKey}
              </code>
              <button
                type="button"
                onClick={() => copyText(newRawKey)}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Existing keys */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white">
        <div className="border-b border-zinc-200/80 bg-[#fafafa] px-5 py-3 text-xs font-semibold text-zinc-900">
          Your API keys
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-100 text-[11px] font-medium tracking-[0.03em] text-zinc-500 uppercase">
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Prefix</th>
                <th className="px-5 py-3">Created</th>
                <th className="px-5 py-3">Last used</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {keys.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-zinc-500">
                    No API keys yet. Create one above to send traces from any app.
                  </td>
                </tr>
              ) : (
                keys.map((k) => (
                  <tr key={k.id} className="hover:bg-[#fafafa]">
                    <td className="px-5 py-3 font-medium text-[#0b0b0f]">{k.name}</td>
                    <td className="px-5 py-3 font-mono text-zinc-600">{k.keyPrefix}…</td>
                    <td className="px-5 py-3 text-zinc-500 tabular-nums">
                      {formatDate(k.createdAt)}
                    </td>
                    <td className="px-5 py-3 text-zinc-500 tabular-nums">
                      {formatDate(k.lastUsedAt)}
                    </td>
                    <td className="px-5 py-3">
                      {k.revokedAt ? (
                        <span className="inline-flex rounded-full border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-500">
                          Revoked
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {!k.revokedAt && (
                        <button
                          type="button"
                          onClick={() => handleRevoke(k.id)}
                          disabled={revokingId === k.id}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Revoke</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ingest snippet */}
      <div className="rounded-2xl border border-zinc-200/90 bg-white p-6">
        <h2 className="text-sm font-semibold text-[#0b0b0f]">Send traces via API</h2>
        <p className="mt-1 text-xs text-zinc-500">
          Any app can post VRTrace runs &amp; spans directly into your isolated workspace:
        </p>
        <pre className="mt-3 overflow-x-auto rounded-xl border border-zinc-200/80 bg-[#fafafa] p-4 font-mono text-xs leading-relaxed text-zinc-800">
          {curlSnippet}
        </pre>
      </div>
    </div>
  );
}

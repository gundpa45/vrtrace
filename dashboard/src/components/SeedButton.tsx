"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";

export function SeedButton({ label = "Seed demo runs" }: { label?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSeed() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/seed", { method: "POST" });
      if (!res.ok) {
        throw new Error(`Seed failed (${res.status})`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to seed runs");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center gap-2.5">
      {error && <span className="text-xs font-medium text-rose-600">{error}</span>}
      <button
        type="button"
        onClick={handleSeed}
        disabled={loading}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#0b0b0f] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Plus className="h-3.5 w-3.5" />
        )}
        <span>{loading ? "Seeding..." : label}</span>
      </button>
    </div>
  );
}

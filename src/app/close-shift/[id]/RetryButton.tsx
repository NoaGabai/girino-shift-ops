"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RetryButton({ shiftId, label = "לנסות שוב" }: { shiftId: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch(`/api/shifts/${shiftId}/process`, { method: "POST" });
        setBusy(false);
        router.refresh();
      }}
      className="rounded-xl bg-stone-900 px-4 py-2 text-white disabled:opacity-60"
    >
      {busy ? "מעבד… (עד דקה)" : label}
    </button>
  );
}

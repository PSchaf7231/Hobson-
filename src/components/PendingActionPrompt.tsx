"use client";

import { useCallback, useEffect, useState } from "react";
import { clearPending, getPending, type PendingAction } from "@/lib/pending";

// When the agent returns from the Phone or Messages app, ask whether it happened.
// "Yes" logs it (and writes the note back to GoHighLevel); "No" discards it.
export default function PendingActionPrompt() {
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [busy, setBusy] = useState(false);

  const check = useCallback(() => setPending(getPending()), []);

  useEffect(() => {
    check();
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
    };
  }, [check]);

  if (!pending) return null;
  const first = pending.leadName.split(" ")[0];

  async function yes() {
    if (!pending) return;
    setBusy(true);
    try {
      await fetch(`/api/leads/${pending.leadId}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: pending.type, detail: pending.detail }),
      });
    } finally {
      clearPending();
      setPending(null);
      setBusy(false);
      window.dispatchEvent(new Event("hobson:refresh"));
    }
  }

  function no() {
    clearPending();
    setPending(null);
  }

  return (
    <div className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center animate-fadeIn">
      <div className="absolute inset-0 bg-black/75" />
      <div className="relative w-full sm:max-w-sm bg-navy-mid border border-gold/40 rounded-t-2xl sm:rounded-2xl p-5 shadow-card">
        <div className="text-gold text-[10px] font-bold uppercase tracking-wider mb-2">Quick check</div>
        <div className="text-white text-lg font-semibold mb-1">
          {pending.type === "call" ? `Did you call ${first}?` : `Did you send the text to ${first}?`}
        </div>
        <p className="text-slate-400 text-xs mb-4">Yes saves it as a note in GoHighLevel and clears {first} from your list until there&apos;s new activity.</p>
        <div className="flex gap-2">
          <button onClick={no} className="flex-1 rounded-lg border border-white/10 text-slate-300 font-semibold py-3">
            No
          </button>
          <button
            onClick={yes}
            disabled={busy}
            className="flex-[2] rounded-lg bg-gradient-to-b from-[#f0da8a] to-gold text-navy font-bold py-3 disabled:opacity-60"
          >
            {busy ? "Saving…" : "Yes, log it"}
          </button>
        </div>
      </div>
    </div>
  );
}

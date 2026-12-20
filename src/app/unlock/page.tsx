"use client";

import { useState } from "react";
import Nameplate from "@/components/Nameplate";

export default function UnlockPage() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/unlock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode: code }),
    });
    if (res.ok) {
      window.location.href = "/";
      return;
    }
    const data = await res.json().catch(() => ({}));
    setError(data.error || "Something went wrong");
    setBusy(false);
  }

  return (
    <div
      className="min-h-dvh w-full flex flex-col items-center justify-center px-6 gap-10"
      style={{ background: "radial-gradient(120% 90% at 50% 0%, #1a3050 0%, #0B1D33 55%)" }}
    >
      <div style={{ width: "min(94%, 400px)" }}>
        <Nameplate />
      </div>
      <form onSubmit={submit} className="w-full max-w-[320px] flex flex-col gap-3">
        <input
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          autoFocus
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Passcode"
          className="w-full rounded-xl bg-navy-mid border border-gold/40 text-white text-center text-xl tracking-widest py-3 outline-none focus:border-gold"
        />
        {error && <div className="text-red-400 text-sm text-center">{error}</div>}
        <button
          disabled={busy || !code}
          className="rounded-xl bg-gradient-to-b from-[#f0da8a] to-gold text-navy font-bold py-3 disabled:opacity-50"
        >
          Unlock
        </button>
      </form>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { Lead } from "@/lib/types";
import { briefLineFor } from "@/lib/brief";
import { setPending } from "@/lib/pending";
import { speak, stopSpeaking } from "@/lib/voice";
import { MessageIcon } from "./Icons";
import PhoneIcon from "./PhoneIcon";
import ActionSheet from "./ActionSheet";
import Nameplate from "./Nameplate";

const POLL_MS = 8000;

// The home screen: one hot lead, why they're hot, a big Call button, a Text button
// with three ready-to-send messages, and "More info" for the full list.
export default function SimpleBrief() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [demo, setDemo] = useState(false);
  const [index, setIndex] = useState(0);
  const [chooserOpen, setChooserOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [speaking, setSpeaking] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/brief", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setLeads(data.leads as Lead[]);
      setDemo(Boolean(data.demo));
      setLoaded(true);
    } catch {}
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, POLL_MS);
    window.addEventListener("hobson:refresh", refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener("hobson:refresh", refresh);
    };
  }, [refresh]);

  const lead = leads[Math.min(index, Math.max(leads.length - 1, 0))] ?? null;
  const briefLine = lead
    ? briefLineFor(lead)
    : "All caught up — nothing urgent right now. I'll let you know the moment something changes.";

  function hear() {
    speak(briefLine, () => setSpeaking(false));
    setSpeaking(true);
  }

  function toggleVoice(e: React.MouseEvent) {
    e.stopPropagation();
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    hear();
  }

  function dial() {
    if (!lead) return;
    setPending({ leadId: lead.id, leadName: lead.name, type: "call" });
    window.location.href = `tel:${lead.phone.replace(/[^0-9+]/g, "")}`;
  }

  function sendMessage(message: string, label: string) {
    if (!lead) return;
    setPending({ leadId: lead.id, leadName: lead.name, type: "text", detail: `Text (${label}): "${message.slice(0, 300)}"` });
    window.location.href = `sms:${lead.phone.replace(/[^0-9+]/g, "")}?&body=${encodeURIComponent(message)}`;
    setSelectedOption(null);
    setChooserOpen(false);
  }

  return (
    <div
      className="min-h-dvh w-full flex flex-col items-center relative px-6 pt-[calc(env(safe-area-inset-top)+28px)] pb-10"
      style={{ background: "radial-gradient(120% 90% at 50% 0%, #1a3050 0%, #0B1D33 55%)" }}
    >
      <div style={{ width: "min(94%, 400px)" }}>
        <Nameplate onToggleVoice={toggleVoice} />
      </div>

      <div style={{ width: "min(94%, 460px)" }} className="flex flex-col items-center flex-1 justify-center animate-fadeIn">
        <div className="text-gold text-sm font-bold tracking-[3px] uppercase mt-8 mb-5">Hobson&apos;s Morning Brief</div>

        <div className="w-full border border-gold/50 rounded-2xl px-7 py-9 mb-10 text-center">
          <div className="text-gold/60 text-lg mb-4">✦</div>
          <p className="text-white/90 text-xl leading-relaxed">{loaded ? briefLine : "Checking your leads…"}</p>
          {lead && leads.length > 1 && (
            <button onClick={() => setIndex((i) => (i + 1) % leads.length)} className="mt-5 text-gold-light/80 text-xs uppercase tracking-wider">
              Lead {Math.min(index, leads.length - 1) + 1} of {leads.length} · Next →
            </button>
          )}
        </div>

        {lead && (
          <div className="flex items-center gap-20">
            <div className="flex flex-col items-center gap-3">
              <button
                onClick={dial}
                aria-label={`Call ${lead.name}`}
                className="w-[112px] h-[112px] rounded-full bg-gradient-to-b from-[#f0da8a] to-gold flex items-center justify-center active:scale-95 transition shadow-glow"
              >
                <PhoneIcon className="w-11 h-11 text-navy" />
              </button>
              <span className="text-gold text-sm font-bold tracking-widest uppercase">Call</span>
            </div>
            <div className="flex flex-col items-center gap-3">
              <button
                onClick={() => setChooserOpen(true)}
                aria-label={`Text ${lead.name}`}
                className="w-[112px] h-[112px] rounded-full border-2 border-gold flex items-center justify-center active:scale-95 transition"
              >
                <MessageIcon className="w-11 h-11 text-gold" />
              </button>
              <span className="text-gold text-sm font-bold tracking-widest uppercase">Text</span>
            </div>
          </div>
        )}

        <button onClick={hear} className="mt-10 text-gold-light/70 text-sm uppercase tracking-wide">
          🔊 Hear this brief aloud
        </button>
        <Link href="/dashboard" className="mt-4 text-slate-400 text-sm uppercase tracking-wide">
          More info →
        </Link>
        {demo && <div className="mt-6 text-[10px] text-slate-500 uppercase tracking-wider">Demo mode · sample leads · no database connected</div>}
      </div>

      {chooserOpen && selectedOption === null && lead && (
        <div className="fixed inset-0 z-[105] flex items-end justify-center">
          <div className="absolute inset-0 bg-black/70" onClick={() => setChooserOpen(false)} />
          <div className="relative w-full sm:max-w-sm bg-navy-mid border-t sm:border border-gold/30 rounded-t-2xl sm:rounded-2xl sm:mb-6 p-4">
            <div className="text-gold text-[9.5px] font-bold uppercase tracking-wider mb-3">Choose a message for {lead.name.split(" ")[0]}</div>
            <div className="flex flex-col gap-2">
              {lead.textOptions.map((opt, i) => (
                <button key={opt.label} onClick={() => setSelectedOption(i)} className="text-left rounded-lg border border-gold/25 bg-gold/5 px-3 py-2.5">
                  <div className="text-gold-light text-[12.5px] font-semibold">{opt.label}</div>
                  <div className="text-slate-400 text-[11px] mt-0.5 truncate">{opt.message}</div>
                </button>
              ))}
            </div>
            <button onClick={() => setChooserOpen(false)} className="w-full mt-3 rounded-lg border border-white/10 text-slate-300 text-sm font-semibold py-2.5">
              Cancel
            </button>
          </div>
        </div>
      )}

      {selectedOption !== null && lead && (
        <ActionSheet
          label={lead.textOptions[selectedOption].label}
          initialMessage={lead.textOptions[selectedOption].message}
          onClose={() => setSelectedOption(null)}
          onSend={(m) => sendMessage(m, lead.textOptions[selectedOption].label)}
        />
      )}
    </div>
  );
}

"use client";

import { AGENT_NAME } from "@/lib/config";
import { SpeakerIcon } from "./Icons";

interface NameplateProps {
  compact?: boolean;
  onToggleVoice?: (e: React.MouseEvent) => void;
}

// The brushed-gold "H | Agent Name" plate on deep navy. The name comes from
// NEXT_PUBLIC_AGENT_NAME so the app can be personalised for another agent.
export default function Nameplate({ compact = false, onToggleVoice }: NameplateProps) {
  const h = compact ? 40 : 76;
  return (
    <div
      style={{
        width: "100%",
        padding: compact ? 2.5 : 4,
        borderRadius: 999,
        background: "linear-gradient(180deg,#f3d98a 0%,#a8761c 55%,#e8c554 100%)",
        boxShadow: "0 0 28px rgba(212,175,55,0.28), 0 3px 8px rgba(0,0,0,0.45)",
      }}
    >
      <div
        style={{
          height: h,
          borderRadius: 999,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: compact ? 8 : 14,
          padding: compact ? "0 14px" : "0 20px",
          background:
            "linear-gradient(100deg, #b98a2e 0%, #f5e2a3 22%, #e2bd62 40%, #fbf0c4 55%, #d4a949 75%, #b78a2f 100%)",
          boxShadow: "inset 0 1px 2px rgba(255,255,255,0.7), inset 0 -2px 4px rgba(90,60,5,0.35)",
          color: "#0a1631",
        }}
      >
        <span style={{ position: "relative", fontFamily: "'Playfair Display', Georgia, serif", fontWeight: 700, fontSize: compact ? 22 : 44, lineHeight: 1 }}>
          H
          <span style={{ position: "absolute", left: "50%", top: "58%", transform: "translate(-50%,-50%)", fontSize: compact ? 7 : 13, color: "#f3e3a6", textShadow: "0 0 2px #0a1631" }}>✦</span>
        </span>
        <span
          style={{
            flex: 1,
            textAlign: "center",
            fontFamily: "'Pinyon Script', 'Snell Roundhand', 'Brush Script MT', cursive",
            fontSize: compact ? 22 : "clamp(24px, 7vw, 36px)",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {AGENT_NAME}
        </span>
        {onToggleVoice ? (
          <button onClick={onToggleVoice} aria-label="Hear the brief" style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: "#0a1631" }}>
            <SpeakerIcon className={compact ? "w-4 h-4" : "w-7 h-7"} />
          </button>
        ) : (
          <span style={{ width: compact ? 16 : 28 }} />
        )}
      </div>
    </div>
  );
}

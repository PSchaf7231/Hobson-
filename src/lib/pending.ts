// A call or text is only logged once the agent confirms it happened. Tapping Call/Text
// parks the action here; when the agent comes back to the app, PendingActionPrompt asks.
export interface PendingAction {
  leadId: string;
  leadName: string;
  type: "call" | "text";
  detail?: string;
  startedAt: number;
}

const KEY = "hobson_pending_action";
const MAX_AGE_MS = 6 * 60 * 60 * 1000;

export function setPending(p: Omit<PendingAction, "startedAt">) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...p, startedAt: Date.now() }));
  } catch {}
}

export function getPending(): PendingAction | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as PendingAction;
    if (Date.now() - p.startedAt > MAX_AGE_MS) {
      localStorage.removeItem(KEY);
      return null;
    }
    return p;
  } catch {
    return null;
  }
}

export function clearPending() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

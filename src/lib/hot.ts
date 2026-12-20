import type { EventType, SignalTrigger } from "./types";

const HOUR_MS = 60 * 60 * 1000;

// Hot-lead rules. Change the numbers here and nowhere else.
export const REPEAT_VIEW_COUNT = 3;
export const REPEAT_VIEW_WINDOW_MS = 24 * HOUR_MS;
export const SHARE_WINDOW_MS = 48 * HOUR_MS;
export const PREQUAL_WINDOW_MS = 48 * HOUR_MS;
export const MAX_HOT_LEADS = 3;

export interface RuleEvent {
  type: EventType;
  propertyId: string;
  propertyLabel: string;
  at: number;
}

export interface HotResult {
  hot: boolean;
  trigger: SignalTrigger | null;
  propertyLabel: string | null;
  // When the qualifying activity happened (the moment the lead became hot).
  triggeredAt: number | null;
  // Higher means more urgent: prequal > share > repeat viewing.
  priority: number;
}

const NOT_HOT: HotResult = { hot: false, trigger: null, propertyLabel: null, triggeredAt: null, priority: 0 };

/**
 * Decide whether a lead is hot right now.
 *
 * Only events AFTER the agent last called/texted count, so a contacted lead
 * disappears from the list and comes back only when new qualifying activity
 * happens (3 fresh views, a new share, or a new prequal click).
 */
export function evaluateHot(events: RuleEvent[], lastActionAt: number | null, now: number): HotResult {
  const fresh = events.filter((e) => (lastActionAt === null || e.at > lastActionAt) && e.at <= now);

  let best: HotResult = NOT_HOT;
  const consider = (candidate: HotResult) => {
    if (!best.hot || candidate.priority > best.priority || (candidate.priority === best.priority && (candidate.triggeredAt ?? 0) > (best.triggeredAt ?? 0))) {
      best = candidate;
    }
  };

  // (c) mortgage pre-qualification click within 48 hours
  const prequal = fresh.filter((e) => e.type === "mortgage-prequal" && now - e.at <= PREQUAL_WINDOW_MS);
  if (prequal.length) {
    const latest = prequal.reduce((a, b) => (b.at > a.at ? b : a));
    consider({ hot: true, trigger: "mortgage-prequal", propertyLabel: latest.propertyLabel || null, triggeredAt: latest.at, priority: 3 });
  }

  // (b) shared a listing within 48 hours
  const shares = fresh.filter((e) => e.type === "share" && now - e.at <= SHARE_WINDOW_MS);
  if (shares.length) {
    const latest = shares.reduce((a, b) => (b.at > a.at ? b : a));
    consider({ hot: true, trigger: "shared", propertyLabel: latest.propertyLabel || null, triggeredAt: latest.at, priority: 2 });
  }

  // (a) 3+ views of the same property within 24 hours
  const views = fresh.filter((e) => e.type === "view" && now - e.at <= REPEAT_VIEW_WINDOW_MS);
  const byProperty = new Map<string, RuleEvent[]>();
  for (const v of views) {
    const list = byProperty.get(v.propertyId) ?? [];
    list.push(v);
    byProperty.set(v.propertyId, list);
  }
  for (const list of byProperty.values()) {
    if (list.length >= REPEAT_VIEW_COUNT) {
      list.sort((a, b) => a.at - b.at);
      // The lead became hot when the Nth view landed.
      const triggeredAt = list[REPEAT_VIEW_COUNT - 1].at;
      const latest = list[list.length - 1];
      consider({ hot: true, trigger: "repeat-viewing", propertyLabel: latest.propertyLabel || null, triggeredAt, priority: 1 });
    }
  }

  return best;
}

export function rankHot<T extends { hot: HotResult }>(items: T[], max: number = MAX_HOT_LEADS): T[] {
  return items
    .filter((i) => i.hot.hot)
    .sort((a, b) => b.hot.priority - a.hot.priority || (b.hot.triggeredAt ?? 0) - (a.hot.triggeredAt ?? 0))
    .slice(0, max);
}

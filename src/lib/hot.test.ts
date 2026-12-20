import assert from "node:assert/strict";
import { evaluateHot, rankHot, type RuleEvent } from "./hot";

const H = 60 * 60 * 1000;
const now = 1_800_000_000_000;
const ev = (type: RuleEvent["type"], hoursAgo: number, propertyId = "p1"): RuleEvent => ({
  type,
  propertyId,
  propertyLabel: propertyId.toUpperCase(),
  at: now - hoursAgo * H,
});

// (a) three views of the same property inside 24h
assert.equal(evaluateHot([ev("view", 20), ev("view", 10), ev("view", 2)], null, now).trigger, "repeat-viewing");
// two views is not enough
assert.equal(evaluateHot([ev("view", 10), ev("view", 2)], null, now).hot, false);
// three views of DIFFERENT properties is not enough
assert.equal(evaluateHot([ev("view", 5, "a"), ev("view", 4, "b"), ev("view", 3, "c")], null, now).hot, false);
// views spread beyond 24h do not count
assert.equal(evaluateHot([ev("view", 30), ev("view", 10), ev("view", 2)], null, now).hot, false);
// (b) share inside 48h is hot, older is not
assert.equal(evaluateHot([ev("share", 47)], null, now).trigger, "shared");
assert.equal(evaluateHot([ev("share", 49)], null, now).hot, false);
// (c) prequal inside 48h is hot, older is not
assert.equal(evaluateHot([ev("mortgage-prequal", 1)], null, now).trigger, "mortgage-prequal");
assert.equal(evaluateHot([ev("mortgage-prequal", 50)], null, now).hot, false);
// priority: prequal beats share beats repeat views
assert.equal(evaluateHot([ev("view", 3), ev("view", 2), ev("view", 1), ev("share", 5), ev("mortgage-prequal", 9)], null, now).trigger, "mortgage-prequal");
assert.equal(evaluateHot([ev("view", 3), ev("view", 2), ev("view", 1), ev("share", 5)], null, now).trigger, "shared");
// contacted leads are hidden...
assert.equal(evaluateHot([ev("share", 5)], now - 1 * H, now).hot, false);
// ...unless NEW qualifying activity happens afterwards
assert.equal(evaluateHot([ev("share", 5), ev("share", 0.5)], now - 1 * H, now).hot, true);
// old views before contact do not count toward 3 fresh views
assert.equal(evaluateHot([ev("view", 10), ev("view", 5), ev("view", 0.5)], now - 1 * H, now).hot, false);
assert.equal(evaluateHot([ev("view", 0.9), ev("view", 0.5), ev("view", 0.1)], now - 1 * H, now).hot, true);
// at most 3 leads, most urgent first
const mk = (id: string, t: RuleEvent[]) => ({ id, hot: evaluateHot(t, null, now) });
const ranked = rankHot([
  mk("a", [ev("share", 2)]),
  mk("b", [ev("mortgage-prequal", 20)]),
  mk("c", [ev("share", 1)]),
  mk("d", [ev("view", 3), ev("view", 2), ev("view", 1)]),
  mk("e", []),
]);
assert.deepEqual(ranked.map((r) => r.id), ["b", "c", "a"]);

console.log("hot rules: all tests passed");

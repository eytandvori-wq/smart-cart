// Addition and subtraction (mental, "בעל פה"), from sums within 10 up to large round numbers.

import { randInt } from "./curriculum.js";

const crossesTen = (a, b) => (a % 10) + (b % 10) > 9;
const borrows = (a, b) => a % 10 < b % 10;

// Each stage: gen(rng) → {op, a, b} for "a op b = c", plus an optional share of missing-number questions.
export const ADDSUB_STAGES = {
  young: [
    { name: "חיבור עד 10", gen: (r) => { const a = randInt(r, 1, 9); return { op: "+", a, b: randInt(r, 1, 10 - a) }; } },
    { name: "חיבור וחיסור עד 10", gen: (r) => sumOrDiff(r, () => { const a = randInt(r, 1, 9); return [a, randInt(r, 1, 10 - a)]; }) },
    { name: "עד 20 בלי מעבר עשרת", gen: (r) => sumOrDiff(r, () => { const a = randInt(r, 11, 18); return [a, randInt(r, 1, 19 - a)]; }, true) },
    { name: "מעבר עשרת עד 20", gen: (r) => sumOrDiff(r, () => { let a, b; do { a = randInt(r, 2, 9); b = randInt(r, 2, 9); } while (a + b <= 10); return [a, b]; }) },
    { name: "דו-ספרתי וחד-ספרתי", gen: (r) => sumOrDiff(r, () => [randInt(r, 12, 89), randInt(r, 2, 9)], false, 100) },
    { name: "עשרות שלמות", gen: (r) => sumOrDiff(r, () => { const a = randInt(r, 1, 8) * 10; return [a, r() < 0.5 ? randInt(r, 1, 9 - a / 10) * 10 : randInt(r, 11, 99 - a)]; }, false, 100) },
    { name: "דו-ספרתי ודו-ספרתי עד 100", gen: (r) => sumOrDiff(r, () => { const a = randInt(r, 11, 80); return [a, randInt(r, 11, 99 - a)]; }, false, 100) },
    { name: "מוצאים את המספר החסר", missing: 0.7, gen: (r) => sumOrDiff(r, () => { const a = randInt(r, 5, 70); return [a, randInt(r, 3, 99 - a)]; }, false, 100) },
    { name: "מאות ועשרות עד 1000", gen: (r) => sumOrDiff(r, () => { const a = randInt(r, 10, 80) * 10; return [a, randInt(r, 5, 99 - a / 10) * 10]; }, false, 1000) },
    { name: "תלת-ספרתי עד 1000", missing: 0.3, gen: (r) => sumOrDiff(r, () => { const a = randInt(r, 101, 800); return [a, randInt(r, 12, 999 - a)]; }, false, 1000) },
  ],
  older: [
    { name: "דו-ספרתי עד 100", gen: (r) => sumOrDiff(r, () => { const a = randInt(r, 15, 80); return [a, randInt(r, 12, 99 - a)]; }, false, 100) },
    { name: "תלת-ספרתי עד 1000", gen: (r) => sumOrDiff(r, () => { const a = randInt(r, 120, 800); return [a, randInt(r, 25, 999 - a)]; }, false, 1000) },
    { name: "מספר חסר עד 1000", missing: 0.8, gen: (r) => sumOrDiff(r, () => { const a = randInt(r, 120, 800); return [a, randInt(r, 25, 999 - a)]; }, false, 1000) },
    { name: "מספרים עגולים עד 10,000", missing: 0.3, gen: (r) => sumOrDiff(r, () => { const a = randInt(r, 10, 80) * 100; return [a, randInt(r, 5, 99 - a / 100) * 100 + (r() < 0.5 ? 50 : 0)]; }, false, 10000) },
    { name: "ארבע ספרות בראש", missing: 0.3, gen: (r) => sumOrDiff(r, () => { const a = randInt(r, 1000, 8000); return [a, randInt(r, 105, 1900)]; }, false, 10000) },
  ],
};

/** Pick + or − on a pair [x, y] with x + y within the limit: x + y = s, or s − y = x. */
function sumOrDiff(rng, pair, noCross = false, limit = 20) {
  for (let t = 0; t < 50; t++) {
    const [x, y] = pair();
    if (x + y > limit) continue;
    if (noCross && crossesTen(x, y)) continue;
    return rng() < 0.5 ? { op: "+", a: x, b: y } : { op: "−", a: x + y, b: y };
  }
  const [x, y] = pair();
  return { op: "+", a: x, b: y };
}

export function makeAddSubQuestion(stage, rng = Math.random, { avoid = new Set() } = {}) {
  for (let tries = 0; ; tries++) {
    const { op, a, b } = stage.gen(rng);
    const c = op === "+" ? a + b : a - b;
    const key = `${op}|${a}|${b}`;
    if (avoid.has(key) && tries < 20) continue;
    let missing = "c";
    if (stage.missing && rng() < stage.missing) missing = rng() < 0.5 ? "a" : "b";
    return { kind: "fact", op, a, b, c, missing, answer: { a, b, c }[missing], key };
  }
}

export { crossesTen, borrows };

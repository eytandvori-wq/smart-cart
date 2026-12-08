// Order of operations ("סדר פעולות חשבון"): brackets first, then × ÷, then + − (left to right).

import { randInt } from "./curriculum.js";

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

// Templates use letters for numbers. max = largest number used, limit = largest allowed result/intermediate.
export const ORDER_STAGES = {
  young: [
    { name: "שתי פעולות, משמאל לימין", templates: ["a + b − c", "a − b + c", "a + b + c", "a − b − c"], max: 10, limit: 30 },
    { name: "כפל לפני חיבור", templates: ["a + b × c", "a × b + c", "b × c + a"], max: 5, limit: 50 },
    { name: "כפל לפני חיסור", templates: ["a − b × c", "a × b − c", "a + b × c", "a × b + c"], max: 9, limit: 60 },
    { name: "סוגריים קודם", templates: ["(a + b) × c", "a × (b + c)", "(a − b) × c", "(a + b) − c"], max: 6, limit: 60 },
    { name: "גם חילוק", templates: ["a + b ÷ c", "a ÷ b + c", "(a + b) ÷ c", "a × b − c"], max: 12, limit: 60 },
    { name: "שלוש פעולות", templates: ["a + b × c − d", "a × b + c × d", "(a + b) × c − d", "a − b + c × d"], max: 6, limit: 80 },
  ],
  older: [
    { name: "כפל וחילוק לפני חיבור וחיסור", templates: ["a + b × c", "a × b − c", "a − b ÷ c", "a × b + c × d", "a ÷ b + c × d"], max: 12, limit: 150 },
    { name: "סוגריים", templates: ["(a + b) × c", "a × (b − c)", "(a + b) ÷ c", "a − (b + c)", "(a − b) × (c + d)"], max: 15, limit: 200 },
    { name: "ארבע פעולות", templates: ["a + b × c − d ÷ e", "a × b − c × d", "(a + b) × c − d", "a ÷ b × c + d"], max: 12, limit: 200 },
    { name: "סוגריים בתוך סוגריים", templates: ["a × (b + c × d)", "(a + b × c) ÷ d", "a − b × (c − d)", "(a × (b + c)) − d"], max: 10, limit: 300 },
    { name: "מספרים גדולים", templates: ["a × b + c × d", "(a + b) × (c − d)", "a × (b − c) ÷ d", "a + b × (c + d)"], max: 25, limit: 1000 },
  ],
};

const PREC = { "×": 2, "÷": 2, "+": 1, "−": 1 };

function tokenize(expr) {
  return expr.match(/\d+|[()×÷+−]/g).map((t) => (/\d/.test(t) ? Number(t) : t));
}
const show = (tokens) =>
  tokens.map((t) => String(t)).join(" ").replace(/\( /g, "(").replace(/ \)/g, ")");

function apply(op, x, y) {
  if (op === "+") return x + y;
  if (op === "−") return x - y;
  if (op === "×") return x * y;
  return y !== 0 && x % y === 0 ? x / y : NaN;
}

/**
 * Evaluate step by step. Returns { value, steps: [{ calc: "3 × 4 = 12", after: "2 + 12" }] }
 * or null if a step is not a whole number ≥ 0 (or goes above limit).
 */
export function evaluateSteps(expr, limit = Infinity) {
  let t = tokenize(expr);
  const steps = [];
  while (t.length > 1) {
    // innermost brackets
    let lo = 0, hi = t.length;
    const close = t.indexOf(")");
    if (close >= 0) {
      const open = t.lastIndexOf("(", close);
      if (close - open === 2) { t.splice(close, 1); t.splice(open, 1); continue; }
      lo = open + 1; hi = close;
    }
    let i = -1;
    for (let k = lo; k < hi; k++) if (typeof t[k] === "string" && PREC[t[k]] === 2) { i = k; break; }
    if (i < 0) for (let k = lo; k < hi; k++) if (typeof t[k] === "string" && PREC[t[k]] === 1) { i = k; break; }
    const [x, op, y] = [t[i - 1], t[i], t[i + 1]];
    const v = apply(op, x, y);
    if (!Number.isInteger(v) || v < 0 || v > limit) return null;
    t.splice(i - 1, 3, v);
    steps.push({ calc: `${x} ${op} ${y} = ${v}`, after: show(t) });
  }
  return { value: t[0], steps };
}

export function makeOrderQuestion(stage, rng = Math.random, { avoid = new Set() } = {}) {
  for (let tries = 0; tries < 2000; tries++) {
    const tpl = pick(rng, stage.templates);
    const expr = tpl.replace(/[a-e]/g, () => String(randInt(rng, 1, stage.max)));
    if (/(^|[^\d])1 [×÷]|[×÷] 1(?!\d)/.test(expr) && tries < 1500) continue; // avoid trivial × 1 / ÷ 1
    if (avoid.has(expr) && tries < 1500) continue;
    const r = evaluateSteps(expr, stage.limit);
    if (!r || r.steps.length < 2) continue;
    // make sure order matters: a plain left-to-right reading should give a different answer
    if (tpl.includes("×") || tpl.includes("÷") || tpl.includes("(")) {
      const naive = leftToRight(expr);
      if (naive === r.value && tries < 1500) continue;
    }
    const first = r.steps[0].calc.split(" = ")[0];
    return {
      kind: "prompt",
      mode: "order",
      key: expr,
      answer: r.value,
      base: 12,
      html: `<p class="q-text">מה התוצאה? זוכרים את סדר הפעולות 😉</p><div class="expr" dir="ltr">${expr} = {{blank}}</div>`,
      hint: `<p>סדר הפעולות: <b>סוגריים</b> ← <b>כפל וחילוק</b> ← <b>חיבור וחיסור</b> (משמאל לימין).</p><p>מתחילים מ: <bdi>${first}</bdi></p>`,
      explain:
        `<ol class="sol-notes steps">` +
        r.steps.map((s) => `<li><bdi>${s.calc}</bdi> ← <bdi>${s.after}</bdi></li>`).join("") +
        `</ol><p class="explain-eq"><bdi>${expr} = ${r.value}</bdi></p>`,
    };
  }
  throw new Error("no order-of-operations question");
}

function leftToRight(expr) {
  const t = tokenize(expr).filter((x) => x !== "(" && x !== ")");
  let v = t[0];
  for (let i = 1; i < t.length; i += 2) v = apply(t[i], v, t[i + 1]);
  return v;
}

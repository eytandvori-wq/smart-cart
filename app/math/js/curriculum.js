// Curriculum: difficulty stages per age track and the question generators.
// Pure module (no DOM), so it is unit-tested in Node.

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const BOTH = ["×", "÷"];

// Facts 1–10. "young" = the 7-year-old track, "older" = the 10-year-old track.
export const FACT_STAGES = {
  young: [
    { name: "כפל ב-1 וב-2", tables: [1, 2], maxOther: 5, ops: ["×"] },
    { name: "כפל עד 3", tables: [1, 2, 3], maxOther: 5, ops: ["×"] },
    { name: "כפל עד 5", tables: range(1, 5), maxOther: 5, ops: ["×"] },
    { name: "כפל וחילוק עד 5", tables: range(1, 5), maxOther: 5, ops: BOTH },
    { name: "לוח 1–5 עד 10", tables: range(1, 5), maxOther: 10, ops: BOTH },
    { name: "מוסיפים את 6 ו-10", tables: [...range(1, 6), 10], maxOther: 10, ops: BOTH },
    { name: "לוח הכפל עד 8", tables: [...range(1, 8), 10], maxOther: 10, ops: BOTH },
    { name: "כל לוח הכפל 1–10", tables: range(1, 10), maxOther: 10, ops: BOTH },
  ],
  older: [
    { name: "לוח הכפל 1–10", tables: range(2, 10), maxOther: 10, minOther: 2, ops: BOTH },
    { name: "מוצאים את המספר החסר", tables: range(2, 10), maxOther: 10, minOther: 2, ops: BOTH, missing: 0.4 },
    { name: "אתגר 6 עד 9", tables: range(2, 10), hard: [6, 7, 8, 9], maxOther: 10, minOther: 2, ops: BOTH, missing: 0.4 },
  ],
};

// Vertical ("במאונך") stages.
// mul: a = digits of the top number (number or list), b = digits of the multiplier,
//      bMin/bMax for a 1-digit multiplier, noCarry = no carrying at all.
// div: n = digits of the dividend, dMin/dMax = divisor range,
//      kind: "simple" (each digit divides cleanly), "exact" (no remainder), "remainder".
export const VERTICAL_STAGES = {
  young: [
    { name: "דו-ספרתי × חד-ספרתי, בלי המרה", mul: { a: 2, b: 1, bMin: 2, bMax: 4, noCarry: true }, div: null },
    { name: "חילוק דו-ספרתי פשוט", mul: { a: 2, b: 1, bMin: 2, bMax: 4, noCarry: true }, div: { n: 2, dMin: 2, dMax: 4, kind: "simple" } },
    { name: "כפל עם המרה (עד 5)", mul: { a: 2, b: 1, bMin: 2, bMax: 5 }, div: { n: 2, dMin: 2, dMax: 4, kind: "simple" } },
    { name: "חילוק עם הורדת ספרה", mul: { a: 2, b: 1, bMin: 2, bMax: 9 }, div: { n: 2, dMin: 2, dMax: 6, kind: "exact" } },
    { name: "תלת-ספרתי × חד-ספרתי, חילוק עם שארית", mul: { a: 3, b: 1, bMin: 2, bMax: 9 }, div: { n: 2, dMin: 2, dMax: 9, kind: "remainder" } },
  ],
  older: [
    { name: "כפל בחד-ספרתי, חילוק תלת-ספרתי", mul: { a: [2, 3], b: 1, bMin: 2, bMax: 9 }, div: { n: 3, dMin: 2, dMax: 9, kind: "exact" } },
    { name: "דו-ספרתי × דו-ספרתי, חילוק עם שארית", mul: { a: 2, b: 2 }, div: { n: 3, dMin: 2, dMax: 9, kind: "remainder" } },
    { name: "תלת-ספרתי × דו-ספרתי, מחלק דו-ספרתי", mul: { a: [2, 3], b: 2 }, div: { n: 3, dMin: 11, dMax: 25, kind: "remainder" } },
  ],
};

export const randInt = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

/** Which operations a stage allows, narrowed by the child's choice ("mix" | "×" | "÷"). */
export function allowedOps(stageOps, choice) {
  if (choice === "×" || choice === "÷") return stageOps.includes(choice) ? [choice] : stageOps;
  return stageOps;
}

export function factKey(op, t, o) {
  return `${op}|${t}|${o}`;
}

function factFitsStage(stage, ops, key) {
  const [op, t, o] = key.split("|");
  const tn = Number(t), on = Number(o);
  return ops.includes(op) && stage.tables.includes(tn) && on >= (stage.minOther || 1) && on <= stage.maxOther;
}

/**
 * A fact question. Basis: t (a table number) and o (the other factor).
 *  ×: a × b = c, with {a,b} = {t,o}
 *  ÷: a ÷ b = c, with a = t·o, b = t, c = o
 * missing: which of a/b/c the child fills in.
 */
export function makeFactQuestion(stage, rng = Math.random, { ops = stage.ops, weak = {}, avoid = new Set() } = {}) {
  for (let tries = 0; tries < 40; tries++) {
    let op, t, o;
    const weakKeys = Object.keys(weak).filter((k) => weak[k] > 0 && factFitsStage(stage, ops, k));
    if (weakKeys.length && rng() < 0.3) {
      [op, t, o] = pick(rng, weakKeys).split("|");
      t = Number(t); o = Number(o);
    } else {
      op = pick(rng, ops);
      t = stage.hard && rng() < 0.7 ? pick(rng, stage.hard) : pick(rng, stage.tables);
      o = randInt(rng, stage.minOther || 1, stage.maxOther);
    }
    const key = factKey(op, t, o);
    if (avoid.has(key) && tries < 30) continue;
    let a, b, c;
    if (op === "×") {
      [a, b] = rng() < 0.5 ? [t, o] : [o, t];
      c = a * b;
    } else {
      a = t * o; b = t; c = o;
    }
    let missing = "c";
    if (stage.missing && rng() < stage.missing) missing = rng() < 0.5 ? "a" : "b";
    const answer = { a, b, c }[missing];
    return { kind: "fact", op, a, b, c, missing, answer, key, t, o };
  }
  throw new Error("could not generate a question");
}

// ---------- vertical ----------

function nDigit(rng, n) {
  return randInt(rng, 10 ** (n - 1), 10 ** n - 1);
}

function makeMul(spec, rng) {
  const aLen = Array.isArray(spec.a) ? pick(rng, spec.a) : spec.a;
  let b;
  if (spec.b === 1) b = randInt(rng, spec.bMin, spec.bMax);
  else {
    do b = nDigit(rng, spec.b); while (b % 10 === 0 || b % 11 === 0);
  }
  let a;
  if (spec.noCarry) {
    const maxD = Math.floor(9 / b);
    let s = String(randInt(rng, 1, maxD));
    while (s.length < aLen) s += String(randInt(rng, 0, maxD));
    a = Number(s);
  } else {
    do a = nDigit(rng, aLen); while (a % 10 === 0);
  }
  return { kind: "vertical", op: "×", a, b, answer: a * b, remainder: 0, hasRemainder: false };
}

function makeDiv(spec, rng) {
  const d = randInt(rng, spec.dMin, spec.dMax);
  const lo = 10 ** (spec.n - 1), hi = 10 ** spec.n - 1;
  let a;
  if (spec.kind === "simple") {
    // every digit of the dividend is a multiple of d, so each step divides cleanly
    const maxQ = Math.floor(9 / d);
    let s = String(randInt(rng, 1, maxQ) * d);
    while (s.length < spec.n) s += String(randInt(rng, 0, maxQ) * d);
    a = Number(s);
  } else if (spec.kind === "exact") {
    const q = randInt(rng, Math.ceil(lo / d), Math.floor(hi / d));
    a = q * d;
  } else {
    do a = randInt(rng, Math.max(lo, d), hi); while (a % d === 0 && rng() < 0.75);
  }
  return { kind: "vertical", op: "÷", a, b: d, answer: Math.floor(a / d), remainder: a % d, hasRemainder: spec.kind === "remainder" };
}

export function makeVerticalQuestion(stage, rng = Math.random, { ops = ["×", "÷"], avoid = new Set() } = {}) {
  const possible = ops.filter((op) => (op === "×" ? stage.mul : stage.div));
  const use = possible.length ? possible : ["×"];
  for (let tries = 0; tries < 20; tries++) {
    const op = pick(rng, use);
    const q = op === "×" ? makeMul(stage.mul, rng) : makeDiv(stage.div, rng);
    q.key = `${q.op}|${q.a}|${q.b}`;
    if (!avoid.has(q.key) || tries === 19) return q;
  }
}

/** Long multiplication breakdown: one row per digit of b, with the carries of each row. */
export function longMultiplication(a, b) {
  const aDigits = String(a).split("").map(Number).reverse(); // units first
  const bDigits = String(b).split("").map(Number).reverse();
  const rows = bDigits.map((bd, shift) => {
    const carries = []; // carries[i] = carry written above place i
    let carry = 0;
    aDigits.forEach((ad, i) => {
      const p = ad * bd + carry;
      carry = Math.floor(p / 10);
      if (carry) carries[i + 1] = carry;
    });
    return { digit: bd, shift, value: a * bd, carries };
  });
  return { rows, result: a * b };
}

/** Long division steps, as taught on paper (quotient above, subtraction ladder below). */
export function longDivision(n, d) {
  const digits = String(n).split("").map(Number);
  const steps = [];
  let cur = 0, started = false, q = "";
  digits.forEach((dig, i) => {
    cur = cur * 10 + dig;
    const qd = Math.floor(cur / d);
    if (!started && qd === 0 && i < digits.length - 1) return;
    started = true;
    const product = qd * d;
    steps.push({ col: i, partial: cur, q: qd, product, rest: cur - product });
    q += qd;
    cur -= product;
  });
  return { quotient: Number(q), remainder: cur, steps, firstCol: steps[0].col };
}

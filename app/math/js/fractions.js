// Fractions ("שברים"), for the older track: part of a quantity, equivalent fractions,
// comparing, adding with a common denominator, mixed numbers.

import { randInt } from "./curriculum.js";

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/** A stacked fraction. Either part may be "{{blank}}". */
export const frac = (n, d) => `<span class="frac" dir="ltr"><span class="fn">${n}</span><span class="fd">${d}</span></span>`;

/** A bar split into d equal parts with n shaded. */
export function fracBar(n, d, color = "#a855f7") {
  const w = 220, h = 30, cw = w / d;
  let s = `<svg class="fbar" viewBox="0 0 ${w + 4} ${h + 4}" xmlns="http://www.w3.org/2000/svg">`;
  for (let i = 0; i < d; i++) s += `<rect x="${2 + i * cw}" y="2" width="${cw}" height="${h}" fill="${i < n ? color : "#fff"}" stroke="#4c1d95" stroke-width="2"/>`;
  return s + `</svg>`;
}

const Q = {
  unitOf: (r) => {
    const d = randInt(r, 2, 10), k = randInt(r, 2, 10), total = d * k;
    return { html: `<p class="q-text big">כמה זה ${frac(1, d)} מ-<bdi>${total}</bdi>?</p>`, answer: k, explain: `<p>מחלקים ל-<bdi>${d}</bdi> חלקים שווים: <bdi>${total} ÷ ${d} = ${k}</bdi></p>${fracBar(1, d)}` };
  },
  partOf: (r) => {
    const d = randInt(r, 3, 10), n = randInt(r, 2, d - 1), k = randInt(r, 2, 10), total = d * k;
    return { html: `<p class="q-text big">כמה זה ${frac(n, d)} מ-<bdi>${total}</bdi>?</p>`, answer: n * k, explain: `<p>חלק אחד: <bdi>${total} ÷ ${d} = ${k}</bdi>. ו-<bdi>${n}</bdi> חלקים: <bdi>${k} × ${n} = ${n * k}</bdi></p>${fracBar(n, d)}` };
  },
  expand: (r) => {
    const d = randInt(r, 2, 9), n = randInt(r, 1, d - 1), m = randInt(r, 2, 6);
    return { html: `<div class="expr" dir="ltr">${frac(n, d)} = ${frac("{{blank}}", d * m)}</div>`, answer: n * m, explain: `<p>המכנה גדל פי <bdi>${m}</bdi> (<bdi>${d} × ${m} = ${d * m}</bdi>), אז גם המונה: <bdi>${n} × ${m} = ${n * m}</bdi></p>` };
  },
  reduce: (r) => {
    let d, n; do { d = randInt(r, 2, 9); n = randInt(r, 1, d - 1); } while (gcd(n, d) !== 1);
    const m = randInt(r, 2, 6);
    return { html: `<div class="expr" dir="ltr">${frac(n * m, d * m)} = ${frac(n, "{{blank}}")}</div>`, answer: d, explain: `<p>מצמצמים: מחלקים את המונה והמכנה ב-<bdi>${m}</bdi>. <bdi>${d * m} ÷ ${m} = ${d}</bdi></p>` };
  },
  compare: (r) => {
    const type = pick(r, ["sameD", "sameN", "diff", "eq"]);
    let a, b, c, d;
    if (type === "sameD") { d = b = randInt(r, 3, 12); do { a = randInt(r, 1, b - 1); c = randInt(r, 1, b - 1); } while (a === c); }
    else if (type === "sameN") { a = c = randInt(r, 1, 4); do { b = randInt(r, a + 1, 12); d = randInt(r, a + 1, 12); } while (b === d); }
    else if (type === "eq") { b = randInt(r, 2, 6); a = randInt(r, 1, b - 1); const m = randInt(r, 2, 4); c = a * m; d = b * m; }
    else { do { b = randInt(r, 2, 9); d = randInt(r, 2, 9); a = randInt(r, 1, b - 1); c = randInt(r, 1, d - 1); } while (b === d || a * d === c * b); }
    const L = a / b, R = c / d;
    const options = ["גדול מ", "קטן מ", "שווה ל"];
    const correct = L > R ? options[0] : L < R ? options[1] : options[2];
    const why = type === "sameD" ? "כשהמכנה זהה, השבר עם המונה הגדול יותר גדול יותר."
      : type === "sameN" ? "כשהמונה זהה, השבר עם המכנה הקטן יותר גדול יותר (החלקים גדולים יותר)."
      : `מביאים למכנה משותף: ${frac(a * d, b * d)} ו-${frac(c * b, d * b)}.`;
    return {
      html: `<p class="q-text">השבר ${frac(a, b)} ___ השבר ${frac(c, d)}</p>`,
      choices: options.map((o) => `${o}-`),
      answerIndex: options.indexOf(correct),
      explain: `<p>${why}</p><p>${frac(a, b)} ${correct}-${frac(c, d)}</p>${fracBar(a, b)}${fracBar(c, d, "#38bdf8")}`,
    };
  },
  addSame: (r) => {
    const d = randInt(r, 3, 12), a = randInt(r, 1, d - 2), b = randInt(r, 1, d - 1 - a);
    const sub = r() < 0.4;
    if (sub) return { html: `<div class="expr" dir="ltr">${frac(a + b, d)} − ${frac(b, d)} = ${frac("{{blank}}", d)}</div>`, answer: a, explain: `<p>המכנה זהה, אז מחסרים את המונים: <bdi>${a + b} − ${b} = ${a}</bdi></p>` };
    return { html: `<div class="expr" dir="ltr">${frac(a, d)} + ${frac(b, d)} = ${frac("{{blank}}", d)}</div>`, answer: a + b, explain: `<p>המכנה זהה, אז מחברים את המונים: <bdi>${a} + ${b} = ${a + b}</bdi>. המכנה לא משתנה.</p>${fracBar(a + b, d)}` };
  },
  mixed: (r) => {
    const d = randInt(r, 2, 8), w = randInt(r, 1, 4), n = randInt(r, 1, d - 1), top = w * d + n;
    const askWhole = r() < 0.5;
    return {
      html: `<p class="q-text">כתבו כמספר מעורב (שלמים ושבר):</p><div class="expr" dir="ltr">${frac(top, d)} = <span class="mixednum">${askWhole ? "{{blank}}" : w}${frac(askWhole ? n : "{{blank}}", d)}</span></div>`,
      answer: askWhole ? w : n,
      explain: `<p><bdi>${top} ÷ ${d} = ${w}</bdi> ושארית <bdi>${n}</bdi>, כלומר <bdi>${w}</bdi> שלמים ו-${frac(n, d)}</p>`,
    };
  },
  toWhole: (r) => {
    const d = randInt(r, 2, 10), w = randInt(r, 1, 5);
    return { html: `<p class="q-text">כתבו את המספר השלם כשבר:</p><div class="expr" dir="ltr">${w} = ${frac("{{blank}}", d)}</div>`, answer: w * d, explain: `<p>בכל שלם יש <bdi>${d}</bdi> חלקים: <bdi>${w} × ${d} = ${w * d}</bdi></p>` };
  },
};

export const FRAC_STAGES = {
  older: [
    { name: "שבר יחידה מכמות", questions: ["unitOf"] },
    { name: "שבר מכמות", questions: ["unitOf", "partOf"] },
    { name: "שברים שקולים", questions: ["expand", "reduce"] },
    { name: "השוואת שברים", questions: ["compare", "expand"] },
    { name: "חיבור וחיסור שברים", questions: ["addSame", "toWhole", "partOf"] },
    { name: "מספרים מעורבים", questions: ["mixed", "toWhole", "addSame", "compare", "reduce"] },
  ],
};

export function makeFracQuestion(stage, rng = Math.random, { avoid = new Set() } = {}) {
  for (let tries = 0; ; tries++) {
    const id = pick(rng, stage.questions);
    const f = Q[id](rng);
    if (avoid.has(f.html) && tries < 10) continue;
    const isChoice = Array.isArray(f.choices);
    let html = f.html;
    if (!isChoice && !html.includes("{{blank}}")) html += `<div class="answer-line">{{blank}}</div>`;
    return {
      kind: "prompt", mode: "frac", key: f.html, base: 15,
      answer: isChoice ? f.choices[f.answerIndex] : f.answer,
      choices: f.choices, answerIndex: f.answerIndex,
      html, explain: f.explain,
    };
  }
}

export const FRAC_QUESTIONS = Q;

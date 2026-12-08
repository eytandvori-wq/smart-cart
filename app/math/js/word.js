// Word problems ("בעיות מילוליות"), one-step and two-step, with gendered Hebrew verbs.

import { randInt } from "./curriculum.js";

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const NAMES = [["נועה", "f"], ["איתי", "m"], ["מאיה", "f"], ["יונתן", "m"], ["תמר", "f"], ["עומר", "m"], ["שירה", "f"], ["אורי", "m"], ["הדר", "f"], ["דניאל", "m"]];
const v = (g, m, f) => (g === "f" ? f : m);

// Each template: (rng, R) → { text, answer, steps: [html lines] }. R = number ranges of the stage.
const T = {
  addStickers: (r, R) => {
    const [n, g] = pick(r, NAMES); const a = randInt(r, 3, R.add - 3), b = randInt(r, 2, R.add - a);
    return { text: `ל${n} היו <bdi>${a}</bdi> מדבקות. ${v(g, "הוא קיבל", "היא קיבלה")} מחבר עוד <bdi>${b}</bdi> מדבקות. כמה מדבקות יש ל${n} עכשיו?`, answer: a + b, steps: [`<bdi>${a} + ${b} = ${a + b}</bdi>`] };
  },
  subApples: (r, R) => {
    const [n, g] = pick(r, NAMES); const a = randInt(r, 6, R.add), b = randInt(r, 2, a - 1);
    return { text: `בסל היו <bdi>${a}</bdi> תפוחים. ${n} ${v(g, "לקח", "לקחה")} <bdi>${b}</bdi> תפוחים. כמה תפוחים נשארו בסל?`, answer: a - b, steps: [`<bdi>${a} − ${b} = ${a - b}</bdi>`] };
  },
  addPages: (r, R) => {
    const [n, g] = pick(r, NAMES); const a = randInt(r, 5, R.add / 2), b = randInt(r, 5, R.add / 2);
    return { text: `${n} ${v(g, "קרא", "קראה")} <bdi>${a}</bdi> עמודים ביום ראשון ו-<bdi>${b}</bdi> עמודים ביום שני. כמה עמודים ${v(g, "קרא", "קראה")} בסך הכול?`, answer: a + b, steps: [`<bdi>${a} + ${b} = ${a + b}</bdi>`] };
  },
  subCompare: (r, R) => {
    const a = randInt(r, 10, R.add), b = randInt(r, 3, a - 2);
    return { text: `בספרייה של כיתה ב' יש <bdi>${a}</bdi> ספרים, ובספרייה של כיתה א' יש <bdi>${b}</bdi> ספרים. בכמה ספרים יש יותר בכיתה ב'?`, answer: a - b, steps: [`<bdi>${a} − ${b} = ${a - b}</bdi>`] };
  },
  missingAdd: (r, R) => {
    const [n, g] = pick(r, NAMES); const total = randInt(r, 10, R.add), a = randInt(r, 3, total - 2);
    return { text: `ל${n} יש <bdi>${a}</bdi> גולות. ${v(g, "הוא רוצה", "היא רוצה")} שיהיו ${v(g, "לו", "לה")} <bdi>${total}</bdi>. כמה גולות עוד חסרות?`, answer: total - a, steps: [`<bdi>${total} − ${a} = ${total - a}</bdi>`] };
  },
  mulBags: (r, R) => {
    const a = randInt(r, 2, R.mul), b = randInt(r, 2, R.mul);
    return { text: `יש <bdi>${a}</bdi> שקיות, ובכל שקית <bdi>${b}</bdi> סוכריות. כמה סוכריות יש בסך הכול?`, answer: a * b, steps: [`<bdi>${a} × ${b} = ${a * b}</bdi>`] };
  },
  mulWheels: (r, R) => {
    const a = randInt(r, 2, R.mul + 2), w = pick(r, [[2, "אופניים", "זוגות אופניים"], [4, "מכוניות", "מכוניות"], [3, "תלת-אופן", "תלת-אופניים"]]);
    return { text: `בחניה יש <bdi>${a}</bdi> ${w[2]}. ${w[0] === 3 ? "לכל תלת-אופן יש 3 גלגלים" : w[0] === 2 ? "לכל אופניים יש 2 גלגלים" : "לכל מכונית יש 4 גלגלים"}. כמה גלגלים יש בסך הכול?`, answer: a * w[0], steps: [`<bdi>${a} × ${w[0]} = ${a * w[0]}</bdi>`] };
  },
  divShare: (r, R) => {
    const kids = randInt(r, 2, Math.min(R.mul, 9)), each = randInt(r, 2, R.mul), total = kids * each;
    return { text: `<bdi>${total}</bdi> עוגיות מחלקים שווה בשווה בין <bdi>${kids}</bdi> ילדים. כמה עוגיות יקבל כל ילד?`, answer: each, steps: [`<bdi>${total} ÷ ${kids} = ${each}</bdi>`] };
  },
  divRows: (r, R) => {
    const row = randInt(r, 2, Math.min(R.mul, 10)), rows = randInt(r, 2, R.mul), total = row * rows;
    return { text: `באולם מסדרים <bdi>${total}</bdi> כיסאות בשורות, ובכל שורה <bdi>${row}</bdi> כיסאות. כמה שורות יהיו?`, answer: rows, steps: [`<bdi>${total} ÷ ${row} = ${rows}</bdi>`] };
  },
  // ---- two-step ----
  money: (r, R) => {
    const [n, g] = pick(r, NAMES); const a = randInt(r, 2, 6), price = randInt(r, 3, R.price), cost = a * price;
    const bill = [20, 50, 100, 200].find((b) => b > cost) || 200;
    if (cost >= bill) return T.money(r, R);
    return { text: `${n} ${v(g, "קנה", "קנתה")} <bdi>${a}</bdi> מחברות, כל מחברת ב-<bdi>${price}</bdi> ₪, ו${v(g, "שילם", "שילמה")} בשטר של <bdi>${bill}</bdi> ₪. כמה עודף ${v(g, "קיבל", "קיבלה")}?`, answer: bill - cost, steps: [`מחיר המחברות: <bdi>${a} × ${price} = ${cost}</bdi> ₪`, `העודף: <bdi>${bill} − ${cost} = ${bill - cost}</bdi> ₪`] };
  },
  bus: (r, R) => {
    const rows = randInt(r, 5, R.mul + 3), seats = randInt(r, 2, 4), all = rows * seats, taken = randInt(r, 3, all - 2);
    return { text: `באוטובוס יש <bdi>${rows}</bdi> שורות, ובכל שורה <bdi>${seats}</bdi> מושבים. <bdi>${taken}</bdi> מושבים תפוסים. כמה מושבים פנויים?`, answer: all - taken, steps: [`כל המושבים: <bdi>${rows} × ${seats} = ${all}</bdi>`, `פנויים: <bdi>${all} − ${taken} = ${all - taken}</bdi>`] };
  },
  practice: (r, R) => {
    const [n, g] = pick(r, NAMES); const mins = pick(r, [10, 15, 20, 25, 30]), days = randInt(r, 3, 6), extra = pick(r, [10, 20, 30, 45]);
    return { text: `${n} ${v(g, "התאמן", "התאמנה")} בפסנתר <bdi>${mins}</bdi> דקות בכל יום במשך <bdi>${days}</bdi> ימים, ובשבת ${v(g, "התאמן", "התאמנה")} עוד <bdi>${extra}</bdi> דקות. כמה דקות ${v(g, "התאמן", "התאמנה")} בסך הכול?`, answer: mins * days + extra, steps: [`<bdi>${mins} × ${days} = ${mins * days}</bdi>`, `<bdi>${mins * days} + ${extra} = ${mins * days + extra}</bdi>`] };
  },
  boxes: (r, R) => {
    const per = randInt(r, 4, 12), boxes = randInt(r, 4, R.mul + 2), sold = randInt(r, 1, boxes - 1), total = per * boxes;
    return { text: `בחנות יש <bdi>${total}</bdi> עפרונות. אורזים אותם בקופסאות של <bdi>${per}</bdi> עפרונות, ומוכרים <bdi>${sold}</bdi> קופסאות. כמה קופסאות נשארו?`, answer: boxes - sold, steps: [`מספר הקופסאות: <bdi>${total} ÷ ${per} = ${boxes}</bdi>`, `נשארו: <bdi>${boxes} − ${sold} = ${boxes - sold}</bdi>`] };
  },
  cars: (r) => {
    let kids, seats;
    do { seats = randInt(r, 3, 5); kids = randInt(r, 10, 40); } while (kids % seats === 0);
    const q = Math.floor(kids / seats), rem = kids % seats;
    return { text: `<bdi>${kids}</bdi> ילדים נוסעים לטיול. בכל מכונית יש מקום ל-<bdi>${seats}</bdi> ילדים. כמה מכוניות צריך <b>לפחות</b>, כדי שכולם ייסעו?`, answer: q + 1, steps: [`<bdi>${kids} ÷ ${seats} = ${q}</bdi> ושארית <bdi>${rem}</bdi>`, `ל-<bdi>${rem}</bdi> הילדים שנשארו צריך עוד מכונית: <bdi>${q} + 1 = ${q + 1}</bdi>`] };
  },
  share2: (r, R) => {
    const kids = randInt(r, 3, 6), each = randInt(r, 3, 9), left = randInt(r, 1, kids - 1), total = kids * each + left;
    const [n, g] = pick(r, NAMES);
    return { text: `ל${n} היו <bdi>${total}</bdi> קלפים. ${v(g, "הוא נתן", "היא נתנה")} <bdi>${left}</bdi> לאח הקטן, ואת השאר ${v(g, "חילק", "חילקה")} שווה בשווה בין <bdi>${kids}</bdi> חברים. כמה קלפים קיבל כל חבר?`, answer: each, steps: [`<bdi>${total} − ${left} = ${total - left}</bdi>`, `<bdi>${total - left} ÷ ${kids} = ${each}</bdi>`] };
  },
  time: (r) => {
    const start = randInt(r, 8, 15), mins = pick(r, [15, 30, 45]), len = pick(r, [45, 90, 75, 120, 105]);
    const end = start * 60 + mins + len;
    const hh = Math.floor(end / 60), mm = end % 60;
    return { text: `סרט התחיל בשעה <bdi>${start}:${String(mins).padStart(2, "0")}</bdi> ונמשך <bdi>${len}</bdi> דקות. באיזו שעה הסרט נגמר? כתבו רק את <b>הדקות</b> (השעה היא <bdi>${hh}</bdi>).`, answer: mm, steps: [`<bdi>${len}</bdi> דקות = <bdi>${Math.floor(len / 60)}</bdi> שעות ו-<bdi>${len % 60}</bdi> דקות`, `הסרט נגמר ב-<bdi>${hh}:${String(mm).padStart(2, "0")}</bdi>`] };
  },
};

export const WORD_STAGES = {
  young: [
    { name: "חיבור וחיסור עד 20", templates: ["addStickers", "subApples", "addPages"], R: { add: 20, mul: 5 } },
    { name: "חיבור וחיסור עד 100", templates: ["addStickers", "subApples", "subCompare", "missingAdd", "addPages"], R: { add: 100, mul: 5 } },
    { name: "כפל וחילוק", templates: ["mulBags", "mulWheels", "divShare", "divRows"], R: { add: 50, mul: 5 } },
    { name: "כל הפעולות", templates: ["addStickers", "subCompare", "missingAdd", "mulBags", "divShare", "divRows"], R: { add: 100, mul: 10 } },
    { name: "בעיות של שני שלבים", templates: ["bus", "boxes", "share2", "money"], R: { add: 100, mul: 6, price: 9 } },
  ],
  older: [
    { name: "בעיות של שלב אחד", templates: ["subCompare", "missingAdd", "mulBags", "mulWheels", "divShare", "divRows"], R: { add: 1000, mul: 12 } },
    { name: "בעיות של שני שלבים", templates: ["money", "bus", "practice", "boxes", "share2"], R: { add: 1000, mul: 10, price: 15 } },
    { name: "שארית, זמן וכסף", templates: ["cars", "time", "money", "share2", "practice"], R: { add: 1000, mul: 12, price: 25 } },
  ],
};

export function makeWordQuestion(stage, rng = Math.random, { avoid = new Set() } = {}) {
  for (let tries = 0; ; tries++) {
    const id = pick(rng, stage.templates);
    const p = T[id](rng, stage.R);
    if (avoid.has(p.text) && tries < 10) continue;
    return {
      kind: "prompt",
      mode: "word",
      key: p.text,
      answer: p.answer,
      base: 15 + 5 * (p.steps.length - 1),
      html: `<p class="q-text word">${p.text}</p><div class="answer-line">תשובה: {{blank}}</div>`,
      hint: p.steps.length > 1
        ? `<p>זו בעיה של שני שלבים. קודם: ${p.steps[0].replace(/=\s*[\d,]+/, "= ?")}</p>`
        : `<p>חשבו איזו פעולה מתאימה: האם מוסיפים, מורידים, כופלים או מחלקים?</p>`,
      explain: `<ol class="sol-notes">${p.steps.map((s) => `<li>${s}</li>`).join("")}</ol><p class="explain-eq">התשובה: <bdi>${p.answer}</bdi></p>`,
    };
  }
}

export const WORD_TEMPLATES = T;

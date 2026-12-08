// Hints and explanations for the 1–10 facts (HTML snippets, numbers wrapped in <bdi>).

const MAX_DOTS = 50;

function dotsGrid(rows, cols, { groupLabel = true } = {}) {
  let html = `<div class="dots" style="--cols:${cols}">`;
  for (let r = 0; r < rows; r++) {
    html += `<div class="dot-row">`;
    for (let c = 0; c < cols; c++) html += `<span class="dot"></span>`;
    html += groupLabel ? `<span class="dot-count"><bdi>${(r + 1) * cols}</bdi></span>` : "";
    html += `</div>`;
  }
  return html + `</div>`;
}

const skipCount = (step, times, hideLast) =>
  Array.from({ length: times }, (_, i) => (hideLast && i === times - 1 ? "?" : (i + 1) * step)).join(", ");

/** A hint that does not give away the answer. young = the 7-year-old track (more visual). */
export function factHint(q, young) {
  if (q.op === "+" || q.op === "−") return addSubHint(q, young);
  const { op, a, b, c, missing } = q;
  if (op === "×") {
    if (missing !== "c") {
      const known = missing === "a" ? b : a;
      return `<p>איזה מספר כפול <bdi>${known}</bdi> שווה <bdi>${c}</bdi>? אפשר לספור בקפיצות של <bdi>${known}</bdi>:</p><p class="skip"><bdi>${skipCount(known, Math.min(c / known + 2, 10), false)}</bdi></p>`;
    }
    if (young && a * b <= MAX_DOTS)
      return `<p><bdi>${a}</bdi> שורות, ובכל שורה <bdi>${b}</bdi> נקודות. כמה נקודות יש בסך הכול?</p>${dotsGrid(a, b, { groupLabel: false })}`;
    return `<p>סופרים בקפיצות של <bdi>${b}</bdi>, <bdi>${a}</bdi> פעמים:</p><p class="skip"><bdi>${skipCount(b, a, true)}</bdi></p>`;
  }
  // division a ÷ b = c
  if (missing === "a") return `<p>חילוק הפוך הוא כפל: <bdi>${c} × ${b} = ?</bdi></p>`;
  if (missing === "b") return `<p>ב-<bdi>${a}</bdi> יש <bdi>${c}</bdi> קבוצות שוות. כמה בכל קבוצה? חשבו: <bdi>${c} × ? = ${a}</bdi></p>`;
  if (young && a <= MAX_DOTS)
    return `<p>מחלקים <bdi>${a}</bdi> נקודות לשורות של <bdi>${b}</bdi>. כמה שורות יצאו?</p>${dotsGrid(c, b, { groupLabel: true })}`;
  return `<p>כמה פעמים <bdi>${b}</bdi> נכנס ב-<bdi>${a}</bdi>? חשבו: <bdi>${b} × ? = ${a}</bdi></p><p class="skip"><bdi>${skipCount(b, Math.min(c + 1, 10), false)}</bdi></p>`;
}

/** The full explanation shown after a mistake. */
export function factExplanation(q, young) {
  if (q.op === "+" || q.op === "−") return addSubExplanation(q);
  const { op, a, b, c, missing } = q;
  const eq = `<p class="explain-eq"><bdi>${a} ${op} ${b} = ${c}</bdi></p>`;
  let why = "";
  if (op === "×") {
    why = `<p>סופרים <bdi>${a}</bdi> פעמים <bdi>${b}</bdi>:</p><p class="skip"><bdi>${skipCount(b, a, false)}</bdi></p>`;
    if (young && a * b <= MAX_DOTS) why += dotsGrid(a, b);
  } else {
    why = `<p>כי <bdi>${c} × ${b} = ${a}</bdi></p>`;
    if (young && a <= MAX_DOTS) why += dotsGrid(c, b);
  }
  const which = missing === "c" ? "" : `<p>המספר החסר הוא <b><bdi>${q.answer}</bdi></b></p>`;
  return eq + which + why;
}

// ---------- addition & subtraction ----------

const tensUnits = (n) => [n - (n % 10), n % 10];

function addSubHint(q, young) {
  const { op, a, b, c, missing } = q;
  if (missing === "a") return op === "+"
    ? `<p>איזה מספר ועוד <bdi>${b}</bdi> שווה <bdi>${c}</bdi>? חשבו: <bdi>${c} − ${b}</bdi></p>`
    : `<p>מאיזה מספר מורידים <bdi>${b}</bdi> ומקבלים <bdi>${c}</bdi>? חשבו: <bdi>${c} + ${b}</bdi></p>`;
  if (missing === "b") return op === "+"
    ? `<p>כמה חסר מ-<bdi>${a}</bdi> עד <bdi>${c}</bdi>? חשבו: <bdi>${c} − ${a}</bdi></p>`
    : `<p>כמה צריך להוריד מ-<bdi>${a}</bdi> כדי להגיע ל-<bdi>${c}</bdi>? חשבו: <bdi>${a} − ${c}</bdi></p>`;
  if (op === "+") {
    if (young && a + b <= 20 && b <= 10) return `<p>מתחילים מ-<bdi>${a}</bdi> וסופרים קדימה <bdi>${b}</bdi> צעדים.</p>${numberLine(a, b, 1)}`;
    if (b < 10 && (a % 10) + b > 10) return `<p>משלימים לעשרת: <bdi>${a} + ${10 - (a % 10)} = ${a + 10 - (a % 10)}</bdi>, ונשאר להוסיף עוד <bdi>${b - (10 - (a % 10))}</bdi>.</p>`;
    return `<p>מחברים עשרות לחוד ואחדות לחוד.</p>`;
  }
  if (young && a <= 20 && b <= 10) return `<p>מתחילים מ-<bdi>${a}</bdi> וסופרים אחורה <bdi>${b}</bdi> צעדים.</p>${numberLine(a, b, -1)}`;
  return `<p>חיסור הפוך הוא חיבור: <bdi>${b} + ? = ${a}</bdi></p>`;
}

function numberLine(start, steps, dir) {
  const from = Math.min(start, start + dir * steps), to = Math.max(start, start + dir * steps);
  let html = `<div class="nline" dir="ltr">`;
  for (let n = from; n <= to; n++) html += `<span class="${n === start ? "start" : ""}">${n === start ? n : n === start + dir * steps ? "?" : n}</span>`;
  return html + `</div>`;
}

function addSubExplanation(q) {
  const { op, a, b, c, missing } = q;
  let html = `<p class="explain-eq"><bdi>${a} ${op} ${b} = ${c}</bdi></p>`;
  if (missing !== "c") html += `<p>המספר החסר הוא <b><bdi>${q.answer}</bdi></b></p>`;
  if (op === "+") {
    if (b < 10 && (a % 10) + b > 10) {
      const fill = 10 - (a % 10);
      html += `<p>משלימים לעשרת: <bdi>${a} + ${fill} = ${a + fill}</bdi>, ועוד <bdi>${b - fill}</bdi>: <bdi>${a + fill} + ${b - fill} = ${c}</bdi></p>`;
    } else if (a >= 10 && b >= 10 && a < 100 && b < 100) {
      const [at, au] = tensUnits(a), [bt, bu] = tensUnits(b);
      html += `<p>עשרות: <bdi>${at} + ${bt} = ${at + bt}</bdi>, אחדות: <bdi>${au} + ${bu} = ${au + bu}</bdi></p><p><bdi>${at + bt} + ${au + bu} = ${c}</bdi></p>`;
    } else if (a >= 100) {
      html += `<p>מחברים כל ערך מקום לחוד (אלפים, מאות, עשרות, אחדות), ואם צריך מעבירים הלאה.</p>`;
    }
  } else {
    if (b < 10 && a % 10 < b && a > 10) {
      const down = a % 10;
      html += `<p>יורדים לעשרת: <bdi>${a} − ${down} = ${a - down}</bdi>, ועוד <bdi>${b - down}</bdi>: <bdi>${a - down} − ${b - down} = ${c}</bdi></p>`;
    }
    html += `<p>בדיקה: <bdi>${c} + ${b} = ${a}</bdi> ✔️</p>`;
  }
  return html;
}

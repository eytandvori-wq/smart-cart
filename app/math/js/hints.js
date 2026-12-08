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

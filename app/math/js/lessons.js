// "Video" lessons: short animated explanations for each practice type.
// A lesson is a list of scenes; each scene has a picture (HTML string) and a narration line.
// `say` is read aloud (Hebrew speech) and shown as captions, so math is written out in words.
// Pure module: only builds strings, so it is tested in Node.

import { fracBar, frac } from "./fractions.js";
import { regularPolygonSVG, rectSVG, triangleSVG, triangleFromAngles, angleSVG } from "./geometry.js";

// ---------------------------------------------------------------- picture helpers

/** Big equation; parts wrapped in [[...]] are highlighted. */
const eq = (s) => `<div class="l-eq" dir="ltr">${s.replace(/\[\[(.+?)\]\]/g, '<span class="hl">$1</span>')}</div>`;
const note = (s) => `<p class="l-note">${s}</p>`;

/** rows × cols dots, appearing one row after another. */
function dots(rows, cols, { counts = false, groups = false } = {}) {
  let h = `<div class="l-dots${groups ? " groups" : ""}" dir="ltr">`;
  for (let r = 0; r < rows; r++) {
    h += `<div class="l-dot-row" style="--i:${r}">`;
    for (let c = 0; c < cols; c++) h += `<span class="dot"></span>`;
    if (counts) h += `<span class="dot-count">${(r + 1) * cols}</span>`;
    h += `</div>`;
  }
  return h + `</div>`;
}

/** Number line from..to; marks: {n: "start"|"stop"|"end"}; hops drawn as labels. */
function nline(from, to, marks = {}) {
  let h = `<div class="l-nline" dir="ltr">`;
  for (let n = from; n <= to; n++) h += `<span class="${marks[n] || ""}" style="--i:${n - from}">${n}</span>`;
  return h + `</div>`;
}

/**
 * Column grid for vertical math. W = number of columns.
 * rows: { d: "47" or ["4", "12"] (right-aligned, " " = empty), op, ul, cls, hl: [places], cross: [places], gap: [places] }
 */
function vgrid(W, rows, extra = "") {
  let h = `<div class="vgrid l-grid ${extra}" style="--cols:${W}" dir="ltr">`;
  rows.forEach((row, r) => {
    const cells = Array(W).fill("");
    const cls = Array(W).fill("");
    // d: a string (one character per column) or an array of cell texts, high place → low place
    const s = row.d || "";
    (Array.isArray(s) ? [...s] : [...s]).reverse().forEach((ch, p) => {
      const c = W - 1 - p;
      if (c < 0) return;
      cells[c] = ch === " " ? "" : ch;
      cls[c] = [row.cls || "", row.hl?.includes(p) ? "hl" : "", row.cross?.includes(p) ? "crossed" : ""].join(" ");
    });
    if (row.op) { cells[0] = row.op; cls[0] = "op"; }
    for (let c = 0; c < W; c++)
      h += `<div class="vc ${cls[c]} ${row.ul ? "ul" : ""}" style="grid-row:${r + 1};grid-column:${c + 1}">${cells[c]}</div>`;
  });
  return h + `</div>`;
}

/**
 * Long division picture: divisor ) dividend, quotient on top (string the length of the dividend,
 * " " = empty), then step rows {d, end: index in the dividend where it ends, op, ul, cls}.
 */
function ldiv(divisor, dividend, quotient, steps = [], hlDividend = []) {
  const D = String(divisor), N = String(dividend);
  const W = D.length + N.length;
  let h = `<div class="vgrid l-grid" style="--cols:${W}" dir="ltr">`;
  const cell = (r, c, t, k = "") => (h += `<div class="vc ${k}" style="grid-row:${r};grid-column:${c + 1}">${t}</div>`);
  [...quotient].forEach((ch, i) => cell(1, D.length + i, ch === " " ? "" : ch, ch === " " ? "" : "result pop"));
  [...D].forEach((ch, i) => cell(2, i, ch, "divisor"));
  [...N].forEach((ch, i) => cell(2, D.length + i, ch, `top ${i === 0 ? "wall" : ""} ${hlDividend.includes(i) ? "hl" : ""}`));
  steps.forEach((s, k) => {
    const ds = String(s.d);
    [...ds].forEach((ch, j) => cell(3 + k, D.length + s.end - (ds.length - 1 - j), ch, `${s.cls || ""} ${s.ul ? "ul" : ""} ${s.down && j === ds.length - 1 ? "down" : ""}`));
    if (s.op) cell(3 + k, D.length + s.end - ds.length, s.op, "op");
  });
  return h + `</div>`;
}

const S = (show, say) => ({ show, say });

// ---------------------------------------------------------------- lessons

export const LESSONS = {
  facts: [
    {
      id: "what-mul", title: "מה זה כפל?", scenes: [
        S(eq("3 × 4 = ?"), "כפל זה דרך מהירה לחבר קבוצות שוות. בואו נראה מה זה שלוש כפול ארבע."),
        S(eq("3 × 4 = ?") + dots(3, 4), "שלוש כפול ארבע זה שלוש שורות, ובכל שורה ארבע נקודות."),
        S(eq("3 × 4 = ?") + dots(3, 4, { counts: true }), "סופרים בקפיצות של ארבע: ארבע, שמונה, שתים עשרה."),
        S(eq("3 × 4 = [[12]]") + dots(3, 4, { counts: true }), "אז שלוש כפול ארבע שווה שתים עשרה."),
        S(eq("4 × 3 = [[12]]") + dots(4, 3), "וטריק: אפשר להפוך את הסדר. ארבע כפול שלוש זה גם שתים עשרה!"),
      ],
    },
    {
      id: "what-div", title: "מה זה חילוק?", scenes: [
        S(eq("12 ÷ 3 = ?"), "חילוק זה לחלק שווה בשווה. בואו נחלק שתים עשרה נקודות לשלוש קבוצות."),
        S(eq("12 ÷ 3 = ?") + dots(3, 4, { groups: true }), "שמים את הנקודות בשלוש שורות שוות. בכל שורה יש ארבע."),
        S(eq("12 ÷ 3 = [[4]]") + dots(3, 4, { groups: true }), "אז שתים עשרה חלקי שלוש שווה ארבע."),
        S(eq("3 × [[4]] = 12"), "חילוק הוא כפל הפוך. שואלים: שלוש כפול כמה שווה שתים עשרה? ארבע!"),
      ],
    },
    {
      id: "missing", title: "מספר חסר", scenes: [
        S(eq("7 × [[?]] = 56"), "לפעמים חסר מספר באמצע התרגיל. שבע כפול כמה שווה חמישים ושש?"),
        S(eq("56 ÷ 7 = [[?]]"), "כדי למצוא אותו עושים את הפעולה ההפוכה: חמישים ושש חלקי שבע."),
        S(eq("7 × [[8]] = 56"), "התשובה היא שמונה, כי שבע כפול שמונה זה חמישים ושש."),
      ],
    },
    {
      id: "tricks", title: "טריקים ללוח הכפל", scenes: [
        S(eq("5 × 8 = 10 × 8 ÷ 2 = [[40]]"), "כפול חמש: מחשבים כפול עשר ולוקחים חצי. עשר כפול שמונה זה שמונים, וחצי זה ארבעים."),
        S(eq("4 × 7 = 2 × 7 × 2 = [[28]]"), "כפול ארבע: מכפילים פעמיים. פעמיים שבע זה ארבע עשרה, ופעמיים ארבע עשרה זה עשרים ושמונה."),
        S(eq("9 × 6 = 10 × 6 − 6 = [[54]]"), "כפול תשע: מחשבים כפול עשר ומורידים פעם אחת. שישים פחות שש זה חמישים וארבע."),
        S(eq("9 × 6 = [[5]][[4]]") + note("5 + 4 = 9"), "ועוד סוד של התשע: סכום הספרות של התשובה תמיד תשע. חמש ועוד ארבע זה תשע!"),
        S(eq("6 × 8 = 8 × 6"), "וזכרו: הסדר לא משנה. אם יודעים שמונה כפול שש, יודעים גם שש כפול שמונה."),
      ],
    },
  ],

  addsub: [
    {
      id: "make-ten", title: "חיבור עם מעבר עשרת", scenes: [
        S(eq("8 + 5 = ?"), "בואו נחשב שמונה ועוד חמש. הטריק: קודם משלימים לעשר."),
        S(eq("8 + [[2]] = 10") + nline(5, 15, { 8: "start", 10: "stop" }), "משמונה לעשר חסרים שניים. אז לוקחים שניים מתוך החמש."),
        S(eq("10 + [[3]] = 13") + nline(5, 15, { 8: "start", 10: "stop", 13: "end" }), "מהחמש נשארו עוד שלוש. עשר ועוד שלוש זה שלוש עשרה."),
        S(eq("8 + 5 = [[13]]"), "אז שמונה ועוד חמש שווה שלוש עשרה."),
      ],
    },
    {
      id: "sub-ten", title: "חיסור עם מעבר עשרת", scenes: [
        S(eq("13 − 5 = ?"), "עכשיו שלוש עשרה פחות חמש. קודם יורדים לעשר."),
        S(eq("13 − [[3]] = 10") + nline(5, 15, { 13: "start", 10: "stop" }), "משלוש עשרה לעשר יורדים שלוש."),
        S(eq("10 − [[2]] = 8") + nline(5, 15, { 13: "start", 10: "stop", 8: "end" }), "צריך להוריד חמש, הורדנו שלוש, אז נשאר להוריד עוד שניים. עשר פחות שניים זה שמונה."),
        S(eq("13 − 5 = [[8]]") + note("בדיקה: 8 + 5 = 13 ✔️"), "התשובה שמונה. ובדיקה: שמונה ועוד חמש זה שלוש עשרה."),
      ],
    },
    {
      id: "two-digit", title: "חיבור וחיסור של מספרים דו-ספרתיים", scenes: [
        S(eq("34 + 25 = ?"), "איך מחברים שלושים וארבע ועוד עשרים וחמש בראש? מפרקים לעשרות ואחדות."),
        S(eq("[[30 + 20]] = 50"), "קודם העשרות: שלושים ועוד עשרים זה חמישים."),
        S(eq("[[4 + 5]] = 9"), "אחר כך האחדות: ארבע ועוד חמש זה תשע."),
        S(eq("50 + 9 = [[59]]"), "ומחברים: חמישים ועוד תשע זה חמישים ותשע."),
        S(eq("72 − 30 − 5 = [[37]]"), "גם בחיסור מפרקים: שבעים ושתיים פחות שלושים וחמש. קודם פחות שלושים זה ארבעים ושתיים, ואז פחות חמש זה שלושים ושבע."),
      ],
    },
    {
      id: "missing-add", title: "מספר חסר בחיבור וחיסור", scenes: [
        S(eq("[[?]] + 7 = 15"), "איזה מספר ועוד שבע שווה חמש עשרה?"),
        S(eq("15 − 7 = [[8]]"), "עושים את הפעולה ההפוכה: חמש עשרה פחות שבע זה שמונה."),
        S(eq("[[8]] + 7 = 15 ✔️"), "בודקים: שמונה ועוד שבע זה באמת חמש עשרה."),
      ],
    },
  ],

  vertical: [
    {
      id: "v-add", title: "חיבור במאונך", scenes: [
        S(vgrid(4, [{ d: "" }, { d: "47" }, { d: "38", op: "+", ul: true }, { d: "" }]), "מחברים ארבעים ושבע ועוד שלושים ושמונה במאונך. כותבים אחדות מתחת לאחדות, ועשרות מתחת לעשרות."),
        S(vgrid(4, [{ d: "" }, { d: "47", hl: [0] }, { d: "38", op: "+", ul: true, hl: [0] }, { d: "" }]), "מתחילים מימין, מהאחדות: שבע ועוד שמונה זה חמש עשרה."),
        S(vgrid(4, [{ d: "1 ", cls: "carry-mark" }, { d: "47" }, { d: "38", op: "+", ul: true }, { d: "5", cls: "result", hl: [0] }]), "כותבים חמש למטה, ואת האחד מעבירים למעלה, לעמודת העשרות."),
        S(vgrid(4, [{ d: "1 ", cls: "carry-mark", hl: [1] }, { d: "47", hl: [1] }, { d: "38", op: "+", ul: true, hl: [1] }, { d: "5", cls: "result" }]), "עכשיו העשרות: ארבע ועוד שלוש ועוד האחד שהעברנו, זה שמונה."),
        S(vgrid(4, [{ d: "1 ", cls: "carry-mark" }, { d: "47" }, { d: "38", op: "+", ul: true }, { d: "85", cls: "result", hl: [1] }]), "כותבים שמונה. התשובה: שמונים וחמש!"),
      ],
    },
    {
      id: "v-sub", title: "חיסור במאונך עם פריטה", scenes: [
        S(vgrid(4, [{ d: "" }, { d: "52" }, { d: "27", op: "−", ul: true }, { d: "" }]), "מחסרים חמישים ושתיים פחות עשרים ושבע. מתחילים מהאחדות."),
        S(vgrid(4, [{ d: "" }, { d: "52", hl: [0] }, { d: "27", op: "−", ul: true, hl: [0] }, { d: "" }]), "שתיים פחות שבע? אי אפשר, שתיים קטן משבע. אז פורטים עשרת."),
        S(vgrid(4, [{ d: ["4", "12"], cls: "carry-mark" }, { d: "52", cross: [0, 1] }, { d: "27", op: "−", ul: true }, { d: "" }]), "לוקחים עשרת אחת מהחמש, ונשארות ארבע. השתיים הופכת לשתים עשרה."),
        S(vgrid(4, [{ d: ["4", "12"], cls: "carry-mark" }, { d: "52", cross: [0, 1] }, { d: "27", op: "−", ul: true }, { d: "5", cls: "result", hl: [0] }]), "שתים עשרה פחות שבע זה חמש."),
        S(vgrid(4, [{ d: ["4", "12"], cls: "carry-mark" }, { d: "52", cross: [0, 1] }, { d: "27", op: "−", ul: true }, { d: "25", cls: "result", hl: [1] }]), "בעשרות: ארבע פחות שתיים זה שתיים. התשובה: עשרים וחמש."),
        S(eq("25 + 27 = 52 ✔️"), "ובדיקה: עשרים וחמש ועוד עשרים ושבע זה חמישים ושתיים. מעולה!"),
      ],
    },
    {
      id: "v-mul", title: "כפל במאונך", scenes: [
        S(vgrid(4, [{ d: "" }, { d: "47" }, { d: "6", op: "×", ul: true }, { d: "" }]), "כופלים ארבעים ושבע כפול שש. מתחילים מהאחדות."),
        S(vgrid(4, [{ d: "" }, { d: "47", hl: [0] }, { d: "6", op: "×", ul: true, hl: [0] }, { d: "" }]), "שבע כפול שש זה ארבעים ושתיים."),
        S(vgrid(4, [{ d: "4 ", cls: "carry-mark" }, { d: "47" }, { d: "6", op: "×", ul: true }, { d: "2", cls: "result", hl: [0] }]), "כותבים שתיים, ואת הארבע זוכרים למעלה."),
        S(vgrid(4, [{ d: "4 ", cls: "carry-mark", hl: [1] }, { d: "47", hl: [1] }, { d: "6", op: "×", ul: true }, { d: "2", cls: "result" }]), "עכשיו ארבע כפול שש זה עשרים וארבע, ועוד הארבע שזכרנו זה עשרים ושמונה."),
        S(vgrid(4, [{ d: "4 ", cls: "carry-mark" }, { d: "47" }, { d: "6", op: "×", ul: true }, { d: "282", cls: "result", hl: [1, 2] }]), "כותבים עשרים ושמונה. התשובה: מאתיים שמונים ושתיים."),
      ],
    },
    {
      id: "v-mul2", title: "כפל במספר דו-ספרתי", scenes: [
        S(vgrid(5, [{ d: "23" }, { d: "14", op: "×", ul: true }]), "עשרים ושלוש כפול ארבע עשרה. כופלים בכל ספרה בנפרד."),
        S(vgrid(5, [{ d: "23" }, { d: "14", op: "×", ul: true, hl: [0] }, { d: "92", cls: "partial pop" }]), "קודם כפול ארבע: עשרים ושלוש כפול ארבע זה תשעים ושתיים."),
        S(vgrid(5, [{ d: "23" }, { d: "14", op: "×", ul: true, hl: [1] }, { d: "92", cls: "partial" }, { d: "230", cls: "partial pop", op: "+", ul: true }]), "אחר כך כפול עשר, כי האחד הוא עשרת. כותבים אפס בצד ימין, ואז עשרים ושלוש. יוצא מאתיים ושלושים."),
        S(vgrid(5, [{ d: "23" }, { d: "14", op: "×", ul: true }, { d: "92", cls: "partial" }, { d: "230", cls: "partial", op: "+", ul: true }, { d: "322", cls: "result pop" }]), "מחברים את שתי השורות: תשעים ושתיים ועוד מאתיים ושלושים זה שלוש מאות עשרים ושתיים."),
      ],
    },
    {
      id: "v-div", title: "חילוק ארוך", scenes: [
        S(ldiv(4, 156, "   "), "מחלקים מאה חמישים ושש בארבע. התשובה נכתבת למעלה, ומתחילים משמאל."),
        S(ldiv(4, 156, "   ", [], [0]), "אחד קטן מארבע, אז לוקחים שתי ספרות: חמש עשרה."),
        S(ldiv(4, 156, " 3 ", [], [0, 1]), "כמה פעמים ארבע נכנס בחמש עשרה? שלוש פעמים. כותבים שלוש מעל החמש."),
        S(ldiv(4, 156, " 3 ", [{ d: 12, end: 1, op: "−", ul: true, cls: "partial" }]), "שלוש כפול ארבע זה שתים עשרה. כותבים מתחת ומחסרים."),
        S(ldiv(4, 156, " 3 ", [{ d: 12, end: 1, op: "−", ul: true, cls: "partial" }, { d: 36, end: 2, down: true }]), "חמש עשרה פחות שתים עשרה זה שלוש. מורידים את השש, ויש לנו שלושים ושש."),
        S(ldiv(4, 156, " 39", [{ d: 12, end: 1, op: "−", ul: true, cls: "partial" }, { d: 36, end: 2 }]), "כמה פעמים ארבע נכנס בשלושים ושש? תשע פעמים. כותבים תשע למעלה."),
        S(ldiv(4, 156, " 39", [{ d: 12, end: 1, op: "−", ul: true, cls: "partial" }, { d: 36, end: 2 }, { d: 36, end: 2, op: "−", ul: true, cls: "partial" }, { d: 0, end: 2, cls: "result" }]), "תשע כפול ארבע זה שלושים ושש. מחסרים ונשאר אפס, אז אין שארית. התשובה: שלושים ותשע."),
        S(eq("39 × 4 = 156 ✔️"), "בדיקה: שלושים ותשע כפול ארבע זה מאה חמישים ושש. בדיוק!"),
      ],
    },
  ],

  order: [
    {
      id: "order", title: "סדר פעולות חשבון", scenes: [
        S(note("<b>1.</b> סוגריים &nbsp; <b>2.</b> כפל וחילוק &nbsp; <b>3.</b> חיבור וחיסור"), "בתרגיל עם כמה פעולות יש סדר קבוע: קודם סוגריים, אחר כך כפל וחילוק, ובסוף חיבור וחיסור."),
        S(eq("2 + [[3 × 4]]"), "בתרגיל שתיים ועוד שלוש כפול ארבע, הכפל קודם, גם אם הוא מופיע אחרי החיבור."),
        S(eq("2 + [[12]]"), "שלוש כפול ארבע זה שתים עשרה. עכשיו נשאר שתיים ועוד שתים עשרה."),
        S(eq("2 + 3 × 4 = [[14]]"), "התשובה: ארבע עשרה. ולא עשרים!"),
        S(eq("[[(2 + 3)]] × 4"), "אבל כשיש סוגריים, מה שבתוך הסוגריים קודם לכל."),
        S(eq("[[5]] × 4 = 20"), "שתיים ועוד שלוש זה חמש, וחמש כפול ארבע זה עשרים."),
        S(eq("20 − 8 + 3 = [[15]]"), "וכשיש רק חיבור וחיסור, מחשבים לפי הסדר משמאל לימין: עשרים פחות שמונה זה שתים עשרה, ועוד שלוש זה חמש עשרה."),
      ],
    },
  ],

  word: [
    {
      id: "word", title: "איך פותרים בעיה מילולית", scenes: [
        S(note("<b>לנועה היו 25 ₪. היא קנתה 3 מחברות, כל אחת ב-6 ₪. כמה כסף נשאר לה?</b>"), "בואו נפתור בעיה מילולית. קוראים את כל הבעיה לאט."),
        S(note("מה שואלים? <span class='hl'>כמה כסף נשאר</span>"), "קודם מבינים מה שואלים: כמה כסף נשאר לנועה."),
        S(note("מה יודעים? <span class='hl'>25 ₪</span> · <span class='hl'>3 מחברות</span> · <span class='hl'>6 ₪ כל אחת</span>"), "אחר כך מוצאים מה יודעים: היו לה עשרים וחמישה שקלים, והיא קנתה שלוש מחברות, כל אחת בשישה שקלים."),
        S(eq("3 × 6 = [[18]]"), "שלב ראשון: כמה עלו המחברות? שלוש כפול שש זה שמונה עשרה שקלים."),
        S(eq("25 − 18 = [[7]]"), "שלב שני: כמה נשאר? עשרים וחמש פחות שמונה עשרה זה שבעה שקלים."),
        S(note("✔️ נשארו לנועה <b>7 ₪</b>"), "ובסוף בודקים שהתשובה הגיונית: שבעה שקלים זה פחות מעשרים וחמש. מצוין!"),
      ],
    },
  ],

  geo: [
    {
      id: "polygons", title: "מצולעים", scenes: [
        S(`<div class="l-shapes">${[3, 4, 5].map((n) => regularPolygonSVG(n)).join("")}</div>`, "מצולע הוא צורה סגורה עם צלעות ישרות. הנקודות האדומות הן הקודקודים."),
        S(`<div class="l-shapes">${regularPolygonSVG(3)}${regularPolygonSVG(4)}</div>` + note("משולש: 3 צלעות · מרובע: 4 צלעות"), "למשולש יש שלוש צלעות ושלושה קודקודים. למרובע יש ארבע."),
        S(`<div class="l-shapes">${regularPolygonSVG(5)}${regularPolygonSVG(6)}</div>` + note("מחומש: 5 · משושה: 6"), "למחומש יש חמש צלעות, ולמשושה יש שש."),
        S(`<div class="l-shapes">${regularPolygonSVG(7)}${regularPolygonSVG(8)}</div>` + note("משובע: 7 · מתומן: 8"), "למשובע יש שבע, ולמתומן יש שמונה. השם של המצולע מספר כמה צלעות יש לו."),
      ],
    },
    {
      id: "perimeter", title: "היקף", scenes: [
        S(rectSVG(5, 3, { labels: [5, 3, 5, 3] }), "היקף זה האורך של כל הקו מסביב לצורה, כמו גדר מסביב לגינה."),
        S(rectSVG(5, 3, { labels: [5, 3, 5, 3] }) + eq("5 + 3 + 5 + 3 = [[16]]"), "כדי למצוא היקף, מחברים את כל הצלעות: חמש ועוד שלוש ועוד חמש ועוד שלוש זה שש עשרה סנטימטר."),
        S(rectSVG(4, 4, { labels: [4, 4, 4, 4] }) + eq("4 × 4 = [[16]]"), "בריבוע כל הצלעות שוות, אז אפשר לכפול: אורך הצלע כפול ארבע."),
      ],
    },
    {
      id: "area", title: "שטח", scenes: [
        S(rectSVG(4, 3, { labels: [], grid: true }), "שטח זה כמה מקום יש בתוך הצורה. סופרים כמה משבצות יש בפנים."),
        S(rectSVG(4, 3, { labels: [4, 3], grid: true }) + eq("4 × 3 = [[12]]"), "יש שלוש שורות של ארבע משבצות. במקום לספור, כופלים: ארבע כפול שלוש זה שתים עשרה."),
        S(note("<b>שטח מלבן = אורך × רוחב</b>"), "אז שטח של מלבן הוא אורך כפול רוחב. מודדים אותו בסנטימטר רבוע."),
        S(triangleSVG([[0, 0], [4, 0], [0, 3]], { sides: [4, null, 3], rightAt: 0 }) + eq("4 × 3 ÷ 2 = [[6]]"), "משולש ישר-זווית הוא חצי ממלבן. אז השטח שלו הוא ארבע כפול שלוש, חלקי שתיים: שש."),
      ],
    },
    {
      id: "angles", title: "זוויות", scenes: [
        S(`<div class="l-shapes">${angleSVG(45)}${angleSVG(90)}</div>` + note("חדה: פחות מ-90° · ישרה: 90°"), "זווית חדה קטנה מתשעים מעלות. זווית ישרה היא בדיוק תשעים, כמו פינה של דף."),
        S(`<div class="l-shapes">${angleSVG(135)}${angleSVG(180)}</div>` + note("קהה: בין 90° ל-180° · שטוחה: 180°"), "זווית קהה גדולה מתשעים וקטנה ממאה שמונים. זווית שטוחה היא קו ישר, מאה שמונים מעלות."),
        S(triangleSVG(triangleFromAngles(60, 70), { angles: ["60°", "70°", "?"] }), "סכום הזוויות בכל משולש הוא תמיד מאה שמונים מעלות."),
        S(triangleSVG(triangleFromAngles(60, 70), { angles: ["60°", "70°", "50°"] }) + eq("180 − 60 − 70 = [[50]]"), "אז אם יודעים שתי זוויות, מורידים אותן ממאה שמונים: יוצא חמישים מעלות. ובמרובע, הסכום הוא שלוש מאות שישים."),
      ],
    },
  ],

  frac: [
    {
      id: "what-frac", title: "מה זה שבר?", scenes: [
        S(fracBar(0, 4), "שבר הוא חלק משלם. הנה פס שחילקנו לארבעה חלקים שווים."),
        S(fracBar(3, 4) + `<div class="l-eq">${frac(3, 4)}</div>`, "צבענו שלושה חלקים. זה שלושה רבעים."),
        S(`<div class="l-eq">${frac('<span class="hl">3</span>', 4)}</div>` + note("המונה: כמה חלקים לקחנו"), "המספר למעלה נקרא מונה. הוא אומר כמה חלקים לקחנו."),
        S(`<div class="l-eq">${frac(3, '<span class="hl">4</span>')}</div>` + note("המכנה: לכמה חלקים חילקנו"), "המספר למטה נקרא מכנה. הוא אומר לכמה חלקים שווים חילקנו את השלם."),
      ],
    },
    {
      id: "frac-of", title: "שבר מכמות", scenes: [
        S(note(`כמה זה ${frac(3, 4)} מ-<bdi>20</bdi>?`), "כמה זה שלושה רבעים מעשרים?"),
        S(`<div class="l-eq" dir="ltr">20 ÷ 4 = <span class="hl">5</span></div>` + fracBar(1, 4), "קודם מוצאים רבע אחד: מחלקים עשרים לארבעה חלקים. כל חלק הוא חמש."),
        S(`<div class="l-eq" dir="ltr">5 × 3 = <span class="hl">15</span></div>` + fracBar(3, 4), "אנחנו רוצים שלושה חלקים: חמש כפול שלוש זה חמש עשרה."),
        S(note(`${frac(3, 4)} מ-<bdi>20</bdi> זה <span class="hl">15</span>`), "אז שלושה רבעים מעשרים זה חמש עשרה. מחלקים במכנה, וכופלים במונה."),
      ],
    },
    {
      id: "equal-frac", title: "שברים שקולים והשוואה", scenes: [
        S(fracBar(1, 2) + fracBar(2, 4, "#38bdf8") + fracBar(4, 8, "#f59e0b"), "תסתכלו על שלושת הפסים. בכולם צבוע אותו חלק בדיוק: חצי."),
        S(`<div class="l-eq" dir="ltr">${frac(1, 2)} = ${frac(2, 4)} = ${frac(4, 8)}</div>`, "אז חצי, שני רבעים וארבע שמיניות הם שברים שקולים. הם שווים."),
        S(`<div class="l-eq" dir="ltr">${frac("1 × 2", "2 × 2")} = ${frac(2, 4)}</div>`, "כדי לקבל שבר שקול, כופלים את המונה ואת המכנה באותו מספר."),
        S(fracBar(3, 8) + fracBar(5, 8, "#38bdf8") + note(`${frac(5, 8)} גדול מ-${frac(3, 8)}`), "כשהמכנה שווה, משווים את המונים: חמש שמיניות גדול משלוש שמיניות."),
      ],
    },
  ],
};

export const lessonsFor = (mode) => LESSONS[mode] || [];

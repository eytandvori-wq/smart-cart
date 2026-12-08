// Geometry: polygons, perimeter, area, angles, kinds of triangles and quadrilaterals.
// Shapes are drawn as inline SVG strings (pure functions, tested in Node).

import { randInt } from "./curriculum.js";

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const shuffle = (rng, arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

export const POLYGON_NAMES = { 3: "משולש", 4: "מרובע", 5: "מחומש", 6: "משושה", 7: "משובע", 8: "מתומן", 10: "מעושר" };

// ---------------------------------------------------------------- drawing

const W = 260, H = 200, PAD = 34;
const STROKE = `fill="#ede9fe" stroke="#4c1d95" stroke-width="3" stroke-linejoin="round"`;

/** Scale points (math coordinates, y up) into the SVG box. */
function fit(points) {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const s = Math.min((W - 2 * PAD) / (maxX - minX || 1), (H - 2 * PAD) / (maxY - minY || 1));
  const ox = (W - s * (maxX - minX)) / 2, oy = (H - s * (maxY - minY)) / 2;
  return points.map(([x, y]) => [ox + (x - minX) * s, H - (oy + (y - minY) * s)]);
}

const svg = (body, label = "") =>
  `<svg class="shape" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg" direction="ltr">${body}</svg>`;
const poly = (pts) => `<polygon points="${pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")}" ${STROKE}/>`;
const txt = (x, y, s, cls = "lbl") => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="${cls}" text-anchor="middle" dominant-baseline="middle">${s}</text>`;

/** Label on the outside of each side (labels[i] is for side i → i+1; null = no label). */
function sideLabels(pts, labels) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return labels.map((l, i) => {
    if (l === null || l === undefined) return "";
    const [a, b] = [pts[i], pts[(i + 1) % pts.length]];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const dx = mx - cx, dy = my - cy, d = Math.hypot(dx, dy) || 1;
    return txt(mx + (dx / d) * 16, my + (dy / d) * 16, l);
  }).join("");
}

/** Angle labels just inside each vertex. */
function angleLabels(pts, labels) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return labels.map((l, i) => {
    if (l === null || l === undefined) return "";
    const [x, y] = pts[i];
    const dx = cx - x, dy = cy - y, d = Math.hypot(dx, dy) || 1;
    return txt(x + (dx / d) * 30, y + (dy / d) * 30, l, "lbl ang");
  }).join("");
}

export function regularPolygonSVG(n, labels = []) {
  const pts = fit(Array.from({ length: n }, (_, i) => {
    const t = Math.PI / 2 + (2 * Math.PI * i) / n + (n % 2 ? 0 : Math.PI / n);
    return [Math.cos(t), Math.sin(t)];
  }));
  return svg(poly(pts) + sideLabels(pts, labels) + pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="#be185d"/>`).join(""), POLYGON_NAMES[n] || "מצולע");
}

export function rectSVG(w, h, { labels = [w, h, null, null], grid = false } = {}) {
  const pts = fit([[0, 0], [w, 0], [w, h], [0, h]]);
  let body = poly(pts);
  if (grid) {
    const [x0, y0] = pts[3], [x1, y1] = pts[1]; // top-left, bottom-right in SVG
    const sx = (x1 - x0) / w, sy = (y1 - y0) / h;
    for (let i = 1; i < w; i++) body += `<line x1="${(x0 + i * sx).toFixed(1)}" y1="${y0.toFixed(1)}" x2="${(x0 + i * sx).toFixed(1)}" y2="${y1.toFixed(1)}" stroke="#a78bfa" stroke-width="1.5"/>`;
    for (let j = 1; j < h; j++) body += `<line x1="${x0.toFixed(1)}" y1="${(y0 + j * sy).toFixed(1)}" x2="${x1.toFixed(1)}" y2="${(y0 + j * sy).toFixed(1)}" stroke="#a78bfa" stroke-width="1.5"/>`;
  }
  return svg(body + sideLabels(pts, labels), "מלבן");
}

/** Triangle from its three sides a=|AB|, b=|BC|, c=|CA|. */
export function triangleFromSides(ab, bc, ca) {
  const x = (ab * ab + ca * ca - bc * bc) / (2 * ab);
  const y = Math.sqrt(Math.max(0, ca * ca - x * x));
  return [[0, 0], [ab, 0], [x, y]];
}

/** Triangle from the angles at A and B (degrees). */
export function triangleFromAngles(A, B) {
  const r = Math.PI / 180, C = 180 - A - B;
  const ca = Math.sin(B * r) / Math.sin(C * r); // with AB = 1
  return [[0, 0], [1, 0], [ca * Math.cos(A * r), ca * Math.sin(A * r)]];
}

export function triangleSVG(points, { sides = [], angles = [], rightAt = -1 } = {}) {
  const pts = fit(points);
  let mark = "";
  if (rightAt >= 0) {
    const p = pts[rightAt], a = pts[(rightAt + 1) % 3], b = pts[(rightAt + 2) % 3];
    const u = (q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / d * 14, (q[1] - p[1]) / d * 14]; };
    const [ua, ub] = [u(a), u(b)];
    mark = `<polyline points="${p[0] + ua[0]},${p[1] + ua[1]} ${p[0] + ua[0] + ub[0]},${p[1] + ua[1] + ub[1]} ${p[0] + ub[0]},${p[1] + ub[1]}" fill="none" stroke="#4c1d95" stroke-width="2"/>`;
  }
  return svg(poly(pts) + mark + sideLabels(pts, sides) + angleLabels(pts, angles), "משולש");
}

export function lShapeSVG(W1, H1, W2, H2) {
  // big W1×H1 rectangle with a W2×H2 corner cut out of the top-right
  const pts = fit([[0, 0], [W1, 0], [W1, H1 - H2], [W1 - W2, H1 - H2], [W1 - W2, H1], [0, H1]]);
  const labels = [W1, H1 - H2, W2, H2, W1 - W2, H1];
  return svg(poly(pts) + sideLabels(pts, labels), "צורה מורכבת");
}

export function angleSVG(deg) {
  const r = Math.PI / 180, len = 120;
  const o = [W / 2 - (deg > 120 ? 0 : 50), H - 40];
  const p1 = [o[0] + len, o[1]], p2 = [o[0] + len * Math.cos(deg * r), o[1] - len * Math.sin(deg * r)];
  const arc = deg === 90
    ? `<polyline points="${o[0] + 20},${o[1]} ${o[0] + 20},${o[1] - 20} ${o[0]},${o[1] - 20}" fill="none" stroke="#be185d" stroke-width="2"/>`
    : `<path d="M ${o[0] + 28} ${o[1]} A 28 28 0 ${deg > 180 ? 1 : 0} 0 ${(o[0] + 28 * Math.cos(deg * r)).toFixed(1)} ${(o[1] - 28 * Math.sin(deg * r)).toFixed(1)}" fill="none" stroke="#be185d" stroke-width="2"/>`;
  return svg(`<line x1="${o[0]}" y1="${o[1]}" x2="${p1[0]}" y2="${p1[1]}" stroke="#4c1d95" stroke-width="4" stroke-linecap="round"/><line x1="${o[0]}" y1="${o[1]}" x2="${p2[0].toFixed(1)}" y2="${p2[1].toFixed(1)}" stroke="#4c1d95" stroke-width="4" stroke-linecap="round"/>${arc}`, "זווית");
}

// ---------------------------------------------------------------- questions

const num = (text, answer, explain, extra = {}) => ({ text, answer, explain, ...extra });
const choice = (text, options, correct, explain, extra = {}) => ({ text, choices: options, answerIndex: options.indexOf(correct), explain, ...extra });
const UNIT = `<span class="unit">ס״מ</span>`;

function nameChoices(rng, n) {
  const all = [3, 4, 5, 6, 7, 8].filter((k) => k !== n);
  return shuffle(rng, [POLYGON_NAMES[n], ...shuffle(rng, all).slice(0, 3).map((k) => POLYGON_NAMES[k])]);
}

const Q = {
  countSides: (r, S) => {
    const n = randInt(r, 3, S.maxN); const what = pick(r, ["צלעות", "קודקודים"]);
    return num(`כמה ${what} יש לצורה?`, n, `<p>ל${POLYGON_NAMES[n]} יש <bdi>${n}</bdi> צלעות ו-<bdi>${n}</bdi> קודקודים. במצולע, מספר הצלעות שווה למספר הקודקודים.</p>`, { svg: regularPolygonSVG(n) });
  },
  nameShape: (r, S) => {
    const n = randInt(r, 3, S.maxN);
    return choice("איך קוראים לצורה?", nameChoices(r, n), POLYGON_NAMES[n], `<p>לצורה יש <bdi>${n}</bdi> צלעות, ולכן היא <b>${POLYGON_NAMES[n]}</b>.</p>`, { svg: regularPolygonSVG(n) });
  },
  sidesFromName: (r) => {
    const n = pick(r, [5, 6, 7, 8, 10]);
    return num(`כמה צלעות יש ל<b>${POLYGON_NAMES[n]}</b>?`, n, `<p>ל${POLYGON_NAMES[n]} יש <bdi>${n}</bdi> צלעות.</p>`);
  },
  diagonalsFromVertex: (r) => {
    const n = randInt(r, 4, 8);
    return num(`כמה אלכסונים אפשר לצייר מקודקוד אחד של ${POLYGON_NAMES[n]}?`, n - 3, `<p>מקודקוד אחד מותחים אלכסון לכל קודקוד אחר, חוץ מהקודקוד עצמו ומשני השכנים שלו: <bdi>${n} − 3 = ${n - 3}</bdi>.</p>`, { svg: regularPolygonSVG(n) });
  },
  diagonalsTotal: (r) => {
    const n = randInt(r, 4, 8), d = (n * (n - 3)) / 2;
    return num(`כמה אלכסונים יש בסך הכול ב${POLYGON_NAMES[n]}?`, d, `<p>מכל קודקוד יוצאים <bdi>${n - 3}</bdi> אלכסונים, וכל אלכסון נספר פעמיים: <bdi>${n} × ${n - 3} ÷ 2 = ${d}</bdi>.</p>`, { svg: regularPolygonSVG(n) });
  },
  perimSquare: (r, S) => {
    const s = randInt(r, 2, S.max);
    return num(`מה ההיקף של הריבוע?`, 4 * s, `<p>לריבוע 4 צלעות שוות: <bdi>${s} × 4 = ${4 * s}</bdi> ס״מ.</p>`, { svg: rectSVG(s, s, { labels: [s, null, null, null] }), unit: UNIT });
  },
  perimRect: (r, S) => {
    let w = randInt(r, 2, S.max), h = randInt(r, 2, S.max); if (w === h) w++;
    return num(`מה ההיקף של המלבן?`, 2 * (w + h), `<p>מחברים את כל הצלעות: <bdi>${w} + ${h} + ${w} + ${h} = ${2 * (w + h)}</bdi> ס״מ.</p>`, { svg: rectSVG(w, h), unit: UNIT });
  },
  perimTriangle: (r, S) => {
    let a, b, c;
    do { a = randInt(r, 3, S.max); b = randInt(r, 3, S.max); c = randInt(r, 3, S.max); } while (a + b <= c || a + c <= b || b + c <= a);
    return num(`מה ההיקף של המשולש?`, a + b + c, `<p><bdi>${a} + ${b} + ${c} = ${a + b + c}</bdi> ס״מ.</p>`, { svg: triangleSVG(triangleFromSides(a, b, c), { sides: [a, b, c] }), unit: UNIT });
  },
  perimRegular: (r, S) => {
    const n = randInt(r, 5, 8), s = randInt(r, 2, S.max);
    return num(`כל הצלעות של ה${POLYGON_NAMES[n]} שוות, ואורך כל צלע <bdi>${s}</bdi> ס״מ. מה ההיקף?`, n * s, `<p>ל${POLYGON_NAMES[n]} יש <bdi>${n}</bdi> צלעות: <bdi>${n} × ${s} = ${n * s}</bdi> ס״מ.</p>`, { svg: regularPolygonSVG(n, [s]), unit: UNIT });
  },
  squareSideFromPerim: (r, S) => {
    const s = randInt(r, 2, S.max);
    return num(`היקף הריבוע הוא <bdi>${4 * s}</bdi> ס״מ. מה אורך הצלע?`, s, `<p>לריבוע 4 צלעות שוות: <bdi>${4 * s} ÷ 4 = ${s}</bdi> ס״מ.</p>`, { svg: rectSVG(4, 4, { labels: ["?", null, null, null] }), unit: UNIT });
  },
  rectSideFromPerim: (r, S) => {
    let w = randInt(r, 2, S.max), h = randInt(r, 2, S.max); if (w === h) w++;
    const P = 2 * (w + h);
    return num(`היקף המלבן הוא <bdi>${P}</bdi> ס״מ. מה אורך הצלע החסרה?`, h, `<p>חצי היקף: <bdi>${P} ÷ 2 = ${w + h}</bdi>, ואז <bdi>${w + h} − ${w} = ${h}</bdi> ס״מ.</p>`, { svg: rectSVG(w, h, { labels: [w, "?", null, null] }), unit: UNIT });
  },
  countSquares: (r, S) => {
    const w = randInt(r, 2, Math.min(S.max, 6)), h = randInt(r, 2, 5);
    return num(`כמה משבצות יש במלבן?`, w * h, `<p><bdi>${h}</bdi> שורות של <bdi>${w}</bdi> משבצות: <bdi>${h} × ${w} = ${w * h}</bdi>.</p>`, { svg: rectSVG(w, h, { labels: [], grid: true }) });
  },
  areaRect: (r, S) => {
    let w = randInt(r, 2, S.max), h = randInt(r, 2, S.max); if (w === h) w++;
    return num(`מה השטח של המלבן? (בסמ״ר)`, w * h, `<p>שטח מלבן = אורך × רוחב: <bdi>${w} × ${h} = ${w * h}</bdi> סמ״ר.</p>`, { svg: rectSVG(w, h), unit: `<span class="unit">סמ״ר</span>` });
  },
  areaSquare: (r, S) => {
    const s = randInt(r, 2, S.max);
    return num(`מה השטח של הריבוע? (בסמ״ר)`, s * s, `<p>שטח ריבוע = צלע × צלע: <bdi>${s} × ${s} = ${s * s}</bdi> סמ״ר.</p>`, { svg: rectSVG(s, s, { labels: [s, null, null, null] }), unit: `<span class="unit">סמ״ר</span>` });
  },
  areaRightTriangle: (r, S) => {
    let a, b; do { a = randInt(r, 2, S.max); b = randInt(r, 2, S.max); } while ((a * b) % 2);
    return num(`מה השטח של המשולש ישר-הזווית? (בסמ״ר)`, (a * b) / 2, `<p>משולש ישר-זווית הוא חצי מלבן: <bdi>${a} × ${b} ÷ 2 = ${(a * b) / 2}</bdi> סמ״ר.</p>`, { svg: triangleSVG([[0, 0], [a, 0], [0, b]], { sides: [a, null, b], rightAt: 0 }), unit: `<span class="unit">סמ״ר</span>` });
  },
  rectSideFromArea: (r, S) => {
    const w = randInt(r, 2, S.max), h = randInt(r, 2, S.max);
    return num(`שטח המלבן הוא <bdi>${w * h}</bdi> סמ״ר. מה אורך הצלע החסרה?`, h, `<p>אורך × רוחב = שטח, ולכן <bdi>${w * h} ÷ ${w} = ${h}</bdi> ס״מ.</p>`, { svg: rectSVG(w, Math.max(2, h), { labels: [w, "?", null, null] }), unit: UNIT });
  },
  areaL: (r, S) => {
    const W1 = randInt(r, 5, S.max + 2), H1 = randInt(r, 5, S.max + 2), W2 = randInt(r, 2, W1 - 2), H2 = randInt(r, 2, H1 - 2);
    const A = W1 * H1 - W2 * H2;
    return num(`מה השטח של הצורה? (בסמ״ר)`, A, `<p>מלבן גדול פחות החלק החסר: <bdi>${W1} × ${H1} − ${W2} × ${H2} = ${W1 * H1} − ${W2 * H2} = ${A}</bdi> סמ״ר.</p>`, { svg: lShapeSVG(W1, H1, W2, H2), unit: `<span class="unit">סמ״ר</span>` });
  },
  triangleAngle: (r) => {
    let A, B; do { A = randInt(r, 3, 12) * 5; B = randInt(r, 3, 12) * 5; } while (A + B >= 160);
    const C = 180 - A - B;
    return num(`מה גודל הזווית החסרה?`, C, `<p>סכום הזוויות במשולש הוא <bdi>180°</bdi>: <bdi>180 − ${A} − ${B} = ${C}</bdi>°.</p>`, { svg: triangleSVG(triangleFromAngles(A, B), { angles: [`${A}°`, `${B}°`, "?"] }), unit: `<span class="unit">°</span>` });
  },
  rightTriangleAngle: (r) => {
    const A = randInt(r, 4, 14) * 5, B = 90 - A;
    return num(`במשולש ישר-זווית, זווית אחת היא <bdi>${A}°</bdi>. מה גודל הזווית החדה השנייה?`, B, `<p>זווית ישרה היא <bdi>90°</bdi>, וסכום הזוויות <bdi>180°</bdi>: <bdi>180 − 90 − ${A} = ${B}</bdi>°.</p>`, { svg: triangleSVG(triangleFromAngles(90, A), { angles: ["", `${A}°`, "?"], rightAt: 0 }), unit: `<span class="unit">°</span>` });
  },
  quadAngle: (r) => {
    let a, b, c; do { a = randInt(r, 12, 26) * 5; b = randInt(r, 12, 26) * 5; c = randInt(r, 12, 26) * 5; } while (360 - a - b - c < 50 || 360 - a - b - c > 150);
    const d = 360 - a - b - c;
    return num(`במרובע יש זוויות של <bdi>${a}°</bdi>, <bdi>${b}°</bdi> ו-<bdi>${c}°</bdi>. מה גודל הזווית הרביעית?`, d, `<p>סכום הזוויות במרובע הוא <bdi>360°</bdi>: <bdi>360 − ${a} − ${b} − ${c} = ${d}</bdi>°.</p>`, { unit: `<span class="unit">°</span>` });
  },
  angleSum: (r) => {
    const n = randInt(r, 5, 8), s = (n - 2) * 180;
    return num(`מה סכום הזוויות ב${POLYGON_NAMES[n]}?`, s, `<p>מחלקים את ה${POLYGON_NAMES[n]} ל-<bdi>${n - 2}</bdi> משולשים מקודקוד אחד: <bdi>${n - 2} × 180 = ${s}</bdi>°.</p>`, { svg: regularPolygonSVG(n), unit: `<span class="unit">°</span>` });
  },
  angleType: (r) => {
    const deg = pick(r, [randInt(r, 3, 17) * 5, 90, randInt(r, 19, 34) * 5, 180]);
    const kind = deg < 90 ? "חדה" : deg === 90 ? "ישרה" : deg < 180 ? "קהה" : "שטוחה";
    return choice(`איזו זווית זו? (<bdi>${deg}°</bdi>)`, ["חדה", "ישרה", "קהה", "שטוחה"], kind, `<p>חדה: פחות מ-90°. ישרה: בדיוק 90°. קהה: בין 90° ל-180°. שטוחה: 180°. לכן <bdi>${deg}°</bdi> היא זווית <b>${kind}</b>.</p>`, { svg: angleSVG(deg) });
  },
  triangleBySides: (r) => {
    const t = pick(r, ["eq", "iso", "sca"]);
    const s = randInt(r, 4, 9);
    const [a, b, c] = t === "eq" ? [s, s, s] : t === "iso" ? [s, s, s + pick(r, [-2, 2, 3])] : [s, s + 2, s + 3];
    const name = { eq: "שווה צלעות", iso: "שווה שוקיים", sca: "שונה צלעות" }[t];
    return choice("איזה משולש זה?", ["שווה צלעות", "שווה שוקיים", "שונה צלעות"], name, `<p>שווה צלעות: 3 צלעות שוות. שווה שוקיים: 2 צלעות שוות. שונה צלעות: כל הצלעות שונות. כאן הצלעות <bdi>${a}, ${b}, ${c}</bdi>, ולכן הוא <b>${name}</b>.</p>`, { svg: triangleSVG(triangleFromSides(c, a, b), { sides: [c, a, b] }) });
  },
  triangleByAngles: (r) => {
    const t = pick(r, ["acute", "right", "obtuse"]);
    let A, B;
    if (t === "right") { A = 90; B = randInt(r, 6, 12) * 5; }
    else if (t === "obtuse") { A = randInt(r, 20, 26) * 5; B = randInt(r, 4, Math.min(10, Math.floor((170 - A) / 5))) * 5; }
    else { do { A = randInt(r, 10, 17) * 5; B = randInt(r, 10, 17) * 5; } while (180 - A - B >= 90 || 180 - A - B <= 20); }
    const C = 180 - A - B, name = { acute: "חד-זווית", right: "ישר-זווית", obtuse: "קהה-זווית" }[t];
    return choice("איזה משולש זה?", ["חד-זווית", "ישר-זווית", "קהה-זווית"], name, `<p>הזוויות: <bdi>${A}°, ${B}°, ${C}°</bdi>. ${t === "right" ? "יש זווית ישרה" : t === "obtuse" ? "יש זווית קהה (יותר מ-90°)" : "כל הזוויות חדות"}, ולכן הוא <b>${name}</b>.</p>`, { svg: triangleSVG(triangleFromAngles(A, B), { angles: [`${A}°`, `${B}°`, `${C}°`], rightAt: t === "right" ? 0 : -1 }) });
  },
  quadKind: (r) => {
    const all = {
      "ריבוע": "כל 4 הצלעות שוות, וכל הזוויות ישרות.",
      "מלבן": "הצלעות הנגדיות שוות ומקבילות, כל הזוויות ישרות, אבל לא כל הצלעות שוות.",
      "מעוין": "כל 4 הצלעות שוות, אבל הזוויות לא ישרות.",
      "מקבילית": "שני זוגות של צלעות נגדיות מקבילות ושוות. הזוויות לא ישרות, ולא כל הצלעות שוות.",
      "טרפז": "רק זוג אחד של צלעות מקבילות.",
    };
    const name = pick(r, Object.keys(all));
    return choice(`<b>${all[name]}</b><br>איזה מרובע זה?`, Object.keys(all), name, `<p>זה <b>${name}</b>: ${all[name]}</p>`);
  },
};

export const GEO_STAGES = {
  young: [
    { name: "צלעות וקודקודים", questions: ["countSides"], S: { maxN: 6, max: 6 } },
    { name: "שמות של צורות", questions: ["countSides", "nameShape"], S: { maxN: 6, max: 6 } },
    { name: "סופרים משבצות", questions: ["countSquares", "nameShape"], S: { maxN: 8, max: 6 } },
    { name: "היקף של ריבוע ומלבן", questions: ["perimSquare", "perimRect", "countSquares"], S: { maxN: 8, max: 9 } },
    { name: "היקף של משולש ומצולע", questions: ["perimTriangle", "perimRegular", "perimRect", "nameShape"], S: { maxN: 8, max: 9 } },
    { name: "זוויות ושטח", questions: ["angleType", "areaRect", "squareSideFromPerim"], S: { maxN: 8, max: 9 } },
  ],
  older: [
    { name: "מצולעים", questions: ["nameShape", "sidesFromName", "diagonalsFromVertex", "countSides"], S: { maxN: 8, max: 10 } },
    { name: "היקף", questions: ["perimRect", "perimTriangle", "perimRegular", "squareSideFromPerim", "rectSideFromPerim"], S: { maxN: 8, max: 15 } },
    { name: "שטח", questions: ["areaRect", "areaSquare", "areaRightTriangle", "rectSideFromArea"], S: { maxN: 8, max: 12 } },
    { name: "זוויות", questions: ["angleType", "triangleAngle", "rightTriangleAngle", "quadAngle"], S: { maxN: 8, max: 12 } },
    { name: "סוגי משולשים ומרובעים", questions: ["triangleBySides", "triangleByAngles", "quadKind", "angleType"], S: { maxN: 8, max: 12 } },
    { name: "אתגר: שטחים מורכבים ואלכסונים", questions: ["areaL", "diagonalsTotal", "angleSum", "rectSideFromArea", "rectSideFromPerim"], S: { maxN: 8, max: 15 } },
  ],
};

export function makeGeoQuestion(stage, rng = Math.random, { avoid = new Set() } = {}) {
  for (let tries = 0; ; tries++) {
    const id = pick(rng, stage.questions);
    const g = Q[id](rng, stage.S);
    const key = id + "|" + g.text + "|" + (g.answer ?? g.answerIndex) + "|" + (g.svg || "").length;
    if (avoid.has(key) && tries < 10) continue;
    const isChoice = Array.isArray(g.choices);
    return {
      kind: "prompt",
      mode: "geo",
      key,
      base: 15,
      answer: isChoice ? g.choices[g.answerIndex] : g.answer,
      choices: g.choices,
      answerIndex: g.answerIndex,
      html: `${g.svg ? `<div class="shape-wrap">${g.svg}</div>` : ""}<p class="q-text">${g.text}</p>${isChoice ? "" : `<div class="answer-line">{{blank}} ${g.unit || ""}</div>`}${g.svg && !isChoice && /ס״מ|סמ״ר/.test(g.unit || "") ? `<p class="muted small">המידות בס״מ</p>` : ""}`,
      explain: g.explain,
    };
  }
}

export const GEO_QUESTIONS = Q;

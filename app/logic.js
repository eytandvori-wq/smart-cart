// Pure logic (no DOM, no network) — product search and splitting by store.

export function norm(s) {
  return (s || "")
    .toLowerCase()
    .replace(/["'״׳`]/g, "")
    .replace(/[^\p{L}\p{N}%.]+/gu, " ")
    .trim();
}

export class PriceDB {
  constructor(data) {
    this.updated = data.updated;
    this.chains = data.chains; // [{id,name,store}]
    this.items = data.items.map(([code, name, prices]) => ({ code, name, prices, n: norm(name) }));
    this.byCode = new Map(this.items.map((it) => [it.code, it]));
  }

  get(code) {
    return code ? this.byCode.get(String(code).replace(/^0+/, "")) || null : null;
  }

  /** Ranked search; every query word must appear in the product name. */
  search(query, limit = 8) {
    const words = norm(query).split(" ").filter((w) => w.length >= 1);
    if (!words.length) return [];
    const out = [];
    for (const it of this.items) {
      let ok = true, starts = 0;
      for (const w of words) {
        const i = it.n.indexOf(w);
        if (i < 0) { ok = false; break; }
        if (i === 0 || it.n[i - 1] === " ") starts++;
      }
      if (!ok) continue;
      const chains = it.prices.filter((p) => p != null).length;
      // word-start matches, then products sold in more chains, then shorter names
      const score = starts * 10 + chains * 3 - it.n.length / 20;
      out.push({ it, score });
    }
    out.sort((a, b) => b.score - a.score);
    return out.slice(0, limit).map((x) => x.it);
  }

  /** The product an item is priced by: its linked product, or a best guess. */
  resolve(item) {
    const linked = this.get(item.code);
    if (linked) return { product: linked, guess: false };
    const best = this.search(item.name, 1)[0];
    if (best && best.prices.filter((p) => p != null).length >= 2) return { product: best, guess: true };
    return { product: null, guess: false };
  }
}

/**
 * Split open items by the cheapest chain among `activeChains` (indexes).
 * Returns { groups: [{chain, items:[{item,product,price,guess}], total}], unpriced, single }
 * `single` compares buying the whole priced basket in one chain.
 */
export function splitByStore(db, items, activeChains) {
  const groups = new Map();
  const unpriced = [];
  const resolved = [];
  for (const item of items) {
    const { product, guess } = db.resolve(item);
    let best = null;
    if (product) {
      for (const c of activeChains) {
        const p = product.prices[c];
        if (p != null && (best == null || p < product.prices[best])) best = c;
      }
    }
    if (best == null) { unpriced.push(item); continue; }
    const qty = Number(item.qty) || 1;
    const price = product.prices[best] * qty;
    resolved.push({ item, product, qty });
    if (!groups.has(best)) groups.set(best, { chain: best, items: [], total: 0 });
    const g = groups.get(best);
    g.items.push({ item, product, price, guess });
    g.total += price;
  }
  const single = activeChains.map((c) => {
    let total = 0, missing = 0;
    for (const r of resolved) {
      const p = r.product.prices[c];
      if (p == null) missing++; else total += p * r.qty;
    }
    return { chain: c, total, missing };
  });
  const split = [...groups.values()].sort((a, b) => b.items.length - a.items.length);
  return { groups: split, unpriced, single, splitTotal: split.reduce((s, g) => s + g.total, 0) };
}

// ---------------------------------------------------------------- splitting a dictated/typed list
const NUMS = { "אחד": 1, "אחת": 1, "שני": 2, "שתי": 2, "שניים": 2, "שתיים": 2, "זוג": 2, "שלוש": 3, "שלושה": 3,
  "ארבע": 4, "ארבעה": 4, "חמש": 5, "חמישה": 5, "שש": 6, "שישה": 6, "שבע": 7, "שבעה": 7, "שמונה": 8, "תשע": 9, "תשעה": 9, "עשר": 10, "עשרה": 10 };
const FILLER = new Set(["וגם", "גם", "ועוד", "עוד", "אה", "אמ", "אממ", "וכו", "וכולי", "ו", "צריך", "צריכים", "לקנות", "תקנה", "תקני", "בבקשה", "את", "של", "חבילות", "חבילה", "יחידות"]);
// common multi-word products, so they stay together even without price data
const PHRASES = ["נייר טואלט", "נייר סופג", "נייר כסף", "נייר אפייה", "חלב סויה", "חלב שקדים", "שמנת מתוקה", "שמנת חמוצה",
  "גבינה צהובה", "גבינה לבנה", "גבינה בולגרית", "גבינה מגורדת", "שמן זית", "שמן קנולה", "רסק עגבניות", "לחם אחיד", "לחם מלא",
  "אבקת כביסה", "מרכך כביסה", "ג'ל כביסה", "נוזל כלים", "שקיות זבל", "חזה עוף", "עוף טחון", "בשר טחון", "שניצל עוף", "תפוחי אדמה",
  "פלפל אדום", "בצל ירוק", "כרוב סגול", "קפה שחור", "קפה נמס", "מים מינרלים", "סבון כלים", "משחת שיניים", "מברשת שיניים",
  "מגבונים לחים", "חיתולים", "קורנפלקס", "שוקו", "יוגורט", "קמח לבן", "סוכר חום", "אורז בסמטי", "טונה בשמן", "מעדן חלב", "ממרח שוקולד"]
  .map((p) => norm(p));

function qtyOf(w) {
  if (/^\d+$/.test(w)) return Number(w);
  return NUMS[w] ?? NUMS[w.replace(/^ו/, "")] ?? null;
}

/** Split free text like "חלב ביצים שתיים מעדנים וגם נייר טואלט" into [{name, qty}]. */
export function splitList(text, db = null, { chunksAreItems = false } = {}) {
  const out = [];
  // explicit separators (commas, new lines, pauses in speech) always win
  const chunks = text.split(/[,\n;،·]+/).map((c) => c.trim()).filter(Boolean);
  const isPhrase = (words) => {
    const p = words.join(" ");
    if (PHRASES.includes(p)) return true;
    if (!db) return false;
    const pp = " " + p + " ";
    let hits = 0;
    for (const it of db.items) if ((" " + it.n + " ").includes(pp) && ++hits >= 2) return true;
    return false;
  };
  for (const chunk of chunks) {
    let words = norm(chunk).split(" ").filter(Boolean);
    // "וביצים" -> "ביצים"
    words = words.map((w) => (w.length >= 4 && w.startsWith("ו") && !PHRASES.some((p) => p.split(" ").includes(w)) ? w.slice(1) : w));
    const items = [];
    let pendingQty = null;
    for (let i = 0; i < words.length;) {
      const q = qtyOf(words[i]);
      if (q != null) {
        const prev = items[items.length - 1];
        if (prev && !prev.qtySet) { prev.qty = q; prev.qtySet = true; } else pendingQty = q;
        i++; continue;
      }
      if (FILLER.has(words[i])) { i++; continue; }
      let len = 1;
      for (const k of [3, 2]) {
        if (i + k <= words.length && words.slice(i, i + k).every((w) => qtyOf(w) == null && !FILLER.has(w)) && isPhrase(words.slice(i, i + k))) { len = k; break; }
      }
      items.push({ name: words.slice(i, i + len).join(" "), qty: pendingQty ?? 1, qtySet: pendingQty != null });
      pendingQty = null;
      i += len;
    }
    // typed with commas: each chunk is one item even with spaces ("שוקולד נוטלה פרווה")
    if (chunksAreItems && items.length > 1) {
      const qty = items.find((x) => x.qtySet)?.qty ?? 1;
      out.push({ name: items.map((x) => x.name).join(" "), qty });
    } else out.push(...items);
  }
  return out.map(({ name, qty }) => ({ name, qty }));
}

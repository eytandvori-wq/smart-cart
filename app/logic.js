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

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut,
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, collection, doc, onSnapshot, addDoc, setDoc,
  updateDoc, deleteDoc, writeBatch, serverTimestamp, query, orderBy,
} from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { PriceDB, splitByStore, splitList } from "./logic.js";
import { imageToBase64, identifyProduct, matchReceipt, parseSpokenList } from "./ai.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n) => "₪" + n.toFixed(2);
const HOUSEHOLD = "home";

let user = null;
let items = [];
let prices = null; // PriceDB
let apiKey = "";
let tab = "list";
let unsub = [];

// ------------------------------------------------------------ views
function show(view) {
  document.querySelectorAll(".view").forEach((v) => (v.hidden = v.id !== "view-" + view));
  $("#tabs").hidden = !["list", "split", "settings"].includes(view);
  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === view));
}
document.querySelectorAll("#tabs button").forEach((b) =>
  b.addEventListener("click", () => { tab = b.dataset.tab; show(tab); render(); }));

function busy(text) {
  $("#busy").hidden = !text;
  $("#busy-text").textContent = text || "";
}
let toastTimer;
function toast(html, ms = 5000) {
  const t = $("#toast");
  t.innerHTML = html;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), ms);
  return t;
}
function dialog(html, onSubmit) {
  const dlg = $("#dlg");
  $("#dlg-body").innerHTML = html;
  dlg.onclose = () => {
    if (dlg.returnValue === "ok") onSubmit?.(new FormData($("#dlg-body")));
    else if (dlg.returnValue === "whole") onSubmit?.("whole");
  };
  dlg.returnValue = "";
  dlg.showModal();
}

// ------------------------------------------------------------ prices
async function loadPrices() {
  try {
    const r = await fetch("data/prices.json", { cache: "no-cache" });
    if (!r.ok) throw new Error(r.status);
    prices = new PriceDB(await r.json());
    const d = new Date(prices.updated);
    $("#prices-info").innerHTML =
      `עודכן ${d.toLocaleDateString("he-IL")} ${d.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })} · ` +
      `${prices.items.length.toLocaleString("he-IL")} מוצרים<br>` +
      prices.chains.map((c) => `${esc(c.name)}: ${esc(c.store)}`).join("<br>");
  } catch {
    prices = null;
    $("#prices-info").textContent = "קובץ המחירים עוד לא נוצר (הוא נבנה אוטומטית ב-GitHub פעם ביום).";
  }
  render();
}

function activeChains() {
  if (!prices) return [];
  let off = [];
  try { off = JSON.parse(localStorage.getItem("chainsOff") || "[]"); } catch {}
  return prices.chains.map((c, i) => (off.includes(c.id) ? -1 : i)).filter((i) => i >= 0);
}
function toggleChain(id) {
  let off = [];
  try { off = JSON.parse(localStorage.getItem("chainsOff") || "[]"); } catch {}
  off = off.includes(id) ? off.filter((x) => x !== id) : [...off, id];
  try { localStorage.setItem("chainsOff", JSON.stringify(off)); } catch {}
  render();
}

function cheapest(product) {
  let best = null;
  for (const i of activeChains()) {
    const p = product.prices[i];
    if (p != null && (best == null || p < product.prices[best])) best = i;
  }
  return best;
}

// ------------------------------------------------------------ firestore
let fs, auth;
const itemsCol = () => collection(fs, "households", HOUSEHOLD, "items");
const itemDoc = (id) => doc(fs, "households", HOUSEHOLD, "items", id);
const settingsDoc = () => doc(fs, "households", HOUSEHOLD, "meta", "settings");

function startData() {
  unsub.forEach((u) => u());
  unsub = [
    onSnapshot(query(itemsCol(), orderBy("createdAt")), (snap) => {
      items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      render();
    }, (e) => toast("אין הרשאה לרשימה. ודאו שהמייל שלכם מופיע ב-firestore.rules (" + esc(e.code) + ")", 10000)),
    onSnapshot(settingsDoc(), (snap) => {
      apiKey = snap.data()?.anthropicKey || "";
      $("#key-status").textContent = apiKey ? "✓ מפתח שמור" : "אין מפתח — צילום מוצרים וקבלות לא יעבוד";
    }, () => {}),
  ];
}

async function addItem(name, qty = 1, code = null) {
  name = name.trim();
  if (!name) return;
  await addDoc(itemsCol(), {
    name, qty: Number(qty) || 1, code: code || null,
    by: user.displayName || user.email, createdAt: serverTimestamp(),
  });
}

async function removeItem(it) {
  const { id, ...data } = it;
  await deleteDoc(itemDoc(id));
  const t = toast(`"${esc(it.name)}" נמחק <button>ביטול</button>`);
  t.querySelector("button").onclick = async () => { t.hidden = true; await setDoc(itemDoc(id), data); };
}

// ------------------------------------------------------------ render
function render() {
  if (!user) return;
  if (tab === "list") renderList();
  if (tab === "split") renderSplit();
}

function priceLine(it) {
  if (!prices) return "";
  const { product, guess } = prices.resolve(it);
  if (!product) return `<small class="muted">לא נמצא מוצר תואם · לחצו לשיוך</small>`;
  const b = cheapest(product);
  if (b == null) return `<small class="muted">${esc(product.name)}</small>`;
  return `<small class="${guess ? "muted" : ""}">${guess ? "~ " : ""}${esc(product.name)} · ` +
    `<b class="chain c${b}">${esc(prices.chains[b].name)} ${money(product.prices[b])}</b></small>`;
}

function renderList() {
  $("#empty").hidden = items.length > 0;
  $("#items").innerHTML = items.map((it) => `
    <li data-id="${esc(it.id)}">
      <button class="check" aria-label="נקנה"></button>
      <div class="body">
        <div>${esc(it.name)} ${it.qty > 1 ? `<span class="qty">×${it.qty}</span>` : ""}</div>
        ${priceLine(it)}
      </div>
    </li>`).join("");
  $("#items").querySelectorAll("li").forEach((li) => {
    const it = items.find((x) => x.id === li.dataset.id);
    li.querySelector(".check").onclick = (e) => { e.stopPropagation(); removeItem(it); };
    li.onclick = () => editItem(it);
  });
}

function renderSplit() {
  const el = $("#split");
  if (!prices) { el.innerHTML = `<p class="muted center">אין עדיין נתוני מחירים.</p>`; $("#chain-toggles").innerHTML = ""; return; }
  const act = activeChains();
  $("#chain-toggles").innerHTML = prices.chains.map((c, i) =>
    `<button class="chip ${act.includes(i) ? "on c" + i : ""}" data-id="${esc(c.id)}">${esc(c.name)}</button>`).join("");
  $("#chain-toggles").querySelectorAll("button").forEach((b) => (b.onclick = () => toggleChain(b.dataset.id)));
  if (!items.length) { el.innerHTML = `<p class="muted center">הרשימה ריקה.</p>`; return; }

  const r = splitByStore(prices, items, act);
  const bestSingle = r.single.filter((s) => s.missing === 0).sort((a, b) => a.total - b.total)[0];
  let html = `<div class="card summary">
    <div>קנייה מפוצלת: <b>${money(r.splitTotal)}</b> ב-${r.groups.length} סופרים</div>
    ${bestSingle ? `<div>הכל בסופר אחד (${esc(prices.chains[bestSingle.chain].name)}): <b>${money(bestSingle.total)}</b>
      · חיסכון בפיצול: <b>${money(bestSingle.total - r.splitTotal)}</b></div>` : ""}
    <details><summary>השוואה לפי רשת</summary><ul class="plain">${r.single.map((s) =>
      `<li>${esc(prices.chains[s.chain].name)}: ${money(s.total)}${s.missing ? ` <span class="muted">(חסרים ${s.missing} מוצרים)</span>` : ""}</li>`).join("")}
    </ul></details></div>`;
  for (const g of r.groups) {
    const c = prices.chains[g.chain];
    html += `<div class="card group"><h3><span class="dot c${g.chain}"></span>${esc(c.name)}
      <small class="muted">${esc(c.store)}</small><span class="total">${money(g.total)}</span></h3><ul class="plain">` +
      g.items.map((x) => `<li><span>${esc(x.item.name)}${x.item.qty > 1 ? ` ×${x.item.qty}` : ""}
        ${x.guess ? `<small class="muted">~ ${esc(x.product.name)}</small>` : ""}</span><span>${money(x.price)}</span></li>`).join("") +
      `</ul></div>`;
  }
  if (r.unpriced.length) {
    html += `<div class="card group"><h3>ללא מחיר</h3><ul class="plain">${r.unpriced.map((i) => `<li>${esc(i.name)}</li>`).join("")}</ul>
      <p class="muted">שייכו מוצר מהרשימה (לחיצה על הפריט) כדי לקבל מחיר.</p></div>`;
  }
  html += `<p class="muted center">~ = הערכה לפי מוצר דומה. מחירים ללא מבצעים.</p>`;
  el.innerHTML = html;
}

// ------------------------------------------------------------ add + suggestions
let chosenCode = null;
$("#add-name").addEventListener("input", () => {
  chosenCode = null;
  const q = $("#add-name").value;
  const ul = $("#suggest");
  if (!prices || q.trim().length < 2) { ul.hidden = true; return; }
  const res = prices.search(q, 6);
  ul.hidden = !res.length;
  ul.innerHTML = res.map((p) => {
    const b = cheapest(p);
    return `<li data-code="${esc(p.code)}">${esc(p.name)} ${b != null ? `<small class="chain c${b}">${esc(prices.chains[b].name)} ${money(p.prices[b])}</small>` : ""}</li>`;
  }).join("");
  ul.querySelectorAll("li").forEach((li) => (li.onclick = async () => {
    const p = prices.get(li.dataset.code);
    await addItem(p.name, $("#add-qty").value, p.code);
    resetAdd();
  }));
});
function resetAdd() {
  $("#add-name").value = ""; $("#add-qty").value = 1; $("#suggest").hidden = true; chosenCode = null;
}
$("#add-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const v = $("#add-name").value.trim();
  if (!v) return;
  // several products typed at once: "חלב, ביצים, מעדנים" or "חלב ביצים מעדנים"
  if (!chosenCode) {
    const hasSep = /[,\n;]/.test(v);
    const parts = splitList(v, prices, { chunksAreItems: hasSep });
    if (parts.length > 1) {
      resetAdd();
      if (hasSep) { for (const p of parts) await addItem(p.name, p.qty); return toast(`נוספו ${parts.length} פריטים ✓`); }
      return addListDialog(parts, v, true);
    }
  }
  await addItem(v, $("#add-qty").value, chosenCode);
  resetAdd();
});

// ------------------------------------------------------------ edit / link product
function productOptions(list, selected) {
  return list.map((p) => {
    const b = cheapest(p);
    return `<label class="opt"><input type="radio" name="code" value="${esc(p.code)}" ${p.code === selected ? "checked" : ""}>
      <span>${esc(p.name)} ${b != null ? `<small class="chain c${b}">${esc(prices.chains[b].name)} ${money(p.prices[b])}</small>` : ""}</span></label>`;
  }).join("");
}

function editItem(it) {
  const cands = prices ? prices.search(it.name, 8) : [];
  const linked = prices?.get(it.code);
  if (linked && !cands.includes(linked)) cands.unshift(linked);
  dialog(`
    <h2>עריכת פריט</h2>
    <label>שם <input name="name" value="${esc(it.name)}"></label>
    <label>כמות <input name="qty" type="number" min="1" value="${it.qty || 1}"></label>
    ${prices ? `<h3>שיוך למוצר (למחיר)</h3>
      <input id="dlg-search" placeholder="חיפוש מוצר...">
      <div id="dlg-opts">${productOptions(cands, it.code)}</div>
      <label class="opt"><input type="radio" name="code" value="" ${!it.code ? "checked" : ""}><span>ללא שיוך (הערכה אוטומטית)</span></label>` : ""}
    <menu><button value="ok" class="primary">שמירה</button><button value="cancel">ביטול</button></menu>`,
  async (fd) => {
    await updateDoc(itemDoc(it.id), { name: fd.get("name") || it.name, qty: Number(fd.get("qty")) || 1, code: fd.get("code") || null });
  });
  $("#dlg-search")?.addEventListener("input", (e) => {
    $("#dlg-opts").innerHTML = productOptions(prices.search(e.target.value, 10), it.code);
  });
}

// ------------------------------------------------------------ photos
$("#btn-photo").onclick = () => $("#file-photo").click();
$("#btn-receipt").onclick = () => {
  if (!items.length) return toast("הרשימה ריקה — אין מה למחוק");
  $("#file-receipt").click();
};

$("#file-photo").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    busy("מזהה...");
    const r = await identifyProduct(apiKey, await imageToBase64(file, 2000));
    busy();
    if (r.kind === "list") return addListDialog(r.items, "");
    let cands = [];
    if (prices) {
      const byCode = prices.get(r.barcode);
      cands = prices.search(r.search_query, 8);
      if (cands.length < 3) cands = [...cands, ...prices.search(r.name, 8 - cands.length)];
      if (byCode) cands = [byCode, ...cands.filter((c) => c !== byCode)];
    }
    dialog(`
      <h2>זוהה מוצר</h2>
      <label>שם <input name="name" value="${esc(r.name)}"></label>
      <label>כמות <input name="qty" type="number" min="1" value="1"></label>
      ${cands.length ? `<h3>מוצר מתאים בסופרים</h3>${productOptions(cands, cands[0].code)}
        <label class="opt"><input type="radio" name="code" value=""><span>אף אחד מאלה</span></label>` : ""}
      <menu><button value="ok" class="primary">הוספה לרשימה</button><button value="cancel">ביטול</button></menu>`,
    (fd) => addItem(fd.get("name"), fd.get("qty"), fd.get("code") || null));
  } catch (err) {
    busy();
    toast("שגיאה בזיהוי: " + esc(err.message), 8000);
  }
});

$("#file-receipt").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    busy("קורא את הקבלה...");
    const open = items.map((i) => ({ id: i.id, name: i.name }));
    const r = await matchReceipt(apiKey, await imageToBase64(file, 2400), open);
    busy();
    const seen = new Set();
    const matches = r.matches.filter((m) => items.some((i) => i.id === m.item_id) && !seen.has(m.item_id) && seen.add(m.item_id));
    if (!matches.length) return toast("לא נמצאו בקבלה פריטים מהרשימה", 6000);
    const conf = { high: "בטוח", medium: "סביר", low: "ניחוש" };
    dialog(`
      <h2>נמצאו בקבלה${r.store ? ` (${esc(r.store)})` : ""}</h2>
      <p class="muted">סמנו את מה שנקנה, והפריטים יימחקו מהרשימה.</p>
      ${matches.map((m) => {
        const it = items.find((i) => i.id === m.item_id);
        return `<label class="opt"><input type="checkbox" name="del" value="${esc(m.item_id)}" ${m.confidence !== "low" ? "checked" : ""}>
          <span>${esc(it.name)} <small class="muted">← "${esc(m.receipt_line)}" · ${conf[m.confidence]}</small></span></label>`;
      }).join("")}
      <menu><button value="ok" class="primary">מחיקת המסומנים</button><button value="cancel">ביטול</button></menu>`,
    async (fd) => {
      const ids = fd.getAll("del");
      const batch = writeBatch(fs);
      ids.forEach((id) => batch.delete(itemDoc(id)));
      await batch.commit();
      toast(`נמחקו ${ids.length} פריטים ✓`);
    });
  } catch (err) {
    busy();
    toast("שגיאה בקריאת הקבלה: " + esc(err.message), 8000);
  }
});

// ------------------------------------------------------------ voice
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, recOn = false, segments = [], session = "", interim = "", recEnded = null;

// Android Chrome repeats earlier words inside later results ("חלב", "חלב ביצים"...) — merge without duplicates
function merge(acc, t) {
  if (!acc) return t;
  if (t.startsWith(acc)) return t;
  if (acc.includes(t)) return acc;
  return acc + " " + t;
}
function showRec() {
  $("#rec-text").innerHTML = esc([...segments, session].filter(Boolean).join(" · ")) + ` <span class="interim">${esc(interim)}</span>`;
}
function startSession() {
  rec = new SR();
  rec.lang = "he-IL";
  rec.continuous = false; // one utterance per session is the most reliable on Android; we restart after each
  rec.interimResults = true;
  session = ""; interim = "";
  rec.onresult = (e) => {
    let fin = "", tmp = "";
    for (let i = 0; i < e.results.length; i++) {
      const t = e.results[i][0].transcript.trim();
      if (!t) continue;
      if (e.results[i].isFinal) fin = merge(fin, t); else tmp = merge(tmp, t);
    }
    session = fin; interim = tmp;
    showRec();
  };
  rec.onerror = (e) => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") {
      recOn = false; $("#rec").hidden = true;
      toast("אין הרשאה למיקרופון. אשרו גישה למיקרופון בהגדרות הדפדפן.", 8000);
    }
  };
  rec.onend = () => {
    const last = session || interim;
    if (last && segments[segments.length - 1] !== last) segments.push(last);
    session = ""; interim = "";
    showRec();
    if (recOn) { try { startSession(); } catch {} } else recEnded?.();
  };
  rec.start();
}

$("#btn-voice").onclick = () => {
  if (!SR) return toast("הדפדפן לא תומך בהקלטה קולית. נסו ב-Chrome.", 6000);
  segments = []; recOn = true;
  $("#rec-text").textContent = "";
  $("#rec").hidden = false;
  startSession();
};
$("#rec-cancel").onclick = () => { recOn = false; segments = []; rec?.abort(); $("#rec").hidden = true; };
$("#rec-done").onclick = async () => {
  recOn = false;
  const ended = new Promise((r) => { recEnded = r; setTimeout(r, 2000); });
  rec?.stop();
  await ended; // let the last words arrive
  $("#rec").hidden = true;
  const text = segments.join(", ").trim(); // a pause in speech = a comma
  if (!text) return toast("לא נקלט דיבור, נסו שוב");
  let list;
  if (apiKey) {
    try { busy("מסדר את הרשימה..."); list = await parseSpokenList(apiKey, text); }
    catch (err) { toast("שגיאה בעיבוד: " + esc(err.message), 6000); }
    finally { busy(); }
  }
  // without Claude: every pause in speech is one item
  if (!list) list = splitList(text, prices);
  addListDialog(list, text);
};

function addListDialog(list, quote, offerWhole = false) {
  list = list.filter((x) => x.name && x.name.trim());
  if (!list.length) return toast("לא זוהו מוצרים");
  const whole = offerWhole ? `<button value="whole" type="submit">זה מוצר אחד</button>` : "";
  dialog(`
    <h2>להוסיף לרשימה?</h2>
    ${quote ? `<p class="muted">"${esc(quote)}"</p>` : ""}
    ${list.map((x, i) => `<div class="opt voice-row">
        <input type="checkbox" name="on" value="${i}" checked>
        <input name="name${i}" value="${esc(x.name)}">
        <input name="qty${i}" type="number" min="1" value="${x.qty || 1}" class="qty-in">
      </div>`).join("")}
    <menu><button value="ok" class="primary">הוספה</button>${whole}<button value="cancel">ביטול</button></menu>`,
  async (fd) => {
    if (fd === "whole") return addItem(quote, 1);
    const on = fd.getAll("on");
    for (const i of on) await addItem(fd.get("name" + i), fd.get("qty" + i));
    toast(`נוספו ${on.length} פריטים ✓`);
  });
}

// ------------------------------------------------------------ settings
$("#key-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const k = $("#api-key").value.trim();
  if (!k) return;
  await setDoc(settingsDoc(), { anthropicKey: k }, { merge: true });
  $("#api-key").value = "";
  toast("המפתח נשמר ✓");
});
$("#btn-logout").onclick = () => signOut(auth);

// ------------------------------------------------------------ boot
if (!firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith("PASTE")) {
  show("setup");
} else {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  fs = initializeFirestore(app, { localCache: persistentLocalCache() });
  $("#btn-login").onclick = async () => {
    const provider = new GoogleAuthProvider();
    try { await signInWithPopup(auth, provider); }
    catch (e) {
      if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") signInWithRedirect(auth, provider);
      else $("#login-error").textContent = e.message;
    }
  };
  onAuthStateChanged(auth, (u) => {
    user = u;
    if (!u) { unsub.forEach((f) => f()); show("login"); return; }
    $("#who").textContent = "מחובר/ת כ-" + (u.email || "");
    show(tab);
    startData();
  });
  loadPrices();
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

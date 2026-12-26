import { BROOMS, DIFFS, HOUSES, NATIONS, ROLES, STAGES, WORLD_START, opponentFor, teamById } from "./data.js";
import { applyResult, defaults, load, save } from "./storage.js";
import { createMatch, botInput, dist, HOOP_X } from "./sim.js";
import { View } from "./render.js";
import { sfx, setSound, setWind, silence, unlock } from "./audio.js";

const $ = (id) => document.getElementById(id);
const st = load();
let view, match = null, mode = "menu", info = null, last = 0, homeKey = "", bannerUntil = 0;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* not supported */ } };

const ICONS = {
  chaser: '<circle cx="24" cy="24" r="15"/><g fill="#fff" opacity=".5"><circle cx="24" cy="24" r="5.5"/><circle cx="13.500" cy="16" r="3"/><circle cx="34.500" cy="16" r="3"/><circle cx="24" cy="37" r="3"/></g>',
  keeper: '<path d="M24 4a10 10 0 0 1 2 19.800V44h-4V23.800A10 10 0 0 1 24 4zm0 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM9 15a7 7 0 0 1 1.500 13.800V44h-3V28.800A7 7 0 0 1 9 15zm0 3.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM39 15a7 7 0 0 1 1.500 13.800V44h-3V28.800A7 7 0 0 1 39 15zm0 3.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z"/>',
  beater: '<path d="M6 40 24 21c3-3 9-12 14-13 5-1 6 4 4 8-2 4-9 7-13 11L10 44z"/><circle cx="14" cy="13" r="8"/>',
  seeker: '<circle cx="24" cy="27" r="9"/><path d="M17 23C12 9 5 7 0 9c4 2 4 5 6 7 1 5 5 8 10 10zM31 23C36 9 43 7 48 9c-4 2-4 5-6 7-1 5-5 8-10 10z"/>',
};

// ------------------------------------------------------------------ always landscape
const app = $("app"); let turned = false, boxTop = 0;
function layout() {
  const W = innerWidth, H = innerHeight, upright = H > W, finger = matchMedia("(pointer: coarse)").matches;
  turned = upright && finger;                       // phone held upright: turn the picture
  const boxed = upright && !finger;                 // tall window on a computer: a wide strip in the middle
  const w = turned ? H : W, h = turned ? W : boxed ? Math.min(H, Math.max(360, Math.round(W * 0.6))) : H;
  boxTop = boxed ? (H - h) / 2 : 0;
  app.classList.toggle("turned", turned); app.classList.toggle("boxed", boxed); app.classList.toggle("short", h <= 520);
  app.style.setProperty("--w", w + "px"); app.style.setProperty("--h", h + "px");
}
/** Finger position in the game's own axes. */
const local = (e) => (turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY - boxTop]);
layout();

// ------------------------------------------------------------------ menus
const screens = [...document.querySelectorAll("#menu section")];
function show(id) { for (const s of screens) s.hidden = s.id !== id; }
const nationDue = () => st.stage >= WORLD_START && !st.nation;
const myTeam = (stage) => teamById(stage >= WORLD_START && st.nation ? st.nation : st.house);
function paint(t) { const r = document.documentElement.style; r.setProperty("--c1", t.c1); r.setProperty("--c2", t.c2); r.setProperty("--ink", t.ink); }
const flag = (t) => `<button data-id="${t.id}" style="--a:${t.c1};--b:${t.c2};--i:${t.ink}">${t.name}</button>`;

function radio(box, items, value, pick) {
  box.innerHTML = items.map((x) => `<button role="radio" data-v="${x.id}" aria-checked="${x.id === value}">${x.html || x.name}</button>`).join("");
  box.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; for (const o of box.children) o.setAttribute("aria-checked", o === b); sfx.tap(); pick(b.dataset.v); };
}

function home() {
  silence();
  if (!st.house) { idleScene(HOUSES[0], HOUSES[1], "gold", 0); show("s-house"); return; }
  if (nationDue()) { idleScene(teamById(st.house), NATIONS[9], "day", WORLD_START); show("s-nation"); return; }
  const me = myTeam(st.stage), foe = opponentFor(st.stage, st.house, st.nation), stage = STAGES[st.stage];
  paint(me); idleScene(me, foe, stage.sky, st.stage);
  $("h-cup").textContent = `${stage.cup} · ${stage.name}${st.titles ? ` · ${st.titles === 1 ? "אלופי העולם" : `${st.titles} גביעי עולם`}` : ""}`;
  $("h-match").textContent = `${me.name} נגד ${foe.name}`;
  $("h-broom").textContent = `טסים על ${BROOMS[st.broom].name}`;
  const goal = () => { const r = ROLES.find((x) => x.id === st.role); $("role-goal").textContent = `${r.goal}. ${r.pts}.`; };
  radio($("roles"), ROLES.map((r) => ({ id: r.id, html: `<svg viewBox="0 0 48 48" aria-hidden="true">${ICONS[r.id]}</svg>${r.name}` })), st.role, (v) => { st.role = v; goal(); save(st); });
  radio($("diffs"), DIFFS, st.diff, (v) => { st.diff = v; save(st); });
  goal(); show("s-home");
}

function idleScene(me, foe, sky, stage) {
  mode = "menu"; $("hud").hidden = true;
  const key = [me.id, foe.id, sky, st.broom].join();
  if (key === homeKey) return;
  homeKey = key;
  match = createMatch({ role: null, diff: DIFFS[0], stage, broom: BROOMS[st.broom], seed: 5 });
  view.buildWorld(sky, me, foe, stage); view.buildActors(match, me, foe, BROOMS[st.broom]);
}

function mapScreen() {
  let cup = "", html = "";
  STAGES.forEach((s, i) => {
    if (s.cup !== cup) { cup = s.cup; html += `<li class="cup">${cup}</li>`; }
    const open = i <= st.stage || (st.titles > 0 && i >= WORLD_START), t = open && (i < WORLD_START || st.nation) ? opponentFor(i, st.house, st.nation) : null;
    const done = i < st.stage || (st.titles > 0 && i !== st.stage);
    html += t ? `<li><button data-stage="${i}" class="${i === st.stage ? "now" : ""}" style="--a:${t.c1};--b:${t.c2};--i:${t.ink}"><span>${s.name}<small>נגד ${t.name}</small></span><em>${i === st.stage ? "עכשיו" : done ? "ניצחון" : ""}</em></button></li>`
      : `<li><div class="lock"><span>${s.name}<small>נפתח אחרי ניצחון בשלב הקודם</small></span></div></li>`;
  });
  $("map").innerHTML = html; show("s-map"); $("map").querySelector(".now")?.scrollIntoView({ block: "center" });
}
const broomArt = (b) => `<svg class="stick" viewBox="0 0 300 30" preserveAspectRatio="xMinYMid meet"><path d="M96 13 290 9l6 4-6 4-194 3z" fill="${b.wood}"/><path d="M4 15 40 3l50 7v11l-50 7z" fill="${b.twig}"/><path d="M6 15h82M20 9l66 5M20 21l66-4" stroke="rgba(0,0,0,.3)" stroke-width="1.500"/><path d="M84 9h15v13H84z" fill="${b.metal}"/></svg>`;
function broomBars(b) {
  const bar = (n, v, max) => `<div class="bar"><span>${n}</span><i style="--v:${Math.round(18 + 82 * (v - 1) / (max - 1))}%"></i></div>`;
  return bar("מהירות", b.speed, 1.35) + bar("זריזות", b.turn, 1.45) + bar("סיבולת", b.stam, 2);
}
function broomScreen() {
  $("brooms").innerHTML = BROOMS.map((b, i) => `<li class="${i === st.broom ? "cur" : i > st.broom ? "lock" : ""}"><strong>${b.name}</strong><span>${i === st.broom ? "המטאטא שלך" : i > st.broom ? `ניצחון ב${STAGES[i - 1].name}` : "נפתח"}</span>${broomArt(b)}${broomBars(b)}</li>`).join("");
  show("s-brooms"); $("brooms").querySelector(".cur").scrollIntoView({ block: "center" });
}
const statList = (rows) => rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
let resetArmed = false;
function settings() {
  $("set-sound").checked = st.sound; $("set-assist").checked = st.assist; $("set-invert").checked = st.invert;
  radio($("lens"), [{ id: "0.6", name: "קצר" }, { id: "1", name: "רגיל" }, { id: "1.5", name: "ארוך" }], String(st.length), (v) => { st.length = +v; save(st); });
  const s = st.stats; $("stats").innerHTML = statList([["משחקים", s.played], ["ניצחונות", s.won], ["גביעי עולם", st.titles], ["שערים", s.goals], ["הצלות", s.saves], ["פגיעות", s.hits]]);
  resetArmed = false; $("reset").textContent = "התחלת קריירה חדשה"; show("s-set");
}

// ------------------------------------------------------------------ match
const LABELS = { chaser: ["זריקה", "מסירה"], keeper: ["זינוק", "מסירה"], beater: ["חבטה", ""], seeker: ["תפיסה", ""] };
function prepare(stage) {
  const me = myTeam(stage), foe = opponentFor(stage, st.house, st.nation), role = ROLES.find((r) => r.id === st.role);
  info = { stage, me, foe, role, diff: DIFFS.find((d) => d.id === st.diff) };
  paint(me); homeKey = "";
  // Heavy work happens here, behind the instructions card, never during play.
  match = createMatch({ role: st.role, diff: info.diff, stage, bonus: stage >= WORLD_START ? st.titles : 0, broom: BROOMS[st.broom], length: st.length, assist: st.assist });
  match.hintDelay = info.diff.hint;
  view.buildWorld(STAGES[stage].sky, me, foe, stage); view.buildActors(match, me, foe, BROOMS[st.broom]);
  view.streaks.visible = !calm;
  document.querySelectorAll("#plate .side").forEach((el, i) => { const t = i ? foe : me; el.style.cssText = `--a:${t.c1};--b:${t.c2};--i:${t.ink}`; $("n" + i).textContent = t.name; });
  $("b-main").firstChild.textContent = LABELS[role.id][0]; $("b-second").firstChild.textContent = LABELS[role.id][1];
  $("b-second").hidden = !LABELS[role.id][1]; $("b-boost").hidden = role.id === "keeper";
  $("how-vs").textContent = `${STAGES[stage].name}: ${me.name} נגד ${foe.name}`; $("how-role").textContent = `${role.name}: ${role.goal}`;
  const list = role.how.map((x) => `<li>${x}</li>`).join(""); $("how-list").innerHTML = list; $("pause-list").innerHTML = list;
  mode = "ready"; ui.reset(); $("hud").hidden = false; placeStick(); show("s-how");
  view.draw(match, 0, false);
}
function begin() { show(null); mode = "play"; last = 0; sfx.whistle(); say("הקוואפל באוויר!"); }
function pause() { if (mode !== "play" || match.over) return; mode = "pause"; releaseAll(); silence(); show("s-pause"); }

function finish() {
  mode = "end"; releaseAll(); silence();
  const m = match, won = m.winner === 0, s = m.stats, me = info.me, foe = info.foe, byUs = m.catcher === 0;
  const prize = applyResult(st, info.stage, { won, ...s }); save(st);
  $("end-title").textContent = prize.champion ? "אלופי העולם!" : prize.houseCup ? "גביע הבתים שלכם!" : won ? "ניצחון!" : m.winner < 0 ? "תיקו" : "הפסד";
  $("end-how").textContent = `המחפש של ${byUs ? me.name : foe.name} תפס את הסניץ'${byUs === won || m.winner < 0 ? "" : byUs ? ", אבל זה לא הספיק" : ", ובכל זאת ניצחתם בנקודות"}`;
  $("end-score").textContent = `${m.score[1]} : ${m.score[0]}`;
  const r = info.role.id;
  $("end-stats").innerHTML = statList(r === "chaser" ? [["שערים", s.goals], ["זריקות", s.shots], ["חטיפות", s.steals]] : r === "keeper" ? [["הצלות", s.saves], ["ספיגות", s.conceded], ["אחוז הצלה", `${Math.round(100 * s.saves / Math.max(1, s.saves + s.conceded))}%`]]
    : r === "beater" ? [["פגיעות", s.hits], ["דקות", (m.time / 60).toFixed(1)], ["שערי הקבוצה", (m.score[0] - (byUs ? 150 : 0)) / 10]] : [["תפיסות", s.catches], ["שניות", Math.round(m.time)], ["שערי הקבוצה", (m.score[0] - (byUs ? 150 : 0)) / 10]]);
  $("end-prize").innerHTML = prize.broom != null ? `מטאטא חדש<b>${BROOMS[prize.broom].name}</b>${broomArt(BROOMS[prize.broom])}${broomBars(BROOMS[prize.broom])}` : "";
  $("end-go").textContent = prize.advanced ? (prize.champion ? "לאליפות הבאה" : "לשלב הבא") : won ? "עוד משחק" : "משחק חוזר";
  $("end-go").onclick = () => { if (prize.advanced) { if (nationDue()) home(); else prepare(st.stage); } else prepare(info.stage); };
  (won ? sfx.win : sfx.lose)(); $("hud").hidden = true; show("s-end");
}

function say(t) { const b = $("banner"); b.textContent = t; b.classList.remove("go"); void b.offsetWidth; b.classList.add("go"); bannerUntil = performance.now() + 900; }
const minor = (t) => { if (performance.now() > bannerUntil) say(t); };

function handle(e) {
  view.onEvent(e);
  const r = match.role;
  switch (e.t) {
    case "goal": if (e.team === 0) { sfx.goal(); say(e.user ? "שער שלך!" : "שער!"); if (e.user) buzz([40, 40, 80]); } else { sfx.conceded(); say(`שער ל${info.foe.name}`); if (r === "keeper") buzz(120); } break;
    case "save": sfx.save(); if (e.user) { say("הצלה!"); buzz(60); } else if (e.by) minor("השומר הציל"); break;
    case "rim": sfx.rim(); if (e.user || r === "keeper") minor("טבעת!"); break;
    case "miss": if (e.user) minor("החטיא"); break;
    case "shot": case "pass": sfx.throw(); break;
    case "bat": if (e.user) buzz(45); sfx.bat(); break;
    case "hit": if (e.victim) { sfx.hit(); buzz([80, 40, 80]); say("מרביצן פגע בך!"); } else if (e.user) { sfx.hit(); minor("פגיעה!"); } break;
    case "steal": if (e.user) { sfx.steal(); minor("חטפת!"); buzz(40); } else if (e.victim) { sfx.steal(); minor("חטפו לך את הכדור"); } break;
    case "intercept": if (e.user) { sfx.steal(); minor("יירוט!"); } break;
    case "snitch": sfx.snitch(); say("הסניץ' שוחרר!"); break;
    case "bolt": sfx.snitch(); minor("הוא בורח!"); break;
    case "caught": sfx.snitch(); say(e.user ? "תפסת את הסניץ'!" : e.team === 0 ? "המחפש שלנו תפס!" : "היריב תפס את הסניץ'"); buzz([60, 40, 60, 40, 160]); break;
    default:
  }
}

// ------------------------------------------------------------------ HUD: writes to the page only when a value changed
const ui = {
  c: {}, o: {}, o2: {},
  reset() { this.c = {}; for (const id of ["m-obj", "m-aim", "m-ring", "m-warn"]) $(id).style.display = "none"; $("hint").textContent = ""; $("banner").classList.remove("go"); },
  text(id, v) { if (this.c[id] !== v) { this.c[id] = v; $(id).textContent = v; } },
  cls(id, name, on) { const k = id + name; if (this.c[k] !== on) { this.c[k] = on; $(id).classList.toggle(name, on); } },
  pct(id, v) { const n = Math.round(v * 50) * 2, k = id + "%"; if (this.c[k] !== n) { this.c[k] = n; $(id).style.setProperty("--v", n + "%"); } },
  bar(id, v) { const n = Math.round(v * 100) / 100; if (this.c[id] !== n) { this.c[id] = n; $(id).style.transform = `scaleX(${n})`; } },
  at(id, on, x, y, rot = 0, scale = 1) { const k = id + "d"; if (this.c[k] !== on) { this.c[k] = on; $(id).style.display = on ? "block" : "none"; } if (on) $(id).style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${rot.toFixed(2)}rad) scale(${scale})`; },
  pointTo(id, target, lift) {
    if (!target) { this.at(id, false); return; }
    const p = view.project(target, this.o, lift);
    if (p.on) { this.at(id, true, p.x, p.y, Math.PI, 0.7); return; }
    // Off screen: an arrow on the rim, pointing the way
    const a = Math.atan2(-p.ny * view.h, p.nx * view.w), rx = view.w / 2 - 34, ry = view.h / 2 - 34, k = Math.min(rx / Math.max(0.01, Math.abs(Math.cos(a))), ry / Math.max(0.01, Math.abs(Math.sin(a)))) * 0.82;
    this.at(id, true, view.w / 2 + Math.cos(a) * k, view.h / 2 + Math.sin(a) * k, a + Math.PI / 2, 1);
  },
  update(m) {
    const u = m.user, q = m.quaffle, r = m.role;
    this.text("s0", String(m.score[0])); this.text("s1", String(m.score[1])); this.bar("r0", m.race[0]); this.bar("r1", m.race[1]); this.cls("race", "on", m.snitch.out);
    if (r !== "keeper") this.pct("b-boost", m.stamina / 100);
    let hint = "", target = null, lift = 1.7, aim = null, hot = false, ring = false;
    if (r === "chaser") {
      const mine = q.holder === u, ours = q.holder && q.holder.team === 0;
      const label = mine ? "זריקה" : ours ? "אליי!" : "חטיפה"; if (this.c.lab !== label) { this.c.lab = label; $("b-main").firstChild.textContent = label; }
      this.cls("b-second", "dim", !mine); if (!mine) target = q.holder || q;
      const near = mine ? HOOP_X - u.x < 36 : q.holder && !ours && dist(u, q.holder) < 5.5;
      hot = !!near; aim = mine ? m.aimMate : null; lift = 2.4;
      hint = mine ? (near ? "בטווח זריקה!" : "הכדור אצלך, טסים לטבעות") : ours ? "להתמקם ולבקש מסירה" : q.holder ? "לחטוף את הכדור" : "לתפוס את הקוואפל";
    } else if (r === "keeper") {
      const mine = q.holder === u; hint = mine ? "למסור לרודפים" : q.state === "shot" && q.shot?.team === 1 ? "לעיגול!" : q.holder?.team === 1 ? "הם תוקפים" : "";
      hot = mine; if (this.c.km !== mine) { this.c.km = mine; $("b-main").firstChild.textContent = mine ? "מסירה" : "זינוק"; } this.cls("b-second", "dim", !mine);
    } else if (r === "beater") {
      target = m.beatBall; hot = !!(m.beatBall && dist(m.beatBall, u) < 7 && u.cd <= 0); aim = m.beatTarget; lift = 1; hint = hot ? "עכשיו!" : "אל המרביצן";
    } else {
      const s = m.snitch; target = s.out ? s : null; lift = 0; const d = dist(u, s); hot = s.out && m.race[0] >= 1 && d < 6; ring = s.out;
      hint = !s.out ? "הסניץ' מתחבא…" : m.race[0] >= 1 ? (d < 6 ? "לתפוס עכשיו!" : "להתקרב ולתפוס") : d < 8.5 ? "להישאר צמודים" : "אחרי הסניץ'";
    }
    if (m.over) { hint = ""; target = aim = null; hot = ring = false; }
    this.text("hint", hint);
    if (hot && !this.c["b-mainhot"]) sfx.ready();
    this.cls("b-main", "hot", hot);
    if (ring) { const p = view.project(m.snitch, this.o2); this.at("m-ring", p.on, p.x, p.y, 0, 1); this.pct("m-ring", m.race[0]); if (p.on) target = null; } else this.at("m-ring", false);
    this.pointTo("m-obj", target, lift);
    if (aim) { const p = view.project(aim, this.o2, 0.6); this.at("m-aim", p.on, p.x, p.y, 0, r === "beater" ? 1 : 0.7); this.cls("m-aim", "hot", r === "beater"); } else this.at("m-aim", false);
    let danger = null; if (!m.over && r !== "keeper" && u.hitImmune <= 0) for (const b of m.bludgers) if (b.target === u && b.rest <= 0 && dist(b, u) < 17 && !(r === "beater" && b === m.beatBall && this.o.on)) danger = b;
    if (danger) { const p = view.project(danger, this.o2), a = Math.atan2(-p.ny, p.nx); if (p.on) this.at("m-warn", true, p.x, p.y - 26); else this.at("m-warn", true, view.w / 2 + Math.cos(a) * view.w * 0.38, view.h / 2 + Math.sin(a) * view.h * 0.3); } else this.at("m-warn", false);
  },
};

// ------------------------------------------------------------------ touch and keyboard
const stick = { id: null, x: 0, y: 0 }, keys = new Set(); let boostHeld = false, chargeAt = 0;
function placeStick(x, y) { const el = $("stick"); if (x == null) { x = 96; y = view.h - 100; } stick.x = x; stick.y = y; el.style.transform = `translate3d(${x}px,${y}px,0)`; }
function setStick(dx, dy) {
  const R = 52, d = Math.hypot(dx, dy), k = d > R ? R / d : 1; dx *= k; dy *= k;
  $("stick").firstChild.style.transform = `translate3d(${dx}px,${dy}px,0)`;
  if (match) { match.input.x = dx / R; match.input.y = (-dy / R) * (st.invert ? -1 : 1); }
}
function releaseAll() { stick.id = null; boostHeld = false; chargeAt = 0; keys.clear(); $("stick").classList.remove("on"); setStick(0, 0); if (match) { match.input.charge = 0; match.input.boost = false; } ui.pct("b-main", 0); document.querySelectorAll("#pad .down").forEach((b) => b.classList.remove("down")); }
const touch = $("touch");
touch.addEventListener("pointerdown", (e) => { if (stick.id !== null || mode !== "play") return; e.preventDefault(); stick.id = e.pointerId; try { touch.setPointerCapture(e.pointerId); } catch { /* already gone */ } const [x, y] = local(e); placeStick(Math.max(70, Math.min(view.w - 70, x)), Math.max(70, Math.min(view.h - 70, y))); $("stick").classList.add("on"); setStick(0, 0); });
touch.addEventListener("pointermove", (e) => { if (e.pointerId === stick.id) { const [x, y] = local(e); setStick(x - stick.x, y - stick.y); } });
for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) touch.addEventListener(n, (e) => { if (e.pointerId !== stick.id) return; stick.id = null; $("stick").classList.remove("on"); setStick(0, 0); placeStick(); });
$("hud").addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
document.addEventListener("contextmenu", (e) => e.preventDefault());

const canCharge = () => match.role === "chaser" && match.quaffle.holder === match.user;
function mainDown() { if (mode !== "play") return; if (canCharge()) chargeAt = performance.now(); else match.action("main"); }
function mainUp() { if (!chargeAt) return; const p = charge(); chargeAt = 0; match.input.charge = 0; ui.pct("b-main", 0); if (mode === "play" && canCharge()) match.action("main", p); }
const charge = () => Math.min(1, Math.max(0, (performance.now() - chargeAt - 90) / 750));
function hold(id, down, up) {
  const b = $(id); let pid = null;
  b.addEventListener("pointerdown", (e) => { e.preventDefault(); pid = e.pointerId; try { b.setPointerCapture(pid); } catch { /* already gone */ } b.classList.add("down"); down(); });
  for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(n, (e) => { if (e.pointerId !== pid) return; pid = null; b.classList.remove("down"); up?.(); });
}
hold("b-main", mainDown, mainUp);
hold("b-second", () => { if (mode === "play" && match.quaffle.holder === match.user) match.action("second"); });
hold("b-boost", () => { boostHeld = true; }, () => { boostHeld = false; });
const DIRS = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
function keySteer() { let x = 0, y = 0; for (const k of keys) if (DIRS[k]) { x += DIRS[k][0]; y += DIRS[k][1]; } setStick(x * 52, y * 52); }
addEventListener("keydown", (e) => {
  if (e.code === "Escape") { if (mode === "play") pause(); return; }
  if (mode !== "play" || e.repeat) return;
  if (DIRS[e.code]) { keys.add(e.code); keySteer(); e.preventDefault(); } else if (e.code === "Space") { mainDown(); e.preventDefault(); } else if (e.code === "KeyE") match.quaffle.holder === match.user && match.action("second"); else if (e.code.startsWith("Shift")) boostHeld = true;
});
addEventListener("keyup", (e) => { if (DIRS[e.code]) { if (keys.delete(e.code)) keySteer(); } else if (e.code === "Space") mainUp(); else if (e.code.startsWith("Shift")) boostHeld = false; });

// ------------------------------------------------------------------ frame loop
function frame(now) {
  requestAnimationFrame(frame);
  const ms = last ? now - last : 16.7; last = now;
  if (mode === "pause" || mode === "ready" || document.hidden) return;
  const dt = Math.min(ms / 1000, 0.05);
  if (mode === "play") {
    const m = match; view.adapt(ms);
    m.input.boost = boostHeld;
    if (chargeAt) { if (canCharge()) { m.input.charge = charge(); ui.pct("b-main", m.input.charge); } else { chargeAt = 0; m.input.charge = 0; ui.pct("b-main", 0); } }
    if (autoplay) botInput(m, autoplay);
    m.step(m.over && m.overT < 1.2 ? dt * 0.4 : dt);
    for (const e of m.events) handle(e); m.events.length = 0;
    if (calm) view.shake = 0;
    view.draw(m, dt, false); ui.update(m);
    setWind(m.over ? 0.1 : Math.min(1, (m.user.speedNow || 6) / 34));
    if (m.over && m.overT > 3) finish();
  } else view.draw(match, dt, mode === "menu");
}
let autoplay = 0;

// ------------------------------------------------------------------ wiring
$("houses").innerHTML = HOUSES.map(flag).join(""); $("nations").innerHTML = NATIONS.map(flag).join("");
$("houses").onclick = (e) => { const b = e.target.closest("button"); if (b) { st.house = b.dataset.id; save(st); sfx.tap(); home(); } };
$("nations").onclick = (e) => { const b = e.target.closest("button"); if (b) { st.nation = b.dataset.id; save(st); sfx.tap(); home(); } };
$("map").onclick = (e) => { const b = e.target.closest("[data-stage]"); if (b) prepare(+b.dataset.stage); };
$("play").onclick = () => prepare(st.stage); $("how-go").onclick = begin; $("pause").onclick = pause;
$("resume").onclick = () => { show(null); mode = "play"; last = 0; }; $("quit").onclick = home; $("end-home").onclick = home;
$("go-map").onclick = mapScreen; $("go-brooms").onclick = broomScreen; $("go-set").onclick = settings;
document.querySelectorAll(".back").forEach((b) => { b.onclick = home; });
$("set-sound").onchange = (e) => { st.sound = e.target.checked; setSound(st.sound); save(st); };
$("set-assist").onchange = (e) => { st.assist = e.target.checked; save(st); }; $("set-invert").onchange = (e) => { st.invert = e.target.checked; save(st); };
$("reset").onclick = () => { if (!resetArmed) { resetArmed = true; $("reset").textContent = "כל ההתקדמות תימחק. לחיצה נוספת לאישור"; return; } Object.assign(st, defaults(), { sound: st.sound, invert: st.invert, assist: st.assist, length: st.length }); save(st); homeKey = ""; home(); };
addEventListener("pointerdown", unlock, { capture: true }); addEventListener("pointerup", unlock, { capture: true });
document.addEventListener("visibilitychange", () => { if (document.hidden) { pause(); silence(); } last = 0; });
let rz = 0; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (!view) return; layout(); view.resize(); placeStick(); if (mode === "pause" || mode === "ready") view.draw(match, 0, false); }, 80); });

setSound(st.sound);
try {
  view = new View($("view")); home(); requestAnimationFrame(frame);
  // Hooks for the automated browser test
  window.__game = { st, get match() { return match; }, get mode() { return mode; }, get view() { return view; }, auto(v) { autoplay = v; }, home };
} catch (err) { console.error(err); show("s-fail"); }

if ("serviceWorker" in navigator && location.protocol === "https:" && !location.hostname.includes("claude")) navigator.serviceWorker.register("sw.js").catch(() => {});

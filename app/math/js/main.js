// UI: screens, game loop, keypad, parent settings, install help.

import { MODES, modesFor, stagesOf, makeQuestion } from "./modes.js";
import {
  SPEED_SECONDS, BADGES, AVATARS, gt, levelInfo, factPoints, verticalPoints, finishRound,
  checkLiveBadges, currentDayStreak, todayStr, praise, encourage,
} from "./game.js";
import { loadState, saveState, defaultProfile, PROFILE_IDS, requestPersistence } from "./storage.js";
import { VerticalBoard, renderSolution } from "./vertical.js";
import { factHint, factExplanation } from "./hints.js";
import { Scratchpad } from "./scratch.js";
import { play, setSoundEnabled } from "./sound.js";
import { LessonPlayer } from "./player.js";
import { lessonsFor } from "./lessons.js";

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const BLANK = `<span class="blank" id="blank"><span id="answer-text"></span></span>`;
const MAX_DIGITS = 6;

const state = loadState();
let activeId = null;
let game = null;
let deferredInstall = null;
let player = null;

const profile = () => state.profiles[activeId];
const persist = () => saveState(state);
const progressOf = (p, mode) => (p.progress[mode] ||= { stage: 0, good: 0 });

setSoundEnabled(state.sound);

// ---------------------------------------------------------------- screens

function show(id) {
  document.querySelectorAll(".screen").forEach((s) => (s.hidden = s.id !== id));
  document.body.classList.toggle("in-game", id === "s-game");
  window.scrollTo(0, 0);
}

function applyTheme() {
  document.body.dataset.theme = activeId || "";
}

function renderProfiles() {
  activeId = null;
  applyTheme();
  const today = todayStr();
  $("#s-profiles").innerHTML = `
    <h2 class="welcome">מי משחק עכשיו?</h2>
    <div class="profile-list">
      ${PROFILE_IDS.map((id) => {
        const p = state.profiles[id];
        const lv = levelInfo(p.points, p.gender);
        const days = currentDayStreak(p.day, today);
        return `<button class="profile-card" data-theme="${id}" data-id="${id}">
          <span class="avatar">${esc(p.avatar)}</span>
          <span class="pname">${esc(p.name)}</span>
          <span class="plevel">${lv.emoji} ${lv.title}</span>
          <span class="pstats"><span>⭐ <bdi>${p.points}</bdi></span><span>🔥 <bdi>${days}</bdi> ימים</span></span>
        </button>`;
      }).join("")}
    </div>
    <p class="muted small center">ההתקדמות נשמרת רק בטלפון הזה.</p>`;
  $("#s-profiles").querySelectorAll(".profile-card").forEach((b) =>
    b.addEventListener("click", () => {
      play("tap");
      activeId = b.dataset.id;
      renderHome();
    })
  );
  show("s-profiles");
}

function renderHome() {
  applyTheme();
  const p = profile();
  const lv = levelInfo(p.points, p.gender);
  const days = currentDayStreak(p.day, todayStr());
  const g = p.gender;
  const tile = (id) => {
    const m = MODES[id];
    const stages = stagesOf(id, p.track);
    const desc = m.desc[p.track];
    if (!stages.length)
      return `<button class="mode-tile wide" data-mode="${id}"><span class="mode-icon">${m.icon}</span><span class="mt-body"><b>${m.name}</b><span class="muted small">${desc}</span></span><span class="go">▶</span></button>`;
    const st = progressOf(p, id).stage;
    const pct = Math.round((st / Math.max(1, stages.length - 1)) * 100);
    const done = st === stages.length - 1;
    return `<button class="mode-tile" data-mode="${id}">
      <span class="mode-icon">${m.icon}</span>
      <b>${m.name}</b>
      <span class="muted small">${desc}</span>
      <span class="stage">שלב <bdi>${st + 1}</bdi> מתוך <bdi>${stages.length}</bdi>${done ? " 👑" : ""}</span>
      <span class="stage-name">${stages[st].name}</span>
      <span class="progress thin"><span style="width:${pct}%"></span></span>
    </button>`;
  };
  const withVideo = (id, html) =>
    lessonsFor(id).length
      ? `<div class="tile-wrap${stagesOf(id, p.track).length ? "" : " wide"}">${html}<button class="video-btn" data-video="${id}" aria-label="סרטון הסבר: ${MODES[id].name}">🎬</button></div>`
      : `<div class="tile-wrap${stagesOf(id, p.track).length ? "" : " wide"}">${html}</div>`;
  $("#s-home").innerHTML = `
    <div class="home-top">
      <button class="btn ghost" id="switch-player">→ החלפת שחקן</button>
    </div>
    <div class="player-card">
      <button class="avatar avatar-btn" id="pick-avatar" aria-label="החלפת דמות">${esc(p.avatar)}<span class="edit">✏️</span></button>
      <div class="player-info">
        <div class="pname">${esc(p.name)}</div>
        <div class="plevel">${lv.emoji} רמה <bdi>${lv.level}</bdi>: ${lv.title}</div>
        <div class="progress"><span style="width:${lv.pct}%"></span></div>
        <div class="muted small">עוד <bdi>${lv.toNext}</bdi> נקודות לרמה הבאה</div>
      </div>
    </div>
    <div class="stat-row">
      <div class="stat"><b>⭐ <bdi>${p.points}</bdi></b><span>נקודות</span></div>
      <div class="stat"><b>🔥 <bdi>${days}</bdi></b><span>ימים ברצף</span></div>
      <button class="stat" id="open-badges"><b>🏅 <bdi>${p.badges.length}</bdi></b><span>תגים</span></button>
      <div class="stat"><b>⚡ <bdi>${p.bestStreak}</bdi></b><span>שיא רצף</span></div>
    </div>
    <h3 class="section-title">${gt(g, "במה תרצה להתאמן?", "במה תרצי להתאמן?")}</h3>
    <p class="muted small center">סיבוב עם 80% הצלחה פותח את השלב הבא 🔓</p>
    <p class="muted small center">🎬 = סרטון הסבר קצר (לא חובה)</p>
    <div class="mode-grid">${modesFor(p.track).map((id) => withVideo(id, tile(id))).join("")}</div>
    ${p.history.length ? `<div class="card"><h3>סיבובים אחרונים</h3><ul class="history">
      ${p.history.slice(0, 5).map((h) => `<li><span>${MODES[h.mode]?.icon || "🎲"} ${h.date.split("-").reverse().slice(0, 2).join("/")}</span><span><bdi>${h.correct}/${h.total}</bdi> נכונות</span><span>⭐ <bdi>+${h.points}</bdi></span></li>`).join("")}
    </ul></div>` : ""}`;
  $("#switch-player").onclick = renderProfiles;
  $("#open-badges").onclick = openBadges;
  $("#pick-avatar").onclick = openAvatars;
  $("#s-home").querySelectorAll(".mode-tile").forEach((b) => b.addEventListener("click", () => startRound(b.dataset.mode)));
  $("#s-home").querySelectorAll(".video-btn").forEach((b) => b.addEventListener("click", () => openLesson(b.dataset.video, true)));
  show("s-home");
}

// ---------------------------------------------------------------- game

function startRound(mode) {
  const p = profile();
  game = {
    mode,
    total: MODES[mode].length[p.track],
    index: 0, correct: 0, points: 0, streak: 0, maxStreak: 0,
    recent: new Set(), newBadges: [], results: [],
    levelAtStart: levelInfo(p.points).level,
  };
  show("s-game");
  nextQuestion();
}

function nextQuestion() {
  const p = profile();
  Object.assign(game, { attempts: 0, waiting: false, locked: false, answer: "", hintShown: false, board: null });
  const q = (game.q = makeQuestion(game.mode, p, Math.random, game.recent));
  game.recent.add(q.key);
  renderGameTop();
  setFeedback("");
  setCheckKey(false);
  const area = $("#problem");
  area.innerHTML = "";
  area.scrollTop = 0;
  const content = document.createElement("div");
  content.className = "problem-content";
  area.appendChild(content);
  const stageName = MODES[game.mode].stages ? "" : `<p class="mix-tag">${MODES[q.mode].icon} ${MODES[q.mode].name}</p>`;
  if (q.kind === "fact") {
    content.innerHTML = `${stageName}<div class="fact" dir="ltr">${factTokens(q)}</div><div class="explain" id="explain"></div>`;
  } else if (q.kind === "prompt") {
    const html = q.html.includes("{{blank}}") ? q.html.replace("{{blank}}", BLANK) : q.html;
    const choices = q.choices
      ? `<div class="choices">${q.choices.map((c, i) => `<button class="choice" data-i="${i}">${c}</button>`).join("")}</div>`
      : "";
    content.innerHTML = `${stageName}<div class="prompt">${html}</div>${choices}<div class="explain" id="explain"></div>`;
    content.querySelectorAll(".choice").forEach((b) => b.addEventListener("click", () => checkChoice(Number(b.dataset.i), b)));
  } else {
    const title = document.createElement("p");
    title.className = "v-title";
    title.innerHTML = `<bdi dir="ltr">${q.a} ${q.op} ${q.b} = ?</bdi>`;
    content.appendChild(title);
    game.board = new VerticalBoard(q, {
      steps: p.settings.steps,
      onSelect: (el) => el.scrollIntoView({ block: "nearest", inline: "nearest" }),
    });
    content.appendChild(game.board.el);
    const tip = document.createElement("p");
    tip.className = "muted small v-tip";
    tip.textContent = {
      "+": "ממלאים מימין לשמאל, מהאחדות. במשבצות הקטנות למעלה רושמים מה מעבירים (לא נבדק).",
      "−": "ממלאים מימין לשמאל, מהאחדות. במשבצות הקטנות למעלה אפשר לרשום פריטה (לא נבדק).",
      "×": "ממלאים מימין לשמאל, מהאחדות. המשבצות הקטנות למעלה הן לזכירה (לא נבדקות).",
      "÷": q.hasRemainder ? "כותבים את התוצאה מעל הקו, משמאל לימין. אם נשאר משהו, רושמים אותו בשארית." : "כותבים את התוצאה מעל הקו, משמאל לימין.",
    }[q.op];
    content.appendChild(tip);
    const sol = document.createElement("div");
    sol.id = "explain";
    sol.className = "explain";
    content.appendChild(sol);
  }
  game.scratch = new Scratchpad(content);
  $("#btn-scratch").classList.remove("on");
  $("#btn-scratch-clear").hidden = true;
  $("#btn-hint").hidden = !(p.settings.hints && (q.kind === "fact" || (q.kind === "prompt" && q.hint)));
  $("#keypad").hidden = Boolean(q.choices);
  $("#btn-video").hidden = !lessonsFor(q.mode).length;
  $("#btn-next").hidden = true;
  startTimer();
}

function factTokens(q) {
  const t = (k) => (q.missing === k ? BLANK : `<span class="num">${q[k]}</span>`);
  return `${t("a")}<span class="op">${q.op}</span>${t("b")}<span class="op">=</span>${t("c")}`;
}

function renderGameTop() {
  const p = profile();
  $("#g-progress").innerHTML = Array.from({ length: game.total }, (_, i) =>
    `<span class="${i < game.index ? (game.results[i] ? "ok" : "bad") : i === game.index ? "now" : ""}"></span>`).join("");
  $("#g-streak").innerHTML = `🔥 <bdi>${game.streak}</bdi>`;
  $("#g-points").innerHTML = `⭐ <bdi>${p.points}</bdi>`;
}

function timerOn() {
  return profile().settings.timer && game.q.kind !== "vertical";
}

function startTimer() {
  const bar = $("#timer");
  const p = profile();
  game.startedAt = performance.now();
  bar.hidden = !timerOn();
  if (bar.hidden) return;
  const span = bar.firstElementChild;
  const secs = SPEED_SECONDS[p.track] * (game.q.kind === "prompt" ? 2 : 1);
  span.style.transition = "none";
  span.style.width = "100%";
  requestAnimationFrame(() => requestAnimationFrame(() => {
    span.style.transition = `width ${secs}s linear`;
    span.style.width = "0%";
  }));
  game.speedLimit = secs * 1000;
}

function stopTimer() {
  const span = $("#timer").firstElementChild;
  span.style.width = getComputedStyle(span).width;
  span.style.transition = "none";
}

function setFeedback(html, kind = "") {
  const f = $("#feedback-msg");
  f.innerHTML = html;
  f.className = `feedback-msg ${kind}`;
}

function setCheckKey(cont) {
  const k = $('#keypad [data-k="ok"]');
  k.textContent = cont ? "המשך ←" : "בדיקה ✓";
  k.classList.toggle("continue", cont);
  // choice questions hide the keypad: show a separate "continue" button instead
  $("#btn-next").hidden = !(cont && game.q.choices);
}

function onKey(k) {
  if (!game || $("#s-game").hidden) return;
  if (k === "ok") return game.waiting ? advance() : check();
  if (game.locked || game.waiting || game.q.choices) return;
  play("tap");
  if (game.q.kind !== "vertical") {
    if (k === "back") game.answer = game.answer.slice(0, -1);
    else if (game.answer.length < MAX_DIGITS) game.answer = (game.answer === "0" ? "" : game.answer) + k;
    $("#answer-text").textContent = game.answer;
    $("#blank").classList.remove("wrong");
  } else if (k === "back") game.board.back();
  else game.board.type(k);
}

function check() {
  if (game.locked || game.waiting || game.q.choices) return;
  const p = profile();
  const q = game.q;
  let correct;
  if (q.kind !== "vertical") {
    if (!game.answer) return nudge(gt(p.gender, "כתוב תשובה במקלדת 👇", "כתבי תשובה במקלדת 👇"));
    correct = Number(game.answer) === q.answer;
  } else {
    const r = game.board.read();
    if (r.status === "empty") return nudge("עוד לא כתבת תשובה 🙂");
    if (r.status === "gap") return nudge("יש משבצת ריקה באמצע המספר");
    if (r.status === "short")
      return nudge(q.op === "÷" ? "הספרה האחרונה של התוצאה נכתבת מעל הספרה האחרונה במספר 👆" : "חסרה ספרת האחדות (המשבצת הימנית)");
    correct = game.board.isCorrect();
  }
  game.attempts += 1;
  correct ? onCorrect() : onWrong();
}

function checkChoice(i, btn) {
  if (game.locked || game.waiting || btn.disabled) return;
  game.attempts += 1;
  game.chosen = btn;
  if (i === game.q.answerIndex) {
    btn.classList.add("right");
    onCorrect();
  } else {
    btn.classList.add("wrong");
    btn.disabled = true;
    onWrong();
  }
}

function nudge(msg) {
  setFeedback(msg, "info");
  const el = game.q.kind === "vertical" ? game.board.el : $("#blank");
  el.classList.remove("shake");
  void el.offsetWidth;
  el.classList.add("shake");
}

function onCorrect() {
  const p = profile();
  const q = game.q;
  const firstTry = game.attempts === 1;
  stopTimer();
  game.locked = true;
  if (firstTry) game.streak += 1;
  game.maxStreak = Math.max(game.maxStreak, game.streak);
  p.bestStreak = Math.max(p.bestStreak, game.streak);
  const stageBonus = 2 * (progressOf(p, q.mode).stage || 0);
  let pts;
  if (q.kind === "vertical") {
    pts = verticalPoints(q, firstTry) + stageBonus;
    p.stats.vertical += 1;
    game.board.mark();
    game.board.setDisabled(true);
  } else {
    const fast = timerOn() && performance.now() - game.startedAt < game.speedLimit;
    pts = factPoints({ firstTry, streak: game.streak, fast, base: (q.base || 10) + stageBonus });
    if (p.weak[q.key]) p.weak[q.key] = Math.max(0, p.weak[q.key] - 1) || undefined;
    if (q.kind === "fact") $("#blank").classList.add("right");
    else if (!q.choices) $("#blank")?.classList.add("right");
  }
  if (q.op === "÷") p.stats.division += 1;
  p.stats.correct += 1;
  p.stats.answered += 1;
  p.stats.byMode[q.mode] = (p.stats.byMode[q.mode] || 0) + 1;
  const before = levelInfo(p.points).level;
  p.points += pts;
  game.points += pts;
  game.correct += 1;
  game.results[game.index] = true;
  const fresh = checkLiveBadges(p);
  game.newBadges.push(...fresh);
  persist();
  play("correct");
  confetti(game.streak >= 5 ? 40 : 18);
  const streakTxt = game.streak >= 3 ? ` <span class="streak-pop">🔥 <bdi>${game.streak}</bdi> ברצף!</span>` : "";
  setFeedback(`${praise(p.gender)} <b class="plus">+<bdi>${pts}</bdi></b>${streakTxt}`, "good");
  const after = levelInfo(p.points, p.gender);
  if (after.level > before) {
    play("fanfare");
    const newAvatars = AVATARS.filter(([, l]) => l === after.level).map(([e]) => e).join(" ");
    toast(`${gt(p.gender, "עלית", "עלית")} לרמה ${after.level}! ${after.emoji} ${after.title}${newAvatars ? `<br>דמויות חדשות: ${newAvatars}` : ""}`);
  } else if (fresh.length) toast(`תג חדש! ${fresh.map((b) => `${b.emoji} ${b.name}`).join(", ")}`);
  renderGameTop();
  game.autoNext = setTimeout(advance, q.kind === "fact" ? 1100 : 1700);
  game.waiting = true;
  $("#btn-hint").hidden = true;
  setCheckKey(true);
}

function onWrong() {
  const p = profile();
  const q = game.q;
  const young = p.track === "young";
  game.streak = 0;
  play("wrong");
  renderGameTop();
  if (q.kind !== "vertical") {
    if (!q.choices) $("#blank").classList.add("wrong");
    // a second try with a hint: always for the younger child, and for choice questions with 3+ options
    if ((young || (q.choices && q.choices.length > 2)) && game.attempts === 1) {
      game.answer = "";
      if (!q.choices) $("#answer-text").textContent = "";
      setFeedback(gt(p.gender, "כמעט! נסה שוב 💡", "כמעט! נסי שוב 💡"), "info");
      showHint();
      return;
    }
    stopTimer();
    if (q.kind === "fact" && (q.op === "×" || q.op === "÷") && q.mode === "facts") p.weak[q.key] = (p.weak[q.key] || 0) + 2;
    if (q.choices) {
      document.querySelectorAll(".choice").forEach((b, i) => {
        b.disabled = true;
        if (i === q.answerIndex) b.classList.add("right");
      });
    } else {
      $("#answer-text").innerHTML = `<s>${esc(game.answer)}</s> <span class="fix">${q.answer}</span>`;
    }
    $("#explain").innerHTML = q.kind === "fact" ? factExplanation(q, young) : q.explain;
  } else {
    game.board.mark();
    if (game.attempts === 1) {
      setFeedback(gt(p.gender, "כמעט! הספרות באדום לא נכונות. נסה לתקן 🔍", "כמעט! הספרות באדום לא נכונות. נסי לתקן 🔍"), "info");
      return;
    }
    game.board.setDisabled(true);
    const ex = $("#explain");
    ex.innerHTML = `<h4>ככה פותרים:</h4>`;
    ex.appendChild(renderSolution(q));
  }
  setTimeout(() => $("#explain")?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 50);
  p.stats.answered += 1;
  game.results[game.index] = false;
  persist();
  game.waiting = true;
  $("#btn-hint").hidden = true;
  setFeedback(encourage(p.gender), "soft");
  setCheckKey(true);
  game.scratch.resize();
}

function showHint() {
  const q = game.q;
  if (game.hintShown || q.kind === "vertical") return;
  const html = q.kind === "fact" ? factHint(q, profile().track === "young") : q.hint;
  if (!html) return;
  game.hintShown = true;
  $("#explain").innerHTML = `<div class="hint">${html}</div>`;
  game.scratch.resize();
}

function advance() {
  clearTimeout(game.autoNext);
  game.index += 1;
  if (game.index >= game.total) return endRound();
  nextQuestion();
}

function endRound() {
  const p = profile();
  const stages = stagesOf(game.mode, p.track);
  const res = finishRound(p, { mode: game.mode, correct: game.correct, total: game.total, points: game.points, maxStreak: game.maxStreak }, stages.length);
  persist();
  const badges = [...game.newBadges, ...res.newBadges];
  const g = p.gender;
  const ratio = res.accuracy;
  const stars = ratio === 1 ? 3 : ratio >= 0.7 ? 2 : 1;
  const headline = ratio === 1 ? gt(g, "מושלם! אתה אלוף!", "מושלם! את אלופה!") : ratio >= 0.7 ? "עבודה מצוינת!" : "כל הכבוד שהתאמנת! כל סיבוב משפר 💪";
  const st = stages.length ? p.progress[game.mode].stage : 0;
  const nextMsg = !stages.length ? ""
    : res.unlocked ? `<div class="unlock">🔓 נפתח שלב חדש: <b>${stages[st].name}</b></div>`
    : st === stages.length - 1 && ratio >= 0.8 ? `<div class="unlock">👑 ${gt(g, "סיימת", "סיימת")} את כל השלבים כאן!</div>`
    : ratio < 0.8 ? `<p class="muted">עוד סיבוב עם <bdi>80%</bdi> הצלחה ונפתח את השלב הבא 💪</p>` : "";
  $("#s-summary").innerHTML = `
    <div class="summary card">
      <div class="stars">${"⭐".repeat(stars)}${"☆".repeat(3 - stars)}</div>
      <h2>${headline}</h2>
      <p class="big-num"><bdi>${game.correct}</bdi> מתוך <bdi>${game.total}</bdi> נכונות</p>
      <ul class="sum-list">
        <li>נקודות בסיבוב: <b>+<bdi>${game.points}</bdi></b></li>
        <li>בונוס סיום סיבוב${res.perfect ? " + סיבוב מושלם" : ""}: <b>+<bdi>${res.bonus}</bdi></b></li>
        <li>הרצף הכי ארוך: <b>🔥 <bdi>${game.maxStreak}</bdi></b></li>
      </ul>
      ${nextMsg}
      ${badges.length ? `<div class="new-badges"><h3>תגים חדשים</h3>${badges.map((b) => `<div class="badge got"><span>${b.emoji}</span><b>${b.name}</b></div>`).join("")}</div>` : ""}
      <div class="sum-actions">
        <button class="btn big" id="again">${res.unlocked ? "לשלב הבא 🚀" : "עוד סיבוב 🔁"}</button>
        <button class="btn ghost" id="to-home">לתפריט</button>
      </div>
    </div>`;
  const mode = game.mode;
  $("#again").onclick = () => startRound(mode);
  $("#to-home").onclick = renderHome;
  game = null;
  show("s-summary");
  if (ratio >= 0.7 || badges.length || res.unlocked) {
    play("fanfare");
    confetti(80);
  }
}

function quitRound() {
  if (!game) return renderHome();
  clearTimeout(game.autoNext);
  const go = () => { game = null; renderHome(); };
  if (game.index === 0 && !game.waiting) return go();
  confirmDialog("לצאת מהסיבוב? הנקודות שכבר צברת נשמרות.", "יציאה", go);
}

// ---------------------------------------------------------------- effects & dialogs

function confetti(n) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const host = $("#confetti");
  const colors = ["#f43f5e", "#f59e0b", "#10b981", "#3b82f6", "#a855f7", "#facc15"];
  for (let i = 0; i < n; i++) {
    const s = document.createElement("i");
    s.style.left = Math.random() * 100 + "vw";
    s.style.background = colors[i % colors.length];
    s.style.animationDelay = Math.random() * 0.3 + "s";
    s.style.animationDuration = 1 + Math.random() * 1.2 + "s";
    s.style.setProperty("--x", (Math.random() - 0.5) * 200 + "px");
    s.style.setProperty("--r", Math.random() * 720 + "deg");
    host.appendChild(s);
    setTimeout(() => s.remove(), 2600);
  }
}

let toastTimer;
function toast(html) {
  const t = $("#toast");
  t.innerHTML = html;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 3200);
}

function confirmDialog(text, okLabel, onOk) {
  const d = $("#dlg-confirm");
  $("#confirm-text").textContent = text;
  $("#confirm-ok").textContent = okLabel;
  $("#confirm-ok").onclick = () => { d.close(); onOk(); };
  d.showModal();
}

/** Open the "video" lesson for a practice type. fromHome: offer "practice now" at the end. */
function openLesson(mode, fromHome = false) {
  const p = profile();
  player ||= new LessonPlayer($("#dlg-video"));
  player.open(mode, {
    title: MODES[mode].name,
    narrate: state.sound,
    onPractice: fromHome ? () => startRound(mode) : null,
    onWatched: () => {
      p.stats.videos = (p.stats.videos || 0) + 1;
      const fresh = checkLiveBadges(p);
      persist();
      if (fresh.length) toast(`תג חדש! ${fresh.map((b) => `${b.emoji} ${b.name}`).join(", ")}`);
    },
  });
}

function openBadges() {
  const p = profile();
  $("#badges-list").innerHTML = BADGES.map((b) => {
    const got = p.badges.includes(b.id);
    return `<div class="badge ${got ? "got" : ""}"><span>${got ? b.emoji : "🔒"}</span><b>${b.name}</b><small>${b.desc}</small></div>`;
  }).join("");
  $("#dlg-badges").showModal();
}

function openAvatars() {
  const p = profile();
  const lv = levelInfo(p.points).level;
  const box = $("#avatars-list");
  box.innerHTML = AVATARS.map(([e, l]) => {
    const open = l <= lv;
    return `<button class="avatar-opt ${e === p.avatar ? "on" : ""}" data-e="${e}" ${open ? "" : "disabled"}>
      <span>${open ? e : "🔒"}</span>${open ? "" : `<small>רמה <bdi>${l}</bdi></small>`}</button>`;
  }).join("");
  box.querySelectorAll(".avatar-opt:not([disabled])").forEach((b) =>
    b.addEventListener("click", () => {
      p.avatar = b.dataset.e;
      persist();
      $("#dlg-avatars").close();
      renderHome();
    })
  );
  $("#dlg-avatars").showModal();
}

function openParent() {
  const box = $("#parent-body");
  box.innerHTML = `
    <label class="row"><span>🔊 צלילים</span><input type="checkbox" id="pp-sound" ${state.sound ? "checked" : ""}></label>
    ${PROFILE_IDS.map((id) => {
      const p = state.profiles[id];
      const opt = (stages, cur) => stages.map((s, i) => `<option value="${i}" ${i === cur ? "selected" : ""}>${i + 1}. ${s.name}</option>`).join("");
      const stageSelects = modesFor(p.track).filter((m) => MODES[m].stages).map((m) =>
        `<label class="col">${MODES[m].icon} ${MODES[m].name} <select data-f="stage" data-mode="${m}">${opt(stagesOf(m, p.track), progressOf(p, m).stage)}</select></label>`).join("");
      return `<fieldset data-id="${id}">
        <legend>${esc(p.avatar)} ${esc(p.name)}</legend>
        <label class="col">שם <input type="text" data-f="name" value="${esc(p.name)}" maxlength="16"></label>
        <label class="col">דמות <select data-f="avatar">${AVATARS.map(([a]) => `<option ${a === p.avatar ? "selected" : ""}>${a}</option>`).join("")}</select></label>
        <details><summary>שלבים</summary>${stageSelects}</details>
        <label class="row"><span>⏱️ שעון מהירות (נותן בונוס, לא פוסל)</span><input type="checkbox" data-f="timer" ${p.settings.timer ? "checked" : ""}></label>
        <label class="row"><span>💡 כפתור רמז</span><input type="checkbox" data-f="hints" ${p.settings.hints ? "checked" : ""}></label>
        <label class="row"><span>📝 שורות ביניים בכפל דו-ספרתי במאונך</span><input type="checkbox" data-f="steps" ${p.settings.steps ? "checked" : ""}></label>
        <p class="muted small">⭐ <bdi>${p.points}</bdi> נקודות · <bdi>${p.stats.correct}</bdi> נכונות מתוך <bdi>${p.stats.answered}</bdi> · <bdi>${p.stats.rounds}</bdi> סיבובים</p>
        <button class="btn danger small-btn" data-reset="${id}">איפוס ההתקדמות של ${esc(p.name)}</button>
      </fieldset>`;
    }).join("")}`;
  $("#pp-sound").onchange = (e) => { state.sound = e.target.checked; setSoundEnabled(state.sound); persist(); renderSoundBtn(); };
  box.querySelectorAll("fieldset").forEach((fs) => {
    const p = state.profiles[fs.dataset.id];
    fs.querySelectorAll("[data-f]").forEach((el) =>
      el.addEventListener("change", () => {
        const f = el.dataset.f;
        if (f === "name") p.name = el.value.trim() || defaultProfile(p.id).name;
        else if (f === "avatar") p.avatar = el.value;
        else if (f === "stage") p.progress[el.dataset.mode] = { stage: Number(el.value), good: 0 };
        else p.settings[f] = el.checked;
        persist();
      })
    );
  });
  box.querySelectorAll("[data-reset]").forEach((b) =>
    b.addEventListener("click", () => {
      const id = b.dataset.reset;
      confirmDialog(`למחוק את כל הנקודות, התגים וההתקדמות של ${state.profiles[id].name}? אי אפשר לבטל.`, "מחיקה", () => {
        const { name, avatar } = state.profiles[id];
        state.profiles[id] = { ...defaultProfile(id), name, avatar };
        persist();
        openParent();
      });
    })
  );
  const d = $("#dlg-parent");
  if (!d.open) d.showModal();
}

// Parents: press and hold the gear for a moment (so a quick tap by a child does nothing).
function setupParentButton() {
  const btn = $("#btn-parent");
  let timer;
  const start = (e) => {
    e.preventDefault();
    btn.classList.add("holding");
    timer = setTimeout(() => { btn.classList.remove("holding"); openParent(); }, 1200);
  };
  const cancel = () => {
    if (btn.classList.contains("holding")) toast("להגדרות הורים: לוחצים ומחזיקים ⚙️");
    btn.classList.remove("holding");
    clearTimeout(timer);
  };
  btn.addEventListener("pointerdown", start);
  btn.addEventListener("pointerup", cancel);
  btn.addEventListener("pointerleave", cancel);
  btn.addEventListener("contextmenu", (e) => e.preventDefault());
}

function renderSoundBtn() {
  const b = $("#btn-sound");
  b.textContent = state.sound ? "🔊" : "🔇";
  b.setAttribute("aria-label", state.sound ? "השתקה" : "הפעלת צלילים");
}

// ---------------------------------------------------------------- install

const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

function setupInstall() {
  const btn = $("#btn-install");
  btn.hidden = isStandalone();
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstall = e;
    btn.hidden = false;
  });
  window.addEventListener("appinstalled", () => {
    btn.hidden = true;
    toast("האפליקציה הותקנה! 🎉");
  });
  btn.onclick = async () => {
    if (deferredInstall) {
      deferredInstall.prompt();
      await deferredInstall.userChoice.catch(() => {});
      deferredInstall = null;
      return;
    }
    $("#install-ios").hidden = !isIOS();
    $("#install-android").hidden = isIOS();
    $("#dlg-install").showModal();
  };
}

// ---------------------------------------------------------------- wiring

function setupKeypad() {
  $("#keypad").addEventListener("click", (e) => {
    const k = e.target.closest("[data-k]")?.dataset.k;
    if (k) onKey(k);
  });
  document.addEventListener("keydown", (e) => {
    if (!game || document.querySelector("dialog[open]")) return;
    if (/^[0-9]$/.test(e.key)) onKey(e.key);
    else if (e.key === "Backspace") onKey("back");
    else if (e.key === "Enter") onKey("ok");
    else if (game.board && (e.key === "ArrowLeft" || e.key === "ArrowRight")) game.board.move(e.key === "ArrowRight" ? 1 : -1);
    else return;
    e.preventDefault();
  });
  $("#btn-quit").onclick = quitRound;
  $("#btn-hint").onclick = showHint;
  $("#btn-video").onclick = () => game && openLesson(game.q.mode);
  $("#btn-next").onclick = () => game?.waiting && advance();
  $("#btn-scratch").onclick = () => {
    const on = !game.scratch.active;
    game.scratch.setActive(on);
    $("#btn-scratch").classList.toggle("on", on);
    $("#btn-scratch-clear").hidden = !on;
  };
  $("#btn-scratch-clear").onclick = () => game.scratch.clear();
}

function init() {
  renderSoundBtn();
  $("#btn-sound").onclick = () => {
    state.sound = !state.sound;
    setSoundEnabled(state.sound);
    persist();
    renderSoundBtn();
    play("tap");
  };
  $("#btn-home").onclick = () => (activeId ? (game ? quitRound() : renderHome()) : renderProfiles());
  document.querySelectorAll("dialog [data-close]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));
  $("#dlg-parent").addEventListener("close", () => (activeId ? renderHome() : renderProfiles()));
  setupParentButton();
  setupInstall();
  setupKeypad();
  requestPersistence();
  renderProfiles();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
}

init();

// Automated browser checks only (?debug): lets a test script read the current question.
if (location.search.includes("debug")) window.__mathGame = () => game;

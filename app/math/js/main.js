// UI: screens, game loop, keypad, parent settings, install help.

import { FACT_STAGES, VERTICAL_STAGES, allowedOps, makeFactQuestion, makeVerticalQuestion } from "./curriculum.js";
import {
  ROUND_LENGTH, SPEED_SECONDS, BADGES, gt, levelInfo, factPoints, verticalPoints, finishRound,
  checkLiveBadges, currentDayStreak, todayStr, praise, encourage,
} from "./game.js";
import { loadState, saveState, defaultProfile, PROFILE_IDS, requestPersistence } from "./storage.js";
import { VerticalBoard, renderSolution } from "./vertical.js";
import { factHint, factExplanation } from "./hints.js";
import { Scratchpad } from "./scratch.js";
import { play, setSoundEnabled } from "./sound.js";

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const state = loadState();
let activeId = null;
let game = null;
let deferredInstall = null;

const profile = () => state.profiles[activeId];
const persist = () => saveState(state);
const stagesFor = (mode, p) => (mode === "facts" ? FACT_STAGES : VERTICAL_STAGES)[p.track];
const MODE_NAMES = { facts: "כפל וחילוק 1 עד 10", vertical: "כפל וחילוק במאונך" };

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
  const modeCard = (mode, icon, desc) => {
    const stages = stagesFor(mode, p);
    const st = p.progress[mode].stage;
    const good = p.progress[mode].good;
    const last = st === stages.length - 1;
    return `<div class="mode-card">
      <div class="mode-icon">${icon}</div>
      <div class="mode-body">
        <h3>${MODE_NAMES[mode]}</h3>
        <p class="muted small">${desc}</p>
        <p class="stage">שלב <bdi>${st + 1}</bdi> מתוך <bdi>${stages.length}</bdi>: <b>${stages[st].name}</b></p>
        <div class="stage-dots" aria-hidden="true">${stages.map((_, i) => `<span class="${i < st ? "done" : i === st ? "now" : ""}"></span>`).join("")}</div>
        ${last ? "" : `<p class="muted small">${good ? "עוד סיבוב טוב אחד ונפתח שלב חדש! 🔓" : "שני סיבובים עם 80% הצלחה פותחים שלב חדש"}</p>`}
      </div>
      <button class="btn big start" data-mode="${mode}">${gt(g, "שחק", "שחקי")} ▶</button>
    </div>`;
  };
  const ops = p.settings.ops;
  $("#s-home").innerHTML = `
    <div class="home-top">
      <button class="btn ghost" id="switch-player">→ החלפת שחקן</button>
    </div>
    <div class="player-card">
      <div class="avatar">${esc(p.avatar)}</div>
      <div class="player-info">
        <div class="pname">${esc(p.name)}</div>
        <div class="plevel">${lv.emoji} רמה <bdi>${lv.level}</bdi>: ${lv.title}</div>
        <div class="progress" title="עוד ${lv.toNext} נקודות לרמה הבאה"><span style="width:${lv.pct}%"></span></div>
        <div class="muted small">עוד <bdi>${lv.toNext}</bdi> נקודות לרמה הבאה</div>
      </div>
    </div>
    <div class="stat-row">
      <div class="stat"><b>⭐ <bdi>${p.points}</bdi></b><span>נקודות</span></div>
      <div class="stat"><b>🔥 <bdi>${days}</bdi></b><span>ימים ברצף</span></div>
      <button class="stat" id="open-badges"><b>🏅 <bdi>${p.badges.length}</bdi></b><span>תגים</span></button>
      <div class="stat"><b>⚡ <bdi>${p.bestStreak}</bdi></b><span>שיא רצף</span></div>
    </div>
    <div class="chips" role="radiogroup" aria-label="סוג תרגילים">
      ${[["mix", "מעורב ✖️➗"], ["×", "רק כפל ✖️"], ["÷", "רק חילוק ➗"]]
        .map(([v, l]) => `<button class="chip ${ops === v ? "on" : ""}" data-ops="${v}" role="radio" aria-checked="${ops === v}">${l}</button>`).join("")}
    </div>
    ${modeCard("facts", "🔢", p.track === "young" ? "מתחילים מלוח הכפל הקטן ומתקדמים לאט עד 10" : "כל לוח הכפל, חילוק ומספר חסר")}
    ${modeCard("vertical", "📐", p.track === "young" ? "תרגילים במאונך עם מספרים נוחים" : "דו-ספרתי ותלת-ספרתי, בדיוק כמו במחברת")}
    ${p.history.length ? `<div class="card"><h3>סיבובים אחרונים</h3><ul class="history">
      ${p.history.slice(0, 5).map((h) => `<li><span>${h.mode === "facts" ? "🔢" : "📐"} ${h.date.split("-").reverse().slice(0, 2).join("/")}</span><span><bdi>${h.correct}/${h.total}</bdi> נכונות</span><span>⭐ <bdi>+${h.points}</bdi></span></li>`).join("")}
    </ul></div>` : ""}`;
  $("#switch-player").onclick = renderProfiles;
  $("#open-badges").onclick = openBadges;
  $("#s-home").querySelectorAll(".chip").forEach((c) =>
    c.addEventListener("click", () => {
      p.settings.ops = c.dataset.ops;
      persist();
      renderHome();
    })
  );
  $("#s-home").querySelectorAll(".start").forEach((b) => b.addEventListener("click", () => startRound(b.dataset.mode)));
  show("s-home");
}

// ---------------------------------------------------------------- game

function startRound(mode) {
  const p = profile();
  const stages = stagesFor(mode, p);
  const stage = stages[p.progress[mode].stage];
  let ops = allowedOps(stage.ops || (stage.div ? ["×", "÷"] : ["×"]), p.settings.ops);
  if (mode === "vertical" && !stage.div) ops = ["×"];
  game = {
    mode, stage, ops,
    total: ROUND_LENGTH[mode][p.track],
    index: 0, correct: 0, points: 0, streak: 0, maxStreak: 0,
    recent: new Set(), newBadges: [],
  };
  show("s-game");
  nextQuestion();
}

function nextQuestion() {
  const p = profile();
  game.attempts = 0;
  game.waiting = false;
  game.locked = false;
  game.answer = "";
  game.hintShown = false;
  game.q = game.mode === "facts"
    ? makeFactQuestion(game.stage, Math.random, { ops: game.ops, weak: p.weak, avoid: game.recent })
    : makeVerticalQuestion(game.stage, Math.random, { ops: game.ops, avoid: game.recent });
  game.recent.add(game.q.key);
  renderGameTop();
  setFeedback("");
  setCheckKey(false);
  const area = $("#problem");
  area.innerHTML = "";
  const content = document.createElement("div");
  content.className = "problem-content";
  area.appendChild(content);
  if (game.mode === "facts") {
    content.innerHTML = `<div class="fact" dir="ltr">${factTokens(game.q)}</div><div class="explain" id="explain"></div>`;
    game.board = null;
  } else {
    const q = game.q;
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
    tip.textContent = q.op === "×"
      ? "ממלאים מימין לשמאל, מהאחדות. המשבצות הקטנות למעלה הן לזכירה (לא נבדקות)."
      : q.hasRemainder ? "כותבים את התוצאה מעל הקו, משמאל לימין. אם נשאר משהו, רושמים אותו בשארית." : "כותבים את התוצאה מעל הקו, משמאל לימין.";
    content.appendChild(tip);
    const sol = document.createElement("div");
    sol.id = "explain";
    sol.className = "explain";
    content.appendChild(sol);
  }
  game.scratch = new Scratchpad(content);
  $("#btn-scratch").classList.remove("on");
  $("#btn-scratch-clear").hidden = true;
  $("#btn-hint").hidden = !(game.mode === "facts" && p.settings.hints);
  startTimer();
}

function factTokens(q) {
  const box = `<span class="blank" id="blank"><span id="answer-text"></span></span>`;
  const t = (k) => (q.missing === k ? box : `<span class="num">${q[k]}</span>`);
  return `${t("a")}<span class="op">${q.op}</span>${t("b")}<span class="op">=</span>${t("c")}`;
}

function renderGameTop() {
  const p = profile();
  $("#g-progress").innerHTML = Array.from({ length: game.total }, (_, i) =>
    `<span class="${i < game.index ? (game.results?.[i] ? "ok" : "bad") : i === game.index ? "now" : ""}"></span>`).join("");
  $("#g-streak").innerHTML = `🔥 <bdi>${game.streak}</bdi>`;
  $("#g-points").innerHTML = `⭐ <bdi>${p.points}</bdi>`;
}

function startTimer() {
  const bar = $("#timer");
  const p = profile();
  game.startedAt = performance.now();
  const on = game.mode === "facts" && p.settings.timer;
  bar.hidden = !on;
  if (!on) return;
  const span = bar.firstElementChild;
  span.style.transition = "none";
  span.style.width = "100%";
  requestAnimationFrame(() => requestAnimationFrame(() => {
    span.style.transition = `width ${SPEED_SECONDS[p.track]}s linear`;
    span.style.width = "0%";
  }));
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
}

function onKey(k) {
  if (!game || $("#s-game").hidden) return;
  if (k === "ok") return game.waiting ? advance() : check();
  if (game.locked || game.waiting) return;
  play("tap");
  if (game.mode === "facts") {
    if (k === "back") game.answer = game.answer.slice(0, -1);
    else if (game.answer.length < 3) game.answer = (game.answer === "0" ? "" : game.answer) + k;
    $("#answer-text").textContent = game.answer;
    $("#blank").classList.remove("wrong");
  } else if (k === "back") game.board.back();
  else game.board.type(k);
}

function check() {
  if (game.locked || game.waiting) return;
  const p = profile();
  const q = game.q;
  let correct;
  if (game.mode === "facts") {
    if (!game.answer) return nudge(gt(p.gender, "כתוב תשובה במקלדת 👇", "כתבי תשובה במקלדת 👇"));
    correct = Number(game.answer) === q.answer;
  } else {
    const r = game.board.read();
    if (r.status === "empty") return nudge(gt(p.gender, "עוד לא כתבת תשובה 🙂", "עוד לא כתבת תשובה 🙂"));
    if (r.status === "gap") return nudge("יש משבצת ריקה באמצע המספר");
    if (r.status === "short")
      return nudge(game.q.op === "÷" ? "הספרה האחרונה של התוצאה נכתבת מעל הספרה האחרונה במספר 👆" : "חסרה ספרת האחדות (המשבצת הימנית)");
    correct = game.board.isCorrect();
  }
  game.attempts += 1;
  correct ? onCorrect() : onWrong();
}

function nudge(msg) {
  setFeedback(msg, "info");
  const el = game.mode === "facts" ? $("#blank") : game.board.el;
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
  let pts;
  if (game.mode === "facts") {
    const fast = p.settings.timer && performance.now() - game.startedAt < SPEED_SECONDS[p.track] * 1000;
    pts = factPoints({ firstTry, streak: game.streak, fast });
    if (p.weak[q.key]) p.weak[q.key] = Math.max(0, p.weak[q.key] - 1) || undefined;
    $("#blank").classList.add("right");
  } else {
    pts = verticalPoints(q, firstTry);
    p.stats.vertical += 1;
    game.board.mark();
    game.board.setDisabled(true);
  }
  if (q.op === "÷") p.stats.division += 1;
  p.stats.correct += 1;
  p.stats.answered += 1;
  p.points += pts;
  game.points += pts;
  game.correct += 1;
  (game.results ||= [])[game.index] = true;
  const fresh = checkLiveBadges(p);
  game.newBadges.push(...fresh);
  persist();
  play("correct");
  confetti(game.streak >= 5 ? 40 : 18);
  const streakTxt = game.streak >= 3 ? ` <span class="streak-pop">🔥 <bdi>${game.streak}</bdi> ברצף!</span>` : "";
  setFeedback(`${praise(p.gender)} <b class="plus">+<bdi>${pts}</bdi></b>${streakTxt}`, "good");
  if (fresh.length) toast(`תג חדש! ${fresh.map((b) => `${b.emoji} ${b.name}`).join(", ")}`);
  renderGameTop();
  game.autoNext = setTimeout(advance, game.mode === "facts" ? 1100 : 1600);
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
  if (game.mode === "facts") {
    $("#blank").classList.add("wrong");
    if (young && game.attempts === 1) {
      // one more try for the younger child, with a hint
      game.answer = "";
      $("#answer-text").textContent = "";
      setFeedback("כמעט! הנה רמז, נסה שוב 💡", "info");
      showHint();
      return;
    }
    stopTimer();
    p.weak[q.key] = (p.weak[q.key] || 0) + 2;
    $("#answer-text").innerHTML = `<s>${esc(game.answer)}</s> <span class="fix">${q.answer}</span>`;
    $("#explain").innerHTML = factExplanation(q, young);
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
    setTimeout(() => ex.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }
  p.stats.answered += 1;
  (game.results ||= [])[game.index] = false;
  persist();
  game.waiting = true;
  $("#btn-hint").hidden = true;
  setFeedback(encourage(p.gender), "soft");
  setCheckKey(true);
  game.scratch.resize();
}

function showHint() {
  if (game.mode !== "facts" || game.hintShown) return;
  game.hintShown = true;
  $("#explain").innerHTML = `<div class="hint">${factHint(game.q, profile().track === "young")}</div>`;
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
  const stages = stagesFor(game.mode, p);
  const res = finishRound(p, { mode: game.mode, correct: game.correct, total: game.total, points: game.points, maxStreak: game.maxStreak }, stages.length);
  persist();
  const badges = [...game.newBadges, ...res.newBadges];
  const g = p.gender;
  const ratio = res.accuracy;
  const stars = ratio === 1 ? 3 : ratio >= 0.7 ? 2 : 1;
  const headline = ratio === 1 ? gt(g, "מושלם! אתה אלוף!", "מושלם! את אלופה!") : ratio >= 0.7 ? "עבודה מצוינת!" : gt(g, "כל הכבוד שהתאמנת! כל סיבוב משפר 💪", "כל הכבוד שהתאמנת! כל סיבוב משפר 💪");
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
      ${res.unlocked ? `<div class="unlock">🔓 נפתח שלב חדש: <b>${stages[p.progress[game.mode].stage].name}</b></div>` : ""}
      ${badges.length ? `<div class="new-badges"><h3>תגים חדשים</h3>${badges.map((b) => `<div class="badge got"><span>${b.emoji}</span><b>${b.name}</b></div>`).join("")}</div>` : ""}
      <div class="sum-actions">
        <button class="btn big" id="again">עוד סיבוב 🔁</button>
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
  toastTimer = setTimeout(() => (t.hidden = true), 3000);
}

function confirmDialog(text, okLabel, onOk) {
  const d = $("#dlg-confirm");
  $("#confirm-text").textContent = text;
  $("#confirm-ok").textContent = okLabel;
  $("#confirm-ok").onclick = () => { d.close(); onOk(); };
  d.showModal();
}

function openBadges() {
  const p = profile();
  $("#badges-list").innerHTML = BADGES.map((b) => {
    const got = p.badges.includes(b.id);
    return `<div class="badge ${got ? "got" : ""}"><span>${got ? b.emoji : "🔒"}</span><b>${b.name}</b><small>${b.desc}</small></div>`;
  }).join("");
  $("#dlg-badges").showModal();
}

function openParent() {
  const box = $("#parent-body");
  box.innerHTML = `
    <label class="row"><span>🔊 צלילים</span><input type="checkbox" id="pp-sound" ${state.sound ? "checked" : ""}></label>
    ${PROFILE_IDS.map((id) => {
      const p = state.profiles[id];
      const fs = FACT_STAGES[p.track], vs = VERTICAL_STAGES[p.track];
      const opt = (stages, cur) => stages.map((s, i) => `<option value="${i}" ${i === cur ? "selected" : ""}>${i + 1}. ${s.name}</option>`).join("");
      return `<fieldset data-id="${id}">
        <legend>${esc(p.avatar)} ${esc(p.name)}</legend>
        <label class="col">שם <input type="text" data-f="name" value="${esc(p.name)}" maxlength="16"></label>
        <label class="col">דמות <select data-f="avatar">${["👧", "👦", "🦄", "🐯", "🦊", "🐼", "🦖", "🚀", "⚽", "🎨", "🐱", "🐶"].map((a) => `<option ${a === p.avatar ? "selected" : ""}>${a}</option>`).join("")}</select></label>
        <label class="col">שלב בכפל וחילוק 1–10 <select data-f="facts">${opt(fs, p.progress.facts.stage)}</select></label>
        <label class="col">שלב במאונך <select data-f="vertical">${opt(vs, p.progress.vertical.stage)}</select></label>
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
        else if (f === "facts" || f === "vertical") p.progress[f] = { stage: Number(el.value), good: 0 };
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

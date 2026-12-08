// Lesson player: plays a lesson scene by scene like a short video,
// with Hebrew narration (the phone's built-in speech) and captions.

import { lessonsFor } from "./lessons.js";

const synth = typeof window !== "undefined" ? window.speechSynthesis : null;

function hebrewVoice() {
  if (!synth) return null;
  return synth.getVoices().find((v) => /^(he|iw)/i.test(v.lang)) || null;
}
// some browsers load voices late
synth?.addEventListener?.("voiceschanged", () => {});

export class LessonPlayer {
  constructor(dialog) {
    this.d = dialog;
    this.timer = null;
    this.token = 0;
    dialog.addEventListener("close", () => this.stop());
  }

  /** opts: { title, narrate, onPractice, onWatched } */
  open(mode, opts = {}) {
    this.lessons = lessonsFor(mode);
    if (!this.lessons.length) return false;
    this.opts = opts;
    this.narrate = opts.narrate !== false;
    this.d.innerHTML = `
      <div class="dlg-head"><h2>🎬 ${opts.title || "סרטון הסבר"}</h2><button class="icon-btn" data-x aria-label="סגירה">✕</button></div>
      <div class="dlg-body lp">
        ${this.lessons.length > 1 ? `<div class="lp-topics">${this.lessons.map((l, i) => `<button class="chip" data-l="${i}">${l.title}</button>`).join("")}</div>` : ""}
        <div class="lp-screen"><div class="lp-stage" id="lp-stage"></div></div>
        <div class="lp-bar" id="lp-bar"></div>
        <p class="lp-caption" id="lp-caption" aria-live="polite"></p>
        <div class="lp-controls">
          <button class="icon-btn" data-c="prev" aria-label="קודם">⏭</button>
          <button class="icon-btn play" data-c="play" aria-label="הפעלה או השהיה">⏸</button>
          <button class="icon-btn" data-c="next" aria-label="הבא">⏮</button>
          <button class="icon-btn" data-c="voice" aria-label="קריינות"></button>
        </div>
        <p class="muted small center" id="lp-voice-note" hidden>אין במכשיר הזה קול בעברית, אז מוצגות רק כתוביות.</p>
      </div>`;
    this.d.querySelector("[data-x]").onclick = () => this.d.close();
    this.d.querySelectorAll("[data-l]").forEach((b) => (b.onclick = () => this.load(Number(b.dataset.l))));
    this.d.querySelector('[data-c="prev"]').onclick = () => this.go(this.i - 1);
    this.d.querySelector('[data-c="next"]').onclick = () => this.go(this.i + 1);
    this.d.querySelector('[data-c="play"]').onclick = () => (this.playing ? this.pause() : this.resume());
    this.d.querySelector('[data-c="voice"]').onclick = () => {
      this.narrate = !this.narrate;
      this.renderVoiceBtn();
      this.go(this.i);
    };
    this.renderVoiceBtn();
    if (!this.d.open) this.d.showModal();
    this.load(0);
    return true;
  }

  renderVoiceBtn() {
    const b = this.d.querySelector('[data-c="voice"]');
    b.textContent = this.narrate ? "🗣️" : "🔇";
    b.classList.toggle("off", !this.narrate);
  }

  load(k) {
    this.k = k;
    this.lesson = this.lessons[k];
    this.d.querySelectorAll("[data-l]").forEach((b) => b.classList.toggle("on", Number(b.dataset.l) === k));
    this.d.querySelector("#lp-bar").innerHTML = this.lesson.scenes.map(() => `<span></span>`).join("");
    this.go(0);
  }

  go(i) {
    const scenes = this.lesson.scenes;
    if (i < 0) i = 0;
    if (i >= scenes.length) return this.end();
    this.stopTimers();
    this.i = i;
    const sc = scenes[i];
    const stage = this.d.querySelector("#lp-stage");
    stage.classList.remove("in");
    stage.innerHTML = sc.show;
    void stage.offsetWidth;
    stage.classList.add("in");
    this.d.querySelector("#lp-caption").textContent = sc.say;
    this.d.querySelectorAll("#lp-bar span").forEach((s, k) => (s.className = k < i ? "done" : k === i ? "now" : ""));
    this.setPlaying(true);
    this.speakThen(sc.say, () => this.go(i + 1));
  }

  speakThen(text, next) {
    const token = ++this.token;
    const done = () => {
      if (token !== this.token || !this.playing) return;
      this.timer = setTimeout(() => token === this.token && this.playing && next(), 900);
    };
    const reading = Math.max(3500, text.length * 75); // time to read the caption
    const voice = hebrewVoice();
    this.d.querySelector("#lp-voice-note").hidden = !(this.narrate && synth && !voice);
    if (this.narrate && synth && voice) {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = 0.92;
      u.onend = done;
      u.onerror = done;
      synth.speak(u);
      // safety net: some browsers never fire "end"
      this.safety = setTimeout(done, reading * 2.2);
    } else {
      this.timer = setTimeout(done, reading);
    }
  }

  setPlaying(on) {
    this.playing = on;
    const b = this.d.querySelector('[data-c="play"]');
    if (b) b.textContent = on ? "⏸" : "▶";
  }

  pause() {
    this.stopTimers();
    this.setPlaying(false);
  }

  resume() {
    if (this.ended) return this.load(this.k);
    this.go(this.i);
  }

  end() {
    this.stopTimers();
    this.setPlaying(false);
    this.ended = true;
    this.opts.onWatched?.(this.lesson.id);
    const next = this.k + 1 < this.lessons.length ? this.k + 1 : null;
    const stage = this.d.querySelector("#lp-stage");
    stage.innerHTML = `<div class="lp-end"><div class="big-emoji">🎉</div><p>סיימנו את "${this.lesson.title}"!</p>
      <div class="lp-end-actions">
        ${this.opts.onPractice ? `<button class="btn" data-e="practice">לתרגל עכשיו ▶</button>` : ""}
        ${next !== null ? `<button class="btn ghost" data-e="next">הנושא הבא: ${this.lessons[next].title}</button>` : ""}
        <button class="btn ghost" data-e="again">לצפות שוב 🔁</button>
      </div></div>`;
    this.d.querySelector("#lp-caption").textContent = "";
    this.d.querySelectorAll("#lp-bar span").forEach((s) => (s.className = "done"));
    stage.querySelector('[data-e="practice"]')?.addEventListener("click", () => { this.d.close(); this.opts.onPractice(); });
    stage.querySelector('[data-e="next"]')?.addEventListener("click", () => this.load(next));
    stage.querySelector('[data-e="again"]').addEventListener("click", () => this.load(this.k));
  }

  stopTimers() {
    this.ended = false;
    this.token++;
    clearTimeout(this.timer);
    clearTimeout(this.safety);
    synth?.cancel();
  }

  stop() {
    this.stopTimers();
    this.playing = false;
  }
}

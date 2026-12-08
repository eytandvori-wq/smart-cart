import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FACT_STAGES, VERTICAL_STAGES, makeFactQuestion, makeVerticalQuestion, longDivision, longMultiplication, allowedOps,
  longAddition, longSubtraction,
} from "../app/math/js/curriculum.js";
import { ADDSUB_STAGES, makeAddSubQuestion } from "../app/math/js/addsub.js";
import { ORDER_STAGES, makeOrderQuestion, evaluateSteps } from "../app/math/js/order.js";
import { WORD_STAGES, makeWordQuestion } from "../app/math/js/word.js";
import { GEO_STAGES, makeGeoQuestion } from "../app/math/js/geometry.js";
import { FRAC_STAGES, makeFracQuestion } from "../app/math/js/fractions.js";
import { MODES, modesFor, makeQuestion } from "../app/math/js/modes.js";
import { levelInfo, levelThreshold, factPoints, advanceStage, finishRound, updateDayStreak, currentDayStreak } from "../app/math/js/game.js";
import { defaultProfile, loadState, saveState } from "../app/math/js/storage.js";

// deterministic RNG
function seeded(seed) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

test("fact questions are correct and stay inside each stage", () => {
  const rng = seeded(1);
  for (const track of ["young", "older"]) {
    for (const stage of FACT_STAGES[track]) {
      for (let i = 0; i < 300; i++) {
        const q = makeFactQuestion(stage, rng);
        assert.ok(stage.ops.includes(q.op));
        if (q.op === "×") assert.equal(q.a * q.b, q.c);
        else { assert.equal(q.a / q.b, q.c); assert.ok(q.b > 0); }
        assert.equal(q.answer, q[q.missing]);
        assert.ok(stage.tables.includes(q.t));
        assert.ok(q.o >= (stage.minOther || 1) && q.o <= stage.maxOther);
        if (!stage.missing) assert.equal(q.missing, "c");
      }
    }
  }
});

test("the 7-year-old starts with small tables and multiplication only", () => {
  const s = FACT_STAGES.young[0];
  assert.deepEqual(s.ops, ["×"]);
  assert.ok(Math.max(...s.tables) <= 5 && s.maxOther <= 5);
  assert.equal(Math.max(...FACT_STAGES.young.at(-1).tables), 10);
});

test("operation filter falls back to what the stage allows", () => {
  assert.deepEqual(allowedOps(["×"], "÷"), ["×"]);
  assert.deepEqual(allowedOps(["×", "÷"], "÷"), ["÷"]);
  assert.deepEqual(allowedOps(["×", "÷"], "mix"), ["×", "÷"]);
});

test("weak facts are asked again", () => {
  const stage = FACT_STAGES.older[0];
  const rng = seeded(7);
  let hits = 0;
  for (let i = 0; i < 400; i++) if (makeFactQuestion(stage, rng, { weak: { "×|7|8": 3 } }).key === "×|7|8") hits++;
  assert.ok(hits > 60, `weak fact asked ${hits} times`);
});

test("vertical questions match their stage", () => {
  const rng = seeded(3);
  for (const track of ["young", "older"]) {
    for (const stage of VERTICAL_STAGES[track]) {
      for (let i = 0; i < 300; i++) {
        const q = makeVerticalQuestion(stage, rng);
        if (q.op === "+") {
          assert.equal(q.answer, q.a + q.b);
          assert.equal(String(q.a).length, stage.add.a);
        } else if (q.op === "−") {
          assert.equal(q.answer, q.a - q.b);
          assert.ok(q.answer > 0);
          assert.equal(String(q.a).length, stage.sub.a);
          if (stage.sub.noBorrow) assert.deepEqual(longSubtraction(q.a, q.b).changed.filter(Boolean), []);
        } else if (q.op === "×") {
          assert.equal(q.answer, q.a * q.b);
          const aLens = [].concat(stage.mul.a);
          assert.ok(aLens.includes(String(q.a).length));
          assert.equal(String(q.b).length, stage.mul.b);
          if (stage.mul.noCarry) for (const d of String(q.a)) assert.ok(Number(d) * q.b < 10, `carry in ${q.a}×${q.b}`);
        } else {
          assert.ok(stage.div, "division only where the stage has it");
          assert.equal(String(q.a).length, stage.div.n);
          assert.ok(q.b >= stage.div.dMin && q.b <= stage.div.dMax);
          assert.equal(q.answer * q.b + q.remainder, q.a);
          assert.ok(q.answer >= 1);
          if (stage.div.kind !== "remainder") assert.equal(q.remainder, 0);
          if (stage.div.kind === "simple") for (const d of String(q.a)) assert.equal(Number(d) % q.b, 0);
        }
      }
    }
  }
});

test("long division steps", () => {
  const r = longDivision(432, 4);
  assert.equal(r.quotient, 108);
  assert.equal(r.remainder, 0);
  assert.deepEqual(r.steps.map((s) => s.q), [1, 0, 8]);
  const r2 = longDivision(132, 4);
  assert.equal(r2.quotient, 33);
  assert.equal(r2.steps[0].col, 1); // 1 < 4, start from 13
  const r3 = longDivision(745, 23);
  assert.equal(r3.quotient, 32);
  assert.equal(r3.remainder, 9);
  for (let n = 10; n < 1000; n += 7) for (const d of [2, 3, 7, 9, 12, 25]) {
    const x = longDivision(n, d);
    assert.equal(x.quotient, Math.floor(n / d));
    assert.equal(x.remainder, n % d);
  }
});

test("long multiplication rows and carries", () => {
  const r = longMultiplication(47, 6);
  assert.equal(r.result, 282);
  assert.equal(r.rows[0].carries[1], 4);
  const r2 = longMultiplication(123, 45);
  assert.deepEqual(r2.rows.map((x) => x.value), [615, 492]);
  assert.equal(r2.result, 5535);
});

test("levels and points", () => {
  assert.equal(levelInfo(0).level, 1);
  assert.equal(levelInfo(99).level, 1);
  assert.equal(levelInfo(100).level, 2);
  assert.equal(levelInfo(levelThreshold(5)).level, 5);
  assert.equal(levelInfo(100, "f").title, "אפרוחית החשבון");
  assert.equal(factPoints({ firstTry: true, streak: 1, fast: false }), 10);
  assert.equal(factPoints({ firstTry: true, streak: 5, fast: true }), 20);
  assert.equal(factPoints({ firstTry: false, streak: 0, fast: false }), 5);
});

test("a good round unlocks the next stage", () => {
  let r = advanceStage({ stage: 0, good: 0 }, 0.9, 3);
  assert.equal(r.unlocked, true);
  assert.equal(r.progress.stage, 1);
  r = advanceStage(r.progress, 0.6, 3);
  assert.equal(r.unlocked, false);
  // never past the last stage
  r = advanceStage({ stage: 2, good: 0 }, 1, 3);
  assert.equal(r.progress.stage, 2);
});

test("day streak", () => {
  let d = { count: 0, last: null };
  d = updateDayStreak(d, "2026-12-01");
  d = updateDayStreak(d, "2026-12-02");
  d = updateDayStreak(d, "2026-12-02");
  assert.equal(d.count, 2);
  assert.equal(currentDayStreak(d, "2026-12-03"), 2);
  assert.equal(currentDayStreak(d, "2026-12-05"), 0);
  d = updateDayStreak(d, "2026-12-05");
  assert.equal(d.count, 1);
});

test("finishing a round updates points, history and badges", () => {
  const p = defaultProfile("boy");
  const res = finishRound(p, { mode: "facts", correct: 10, total: 10, points: 120, maxStreak: 10 }, 8, "2026-12-08");
  assert.equal(res.perfect, true);
  assert.equal(p.points, 50);
  assert.ok(p.badges.includes("first_round") && p.badges.includes("perfect"));
  assert.equal(p.history[0].points, 170);
  assert.equal(p.progress.facts.stage, 1);
  assert.ok(res.unlocked);
});

test("storage round-trips and fills in new fields", () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const s = loadState(storage);
  s.profiles.girl.points = 42;
  delete s.profiles.boy.settings.steps;
  saveState(s, storage);
  const back = loadState(storage);
  assert.equal(back.profiles.girl.points, 42);
  assert.equal(back.profiles.boy.settings.steps, false);
  storage.setItem("math-quest-v1", "{not json");
  assert.equal(loadState(storage).profiles.girl.points, 0);
});

test("column addition and subtraction", () => {
  assert.equal(longAddition(47, 58).result, 105);
  assert.deepEqual(longAddition(47, 58).carries.filter(Boolean), [1, 1]);
  const s = longSubtraction(400, 123);
  assert.equal(s.result, 277);
  assert.deepEqual(s.top, [10, 9, 3]);
  for (let a = 100; a < 1000; a += 37) for (const b of [9, 58, 99]) {
    const r = longSubtraction(a, b);
    const digits = r.notes.map((n) => n.diff).reverse().join("");
    assert.equal(Number(digits), a - b);
  }
});

test("addition and subtraction questions", () => {
  const rng = seeded(11);
  for (const track of ["young", "older"]) for (const stage of ADDSUB_STAGES[track]) for (let i = 0; i < 300; i++) {
    const q = makeAddSubQuestion(stage, rng);
    assert.equal(q.op === "+" ? q.a + q.b : q.a - q.b, q.c);
    assert.ok(q.c >= 0 && q.a > 0 && q.b > 0, JSON.stringify(q));
    assert.equal(q.answer, q[q.missing]);
  }
  // the first stage stays within 10
  for (let i = 0; i < 200; i++) assert.ok(makeAddSubQuestion(ADDSUB_STAGES.young[0], rng).c <= 10);
});

test("order of operations: evaluation and generated questions", () => {
  assert.equal(evaluateSteps("2 + 3 × 4").value, 14);
  assert.equal(evaluateSteps("(2 + 3) × 4").value, 20);
  assert.equal(evaluateSteps("20 − 12 ÷ 3").value, 16);
  assert.equal(evaluateSteps("8 − 3 − 2").value, 3);
  assert.equal(evaluateSteps("2 × (3 + 4 × 5)").value, 46);
  assert.equal(evaluateSteps("7 ÷ 2"), null); // not whole
  assert.deepEqual(evaluateSteps("2 + 3 × 4").steps.map((s) => s.calc), ["3 × 4 = 12", "2 + 12 = 14"]);
  const rng = seeded(5);
  for (const track of ["young", "older"]) for (const stage of ORDER_STAGES[track]) for (let i = 0; i < 100; i++) {
    const q = makeOrderQuestion(stage, rng);
    const expr = q.key;
    assert.equal(evaluateSteps(expr).value, q.answer);
    assert.ok(q.answer >= 0 && q.answer <= stage.limit);
  }
});

test("word problems have whole positive answers", () => {
  const rng = seeded(9);
  for (const track of ["young", "older"]) for (const stage of WORD_STAGES[track]) for (let i = 0; i < 300; i++) {
    const q = makeWordQuestion(stage, rng);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0, q.html);
    assert.ok(!/undefined|NaN/.test(q.html + q.explain), q.html);
  }
});

test("geometry questions", () => {
  const rng = seeded(13);
  for (const track of ["young", "older"]) for (const stage of GEO_STAGES[track]) for (let i = 0; i < 200; i++) {
    const q = makeGeoQuestion(stage, rng);
    assert.ok(!/undefined|NaN/.test(q.html + q.explain), q.html);
    if (q.choices) {
      assert.ok(q.answerIndex >= 0 && q.answerIndex < q.choices.length);
      assert.equal(new Set(q.choices).size, q.choices.length);
    } else assert.ok(Number.isInteger(q.answer) && q.answer > 0, q.html);
  }
});

test("fraction questions", () => {
  const rng = seeded(17);
  for (const stage of FRAC_STAGES.older) for (let i = 0; i < 200; i++) {
    const q = makeFracQuestion(stage, rng);
    assert.ok(!/undefined|NaN/.test(q.html + q.explain), q.html);
    if (q.choices) assert.ok(q.answerIndex >= 0);
    else { assert.ok(Number.isInteger(q.answer) && q.answer >= 0); assert.ok(q.html.includes("{{blank}}")); }
  }
});

test("every mode makes questions for each child, including the mix", () => {
  const rng = seeded(21);
  for (const id of ["boy", "girl"]) {
    const p = defaultProfile(id);
    const modes = modesFor(p.track);
    assert.equal(modes.includes("frac"), id === "girl");
    for (const m of modes) for (let i = 0; i < 30; i++) {
      const q = makeQuestion(m, p, rng);
      assert.ok(q.mode && MODES[q.mode]);
    }
    // the last stage of each mode works too
    for (const m of modes.filter((x) => MODES[x].stages)) {
      p.progress[m].stage = MODES[m].stages[p.track].length - 1;
      makeQuestion(m, p, rng);
    }
  }
});

test("every practice type except the mix has video lessons that render", async () => {
  const { LESSONS, lessonsFor } = await import("../app/math/js/lessons.js");
  for (const m of ["facts", "addsub", "vertical", "order", "word", "geo", "frac"]) {
    assert.ok(lessonsFor(m).length > 0, m);
    for (const l of lessonsFor(m)) {
      assert.ok(l.id && l.title && l.scenes.length >= 3, l.id);
      for (const sc of l.scenes) {
        assert.ok(sc.show && sc.say, l.id);
        assert.ok(!/undefined|NaN|\[\[/.test(sc.show + sc.say), `${l.id}: ${sc.say}`);
      }
    }
  }
  assert.equal(lessonsFor("mix").length, 0);
  const ids = Object.values(LESSONS).flat().map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length);
});

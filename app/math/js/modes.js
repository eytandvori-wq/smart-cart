// All practice modes in one place: name, stages per age track, round length and question maker.

import { FACT_STAGES, VERTICAL_STAGES, makeFactQuestion, makeVerticalQuestion } from "./curriculum.js";
import { ADDSUB_STAGES, makeAddSubQuestion } from "./addsub.js";
import { ORDER_STAGES, makeOrderQuestion } from "./order.js";
import { WORD_STAGES, makeWordQuestion } from "./word.js";
import { GEO_STAGES, makeGeoQuestion } from "./geometry.js";
import { FRAC_STAGES, makeFracQuestion } from "./fractions.js";

export const MODES = {
  facts: {
    name: "כפל וחילוק 1 עד 10", icon: "🔢", stages: FACT_STAGES, length: { young: 10, older: 10 },
    desc: { young: "לוח הכפל, מהקטן אל הגדול", older: "כל הלוח, מספר חסר ועד 12" },
    make: (stage, rng, ctx) => makeFactQuestion(stage, rng, { weak: ctx.weak, avoid: ctx.avoid }),
  },
  addsub: {
    name: "חיבור וחיסור", icon: "➕", stages: ADDSUB_STAGES, length: { young: 10, older: 10 },
    desc: { young: "מעד 10 ועד 1000", older: "חשבון בראש עד 10,000" },
    make: (stage, rng, ctx) => makeAddSubQuestion(stage, rng, ctx),
  },
  vertical: {
    name: "תרגילים במאונך", icon: "📐", stages: VERTICAL_STAGES, length: { young: 4, older: 5 },
    desc: { young: "חיבור, חיסור, כפל וחילוק במאונך", older: "דו, תלת וארבע ספרות, כמו במחברת" },
    make: (stage, rng, ctx) => makeVerticalQuestion(stage, rng, ctx),
  },
  order: {
    name: "סדר פעולות חשבון", icon: "🧩", stages: ORDER_STAGES, length: { young: 6, older: 8 },
    desc: { young: "מה עושים קודם?", older: "סוגריים, כפל וחילוק, חיבור וחיסור" },
    make: (stage, rng, ctx) => makeOrderQuestion(stage, rng, ctx),
  },
  word: {
    name: "בעיות מילוליות", icon: "📖", stages: WORD_STAGES, length: { young: 5, older: 6 },
    desc: { young: "סיפורים קצרים עם חשבון", older: "בעיות של שלב אחד ושני שלבים" },
    make: (stage, rng, ctx) => makeWordQuestion(stage, rng, ctx),
  },
  geo: {
    name: "גיאומטריה", icon: "🔷", stages: GEO_STAGES, length: { young: 6, older: 8 },
    desc: { young: "צורות, צלעות והיקף", older: "מצולעים, היקף, שטח וזוויות" },
    make: (stage, rng, ctx) => makeGeoQuestion(stage, rng, ctx),
  },
  frac: {
    name: "שברים", icon: "🍕", stages: FRAC_STAGES, length: { older: 8 },
    desc: { older: "שבר מכמות, שברים שקולים, השוואה וחיבור" },
    make: (stage, rng, ctx) => makeFracQuestion(stage, rng, ctx),
  },
  mix: {
    name: "אתגר מעורב", icon: "🎲", stages: null, length: { young: 8, older: 10 },
    desc: { young: "קצת מכל דבר, בשלב שלך", older: "קצת מכל דבר, בשלב שלך" },
  },
};

export const MODE_ORDER = ["facts", "addsub", "vertical", "order", "word", "geo", "frac", "mix"];

export const modesFor = (track) => MODE_ORDER.filter((id) => MODES[id].length[track]);
export const stagesOf = (id, track) => MODES[id].stages?.[track] || [];

/** Make one question for a mode at the child's current stage (mix: any other mode). */
export function makeQuestion(id, profile, rng = Math.random, avoid = new Set()) {
  let modeId = id;
  if (id === "mix") {
    const pool = modesFor(profile.track).filter((m) => m !== "mix" && m !== "vertical");
    modeId = pool[Math.floor(rng() * pool.length)];
  }
  const stage = stagesOf(modeId, profile.track)[profile.progress[modeId]?.stage || 0];
  const q = MODES[modeId].make(stage, rng, { weak: profile.weak, avoid });
  q.mode = modeId;
  return q;
}

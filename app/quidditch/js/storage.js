// Career progress, kept on this device only.
import { BROOMS, DIFFS, HOUSES, NATIONS, ROLES, STAGES, WORLD_START } from "./data.js";

const KEY = "quidditch-v1";
export const defaults = () => ({
  house: null, nation: null, role: "chaser", diff: "easy",
  stage: 0, broom: 0, titles: 0, sound: true, invert: false, assist: true, length: 1,
  stats: { played: 0, won: 0, goals: 0, saves: 0, hits: 0, catches: 0 },
});

export function clean(raw) {
  const d = defaults();
  if (!raw || typeof raw !== "object") return d;
  const has = (list, id) => list.some((x) => x.id === id);
  const int = (v, max) => (Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0);
  const s = { ...d };
  if (has(HOUSES, raw.house)) s.house = raw.house;
  if (has(NATIONS, raw.nation)) s.nation = raw.nation;
  if (has(ROLES, raw.role)) s.role = raw.role;
  if (has(DIFFS, raw.diff)) s.diff = raw.diff;
  s.stage = int(raw.stage, STAGES.length - 1);
  s.broom = int(raw.broom, BROOMS.length - 1);
  s.titles = int(raw.titles, 999);
  for (const k of ["sound", "invert", "assist"]) if (typeof raw[k] === "boolean") s[k] = raw[k];
  if ([0.6, 1, 1.5].includes(raw.length)) s.length = raw.length;
  for (const k of Object.keys(d.stats)) s.stats[k] = int(raw.stats?.[k], 1e9);
  return s;
}

export function load() {
  try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return defaults(); }
}
export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}

/** Apply a finished match. Returns what was unlocked, for the result screen. */
export function applyResult(state, stage, result) {
  const st = state.stats;
  st.played++;
  st.goals += result.goals; st.saves += result.saves; st.hits += result.hits; st.catches += result.catches;
  const out = { broom: null, champion: false, houseCup: false, advanced: false };
  if (!result.won) return out;
  st.won++;
  if (stage !== state.stage) return out; // replay of an older stage
  if (stage + 1 > state.broom && stage + 1 < BROOMS.length) { state.broom = stage + 1; out.broom = state.broom; }
  out.advanced = true;
  out.houseCup = stage === WORLD_START - 1;
  if (stage === STAGES.length - 1) {
    out.champion = true;
    state.titles++;
    state.stage = WORLD_START; // the next championship is harder
    state.nation = null; // and can be played with another team
  } else state.stage = stage + 1;
  return out;
}

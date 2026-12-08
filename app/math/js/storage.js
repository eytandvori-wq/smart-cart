// Everything is stored locally on this device (localStorage). No cloud, no account.

const KEY = "math-quest-v1";
export const PROFILE_IDS = ["girl", "boy"];

export function defaultProfile(id) {
  const young = id === "boy";
  return {
    id,
    name: young ? "בן 7" : "בת 10",
    avatar: young ? "👦" : "👧",
    gender: young ? "m" : "f",
    track: young ? "young" : "older",
    points: 0,
    badges: [],
    bestStreak: 0,
    day: { count: 0, last: null },
    stats: { answered: 0, correct: 0, vertical: 0, division: 0, rounds: 0, byMode: {}, videos: 0 },
    progress: Object.fromEntries(["facts", "addsub", "vertical", "order", "word", "geo", "frac"].map((m) => [m, { stage: 0, good: 0 }])),
    settings: { timer: false, hints: true, steps: !young, ops: "mix" },
    weak: {},
    history: [],
  };
}

export function defaultState() {
  return {
    sound: true,
    profiles: Object.fromEntries(PROFILE_IDS.map((id) => [id, defaultProfile(id)])),
  };
}

// Fill in fields added in later versions without losing saved progress.
function mergeDefaults(def, saved) {
  if (saved === undefined || saved === null) return def;
  if (typeof def !== "object" || Array.isArray(def) || def === null) return saved;
  const out = { ...saved };
  for (const k of Object.keys(def)) out[k] = mergeDefaults(def[k], saved[k]);
  return out;
}

export function loadState(storage = globalThis.localStorage) {
  try {
    const raw = storage && storage.getItem(KEY);
    if (!raw) return defaultState();
    return mergeDefaults(defaultState(), JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

export function saveState(state, storage = globalThis.localStorage) {
  try {
    storage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked (private mode): the game still works for this visit */
  }
}

/** Ask the browser not to clear our data under storage pressure (best effort). */
export function requestPersistence() {
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

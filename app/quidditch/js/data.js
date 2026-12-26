// Static game data: teams, career stages, brooms, roles, difficulty.
export const HOUSES = [
  { id: "gry", name: "גריפינדור", c1: "#a3182b", c2: "#f2b632", ink: "#ffffff" },
  { id: "sly", name: "סלית'רין", c1: "#11623f", c2: "#d3dbe0", ink: "#ffffff" },
  { id: "rav", name: "רייבנקלו", c1: "#1f4fa3", c2: "#c98a4b", ink: "#ffffff" },
  { id: "huf", name: "הפלפאף", c1: "#f3c01c", c2: "#2b2622", ink: "#241c08" },
];

// Ordered from weakest to strongest: the career takes the last seven that are not yours.
export const NATIONS = [
  { id: "isr", name: "ישראל", c1: "#ffffff", c2: "#1c55c4", ink: "#12336f" },
  { id: "nor", name: "נורווגיה", c1: "#c4162f", c2: "#ffffff", ink: "#ffffff" },
  { id: "sen", name: "סנגל", c1: "#0c8a4a", c2: "#fbe03a", ink: "#ffffff" },
  { id: "jpn", name: "יפן", c1: "#fafafa", c2: "#d01238", ink: "#8e0a25" },
  { id: "usa", name: "ארצות הברית", c1: "#28407e", c2: "#e0354a", ink: "#ffffff" },
  { id: "fra", name: "צרפת", c1: "#2447a8", c2: "#ffffff", ink: "#ffffff" },
  { id: "eng", name: "אנגליה", c1: "#f7f7f7", c2: "#c81a30", ink: "#961122" },
  { id: "bra", name: "ברזיל", c1: "#f7d51d", c2: "#12813f", ink: "#0b4a24" },
  { id: "per", name: "פרו", c1: "#d9252f", c2: "#ffffff", ink: "#ffffff" },
  { id: "irl", name: "אירלנד", c1: "#148a4e", c2: "#ffffff", ink: "#ffffff" },
  { id: "bul", name: "בולגריה", c1: "#b3122a", c2: "#1d1d1f", ink: "#ffffff" },
];

export const teamById = (id) => HOUSES.find((t) => t.id === id) || NATIONS.find((t) => t.id === id);

export const WORLD_START = 3; // the first stage played with a national team
export const STAGES = [
  { cup: "גביע הבתים", name: "משחק ראשון", sky: "day" },
  { cup: "גביע הבתים", name: "משחק שני", sky: "rain" },
  { cup: "גביע הבתים", name: "גמר הבתים", sky: "gold" },
  { cup: "מוקדמות המונדיאל", name: "מוקדמות א'", sky: "day" },
  { cup: "מוקדמות המונדיאל", name: "מוקדמות ב'", sky: "gold" },
  { cup: "מוקדמות המונדיאל", name: "משחק ההעפלה", sky: "rain" },
  { cup: "אליפות העולם", name: "שמינית גמר", sky: "day" },
  { cup: "אליפות העולם", name: "רבע גמר", sky: "gold" },
  { cup: "אליפות העולם", name: "חצי גמר", sky: "night" },
  { cup: "אליפות העולם", name: "גמר אליפות העולם", sky: "night" },
];

// Winning stage N unlocks broom N+1.
export const BROOMS = [
  { name: "מטאטא בית הספר", speed: 1.0, turn: 1.0, stam: 1.0, wood: "#7a5a3a", twig: "#a58a5a", metal: "#777777" },
  { name: "בלובוטל", speed: 1.03, turn: 1.04, stam: 1.05, wood: "#3f6f9c", twig: "#b79a62", metal: "#9fb4c4" },
  { name: "כוכב נופל", speed: 1.06, turn: 1.07, stam: 1.1, wood: "#8a4a2a", twig: "#d0a55a", metal: "#c9c9c9" },
  { name: "קלינסוויפ 7", speed: 1.09, turn: 1.12, stam: 1.18, wood: "#5b3a22", twig: "#c08a45", metal: "#d8b25a" },
  { name: "קומט 260", speed: 1.12, turn: 1.16, stam: 1.25, wood: "#2f4a3c", twig: "#c9a060", metal: "#c4d2d8" },
  { name: "נימבוס 2000", speed: 1.16, turn: 1.2, stam: 1.32, wood: "#6b2a1c", twig: "#d1a250", metal: "#e2b94c" },
  { name: "נימבוס 2001", speed: 1.19, turn: 1.25, stam: 1.4, wood: "#1b1b20", twig: "#5c5f66", metal: "#cfd6dd" },
  { name: "ת'אנדרבולט 7", speed: 1.22, turn: 1.29, stam: 1.5, wood: "#36265c", twig: "#8f9ac9", metal: "#b8c4ff" },
  { name: "פיירבולט", speed: 1.27, turn: 1.35, stam: 1.65, wood: "#4a1f10", twig: "#d9722e", metal: "#f3c65a" },
  { name: "פיירבולט סופרים", speed: 1.31, turn: 1.4, stam: 1.8, wood: "#7d0f12", twig: "#f08a2c", metal: "#ffd977" },
  { name: "מטאטא הזהב של האלופים", speed: 1.35, turn: 1.45, stam: 2.0, wood: "#d79a1e", twig: "#ffe08a", metal: "#fff3c4" },
];

export const ROLES = [
  {
    id: "chaser", name: "רודף", goal: "להבקיע עם הקוואפל", pts: "10 נקודות לכל שער",
    how: ["הג'ויסטיק מכוון את המטאטא. כשעוזבים אותו, המטאטא טס לבד אל הכדור או אל השער.",
      "מחזיקים את \"זריקה\" כדי לצבור כוח ומשחררים. הטבעת המסומנת היא המטרה.",
      "בלי הכדור: \"חטיפה\" ליד היריב שמחזיק בו, או \"אליי!\" כדי לבקש מסירה."],
  },
  {
    id: "keeper", name: "שומר", goal: "להגן על שלוש הטבעות", pts: "כל הצלה מקרבת את המחפש שלך לסניץ'",
    how: ["הג'ויסטיק מזיז את השומר לכל הכיוונים מול הטבעות.",
      "כשהיריב זורק, עיגול מתכווץ מראה לאן הכדור מגיע. צריך להיות שם בזמן.",
      "\"זינוק\" נותן קפיצה מהירה בכיוון הג'ויסטיק. אחרי הצלה: \"מסירה\"."],
  },
  {
    id: "beater", name: "חובט", goal: "לחבוט מרביצנים ביריבים", pts: "פגיעה מפילה ליריב את הכדור ומעכבת אותו",
    how: ["כשעוזבים את הג'ויסטיק, המטאטא טס לבד אל המרביצן הקרוב.",
      "כשהכפתור \"חבטה\" נדלק, המרביצן בטווח. לוחצים, והוא טס אל היריב המסומן.",
      "לא חבטתם בזמן? המרביצן יפגע בכם."],
  },
  {
    id: "seeker", name: "מחפש", goal: "לתפוס את סניץ' הזהב", pts: "150 נקודות, והמשחק נגמר",
    how: ["החץ הזהוב מראה איפה הסניץ'. טסים אחריו ונשארים קרוב.",
      "כשקרובים אליו הטבעת מתמלאת. כשהיא מלאה, מתקרבים ולוחצים \"תפיסה\".",
      "\"האצה\" עוזרת לסגור מרחק. המחפש היריב רודף אחריו גם הוא!"],
  },
];

export const DIFFS = [
  { id: "easy", name: "קל", k: 0.2, assist: 1.0, immune: 11, hint: 0, reach: 3.1, rival: 0.62 },
  { id: "normal", name: "רגיל", k: 0.45, assist: 0.85, immune: 8, hint: 0, reach: 2.7, rival: 0.8 },
  { id: "hard", name: "קשה", k: 0.7, assist: 0.6, immune: 6, hint: 0.18, reach: 2.4, rival: 0.95 },
  { id: "legend", name: "אגדי", k: 0.95, assist: 0.35, immune: 4, hint: 0.4, reach: 2.15, rival: 0.98 },
];

/** Opponent of a career stage. */
export function opponentFor(stage, house, nation) {
  if (stage < WORLD_START) {
    // Any house can meet any other; the "classic rival" always waits in the final.
    const rival = { gry: "sly", sly: "gry", rav: "huf", huf: "rav" }[house];
    const rest = HOUSES.filter((h) => h.id !== house && h.id !== rival);
    return [...rest, HOUSES.find((h) => h.id === rival)][stage];
  }
  return NATIONS.filter((n) => n.id !== nation).slice(-(STAGES.length - WORLD_START))[stage - WORLD_START];
}

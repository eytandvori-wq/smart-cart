// Points, levels, badges, daily streaks and stage unlocking. Pure module.

export const ROUND_LENGTH = { facts: { young: 10, older: 10 }, vertical: { young: 4, older: 5 } };
export const SPEED_SECONDS = { young: 15, older: 8 };

/** Gendered text helper: g = "m" | "f". */
export const gt = (g, m, f) => (g === "f" ? f : m);

const LEVEL_DEFS = [
  ["🌱", "נבט המספרים", "נבטת המספרים"],
  ["🐣", "אפרוח החשבון", "אפרוחית החשבון"],
  ["🦊", "שועל הכפל", "שועלת הכפל"],
  ["🐬", "דולפין החילוק", "דולפינת החילוק"],
  ["🦁", "אריה הלוח", "לביאת הלוח"],
  ["🚀", "טייס המספרים", "טייסת המספרים"],
  ["🧙", "קוסם החשבון", "קוסמת החשבון"],
  ["🐉", "דרקון המאונך", "דרקונית המאונך"],
  ["👑", "מלך המספרים", "מלכת המספרים"],
  ["🌟", "אגדת החשבון", "אגדת החשבון"],
];

/** Points needed to reach level n (1-based): 0, 100, 300, 600, 1000, ... */
export const levelThreshold = (n) => (100 * (n - 1) * n) / 2;

export function levelInfo(points, g = "m") {
  let level = 1;
  while (levelThreshold(level + 1) <= points) level++;
  const def = LEVEL_DEFS[Math.min(level, LEVEL_DEFS.length) - 1];
  const cur = levelThreshold(level), next = levelThreshold(level + 1);
  return {
    level,
    emoji: def[0],
    title: gt(g, def[1], def[2]),
    pct: Math.round(((points - cur) / (next - cur)) * 100),
    toNext: next - points,
  };
}

export function factPoints({ firstTry, streak, fast }) {
  let p = firstTry ? 10 : 5;
  if (firstTry && streak >= 3) p += Math.min(streak, 10);
  if (firstTry && fast) p += 5;
  return p;
}

export function verticalPoints(q, firstTry) {
  let base = 10 * (String(q.a).length + String(q.b).length);
  if (q.op === "÷") base += 10;
  if (q.hasRemainder) base += 5;
  if (firstTry) return base;
  return Math.round(base / 2);
}

export const ROUND_BONUS = 20;
export const PERFECT_BONUS = 30;

export function todayStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function dayDiff(a, b) {
  return Math.round((Date.parse(b + "T12:00:00") - Date.parse(a + "T12:00:00")) / 86400000);
}

/** Count days in a row with at least one finished round. */
export function updateDayStreak(day, today) {
  if (day.last === today) return day;
  const diff = day.last ? dayDiff(day.last, today) : null;
  return { count: diff === 1 ? day.count + 1 : 1, last: today };
}

/** The day streak as it should be displayed (0 if a day was missed). */
export function currentDayStreak(day, today) {
  if (!day.last) return 0;
  return dayDiff(day.last, today) <= 1 ? day.count : 0;
}

export const BADGES = [
  { id: "first_round", emoji: "🎉", name: "סיבוב ראשון", desc: "סיימת סיבוב ראשון", test: (p) => p.stats.rounds >= 1 },
  { id: "streak5", emoji: "🔥", name: "5 ברצף", desc: "5 תשובות נכונות ברצף", test: (p) => p.bestStreak >= 5 },
  { id: "streak10", emoji: "⚡", name: "10 ברצף", desc: "10 תשובות נכונות ברצף", test: (p) => p.bestStreak >= 10 },
  { id: "streak20", emoji: "☄️", name: "20 ברצף", desc: "20 תשובות נכונות ברצף", test: (p) => p.bestStreak >= 20 },
  { id: "perfect", emoji: "💯", name: "סיבוב מושלם", desc: "סיבוב בלי אף טעות", test: (p, r) => r && r.perfect },
  { id: "days3", emoji: "📅", name: "3 ימים ברצף", desc: "תרגול 3 ימים רצופים", test: (p) => p.day.count >= 3 },
  { id: "days7", emoji: "🏆", name: "שבוע שלם", desc: "תרגול 7 ימים רצופים", test: (p) => p.day.count >= 7 },
  { id: "vertical1", emoji: "📐", name: "מאונך ראשון", desc: "פתרת תרגיל במאונך", test: (p) => p.stats.vertical >= 1 },
  { id: "vertical10", emoji: "🏗️", name: "בונה במאונך", desc: "10 תרגילים במאונך", test: (p) => p.stats.vertical >= 10 },
  { id: "division20", emoji: "➗", name: "אלוף החילוק", desc: "20 תרגילי חילוק נכונים", test: (p) => p.stats.division >= 20 },
  { id: "correct100", emoji: "🎯", name: "100 נכונות", desc: "100 תשובות נכונות", test: (p) => p.stats.correct >= 100 },
  { id: "correct500", emoji: "🏅", name: "500 נכונות", desc: "500 תשובות נכונות", test: (p) => p.stats.correct >= 500 },
  { id: "points1000", emoji: "💎", name: "1000 נקודות", desc: "צברת 1000 נקודות", test: (p) => p.points >= 1000 },
  { id: "stage_up", emoji: "🔓", name: "שלב חדש", desc: "פתחת שלב חדש", test: (p, r) => r && r.unlocked },
];

/** Stage unlocking: two good rounds (80%+) in the current stage open the next one. */
export function advanceStage(progress, accuracy, stageCount) {
  const p = { ...progress };
  let unlocked = false;
  if (accuracy >= 0.8) {
    p.good = (p.good || 0) + 1;
    if (p.good >= 2 && p.stage < stageCount - 1) {
      p.stage += 1;
      p.good = 0;
      unlocked = true;
    }
  } else if (accuracy < 0.5) {
    p.good = 0;
  }
  return { progress: p, unlocked };
}

/**
 * Apply a finished round to a profile (mutates and returns it).
 * round: { mode, correct, total, points, maxStreak }
 */
export function finishRound(profile, round, stageCount, today = todayStr()) {
  const accuracy = round.total ? round.correct / round.total : 0;
  const perfect = round.total > 0 && round.correct === round.total;
  let bonus = ROUND_BONUS + (perfect ? PERFECT_BONUS : 0);
  profile.points += bonus;
  profile.stats.rounds += 1;
  profile.day = updateDayStreak(profile.day, today);
  const { progress, unlocked } = advanceStage(profile.progress[round.mode], accuracy, stageCount);
  profile.progress[round.mode] = progress;
  profile.history.unshift({
    date: today, mode: round.mode, correct: round.correct, total: round.total, points: round.points + bonus,
  });
  profile.history = profile.history.slice(0, 30);
  const ctx = { perfect, unlocked };
  const newBadges = BADGES.filter((b) => !profile.badges.includes(b.id) && b.test(profile, ctx));
  profile.badges.push(...newBadges.map((b) => b.id));
  return { bonus, perfect, unlocked, newBadges, accuracy };
}

/** Badges earned in the middle of a round (streaks, totals). */
export function checkLiveBadges(profile) {
  const fresh = BADGES.filter((b) => !profile.badges.includes(b.id) && b.test(profile, null));
  profile.badges.push(...fresh.map((b) => b.id));
  return fresh;
}

const PRAISE = [
  ["מעולה!", "מעולה!"], ["כל הכבוד!", "כל הכבוד!"], ["אלוף!", "אלופה!"], ["בול!", "בול!"],
  ["וואו, איזה יופי!", "וואו, איזה יופי!"], ["גאון!", "גאונה!"], ["מדויק!", "מדויק!"], ["אתה תותח!", "את תותחית!"],
];
const ENCOURAGE = [
  ["כמעט! בוא נראה יחד 👇", "כמעט! בואי נראה יחד 👇"],
  ["לא נורא, ככה לומדים 💪", "לא נורא, ככה לומדים 💪"],
  ["טעות זה חלק מהאימון. הנה הפתרון 👇", "טעות זה חלק מהאימון. הנה הפתרון 👇"],
];
export const praise = (g, rng = Math.random) => PRAISE[Math.floor(rng() * PRAISE.length)][g === "f" ? 1 : 0];
export const encourage = (g, rng = Math.random) => ENCOURAGE[Math.floor(rng() * ENCOURAGE.length)][g === "f" ? 1 : 0];

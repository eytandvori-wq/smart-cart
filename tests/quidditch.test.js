import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { BROOMS, DIFFS, HOUSES, NATIONS, ROLES, STAGES, WORLD_START, opponentFor } from "../app/quidditch/js/data.js";
import { createMatch, botInput, HOOPS, HOOP_X } from "../app/quidditch/js/sim.js";
import { applyResult, clean, defaults } from "../app/quidditch/js/storage.js";

const make = (role, diff = 1, stage = 0, seed = 7) => createMatch({ role, diff: DIFFS[diff], stage, broom: BROOMS[stage], seed });

test("every role, difficulty and end of the career reaches a catch with sane numbers", () => {
  for (const r of ROLES) for (let d = 0; d < 4; d++) for (const stage of [0, 9]) {
    const m = make(r.id, d, stage, d * 10 + stage);
    while (!m.over && m.time < 400) { botInput(m, 0.7); m.step(1 / 60); m.events.length = 0; }
    assert.ok(m.over, `${r.id}/${DIFFS[d].id}/${stage} never ended`);
    assert.equal((m.score[0] + m.score[1] - 150) % 10, 0);
    for (const p of m.players) assert.ok(Number.isFinite(p.x + p.y + p.z + p.yaw) && p.y > 0 && Math.abs(p.x) < 80 && Math.abs(p.z) < 50);
  }
});

test("a shot through a hoop scores 10, and a shot wide does not", () => {
  for (const [z, pts] of [[HOOPS[2].z, 10], [HOOPS[2].z + 6, 0]]) {
    const m = make("chaser"), q = m.quaffle;
    m.players[7].stun = 99; // their keeper
    for (const p of m.players) if (p.role === "chaser") p.x = -40;
    Object.assign(q, { x: HOOP_X - 5, y: HOOPS[2].y, z, vx: 40, vy: 0.4, vz: 0, state: "shot", holder: null, shot: { team: 0, by: m.user } });
    for (let i = 0; i < 20; i++) m.step(1 / 60);
    assert.equal(m.score[0], pts);
  }
});

test("a hit makes the carrier drop the quaffle; the catch is worth 150 and ends the match", () => {
  const m = make("beater"), v = m.players.find((p) => p.team === 1 && p.role === "chaser"), b = m.bludgers[0];
  Object.assign(m.quaffle, { state: "held", holder: v });
  for (let i = 0; i < 30 && v.stun <= 0; i++) { Object.assign(b, { target: v, by: 0, live: 1, cd: 0, rest: 0, x: v.x, y: v.y, z: v.z }); m.step(1 / 60); }
  assert.ok(v.stun > 0); assert.notEqual(m.quaffle.holder, v);
  const before = m.score[0]; m.finishNow(0);
  assert.equal(m.score[0], before + 150); assert.ok(m.over);
});

test("a long pause between frames cannot break the match", () => {
  const m = make("seeker"); m.step(30); assert.ok(m.time <= 0.11);
});

test("career: ten different opponents, a better broom after every win, no progress on a loss", () => {
  for (const h of HOUSES) for (const n of NATIONS) {
    const foes = STAGES.map((_, i) => opponentFor(i, h.id, n.id).id);
    assert.equal(new Set(foes).size, STAGES.length); assert.ok(!foes.includes(h.id) && !foes.includes(n.id));
  }
  for (let i = 1; i < BROOMS.length; i++) for (const k of ["speed", "turn", "stam"]) assert.ok(BROOMS[i][k] > BROOMS[i - 1][k]);
  const s = { ...defaults(), house: "gry", nation: "isr" }, res = { goals: 1, saves: 0, hits: 0, catches: 0 };
  applyResult(s, 0, { won: false, ...res }); assert.equal(s.stage, 0); assert.equal(s.broom, 0);
  for (let i = 0; i < STAGES.length; i++) { const out = applyResult(s, i, { won: true, ...res }); assert.equal(s.broom, i + 1); assert.equal(out.champion, i === 9); }
  assert.equal(s.stage, WORLD_START); assert.equal(s.titles, 1);
  applyResult(s, 0, { won: true, ...res }); assert.equal(s.stage, WORLD_START); // replaying an old stage
});

test("a damaged save falls back safely", () => {
  assert.deepEqual(clean(null), defaults());
  const s = clean({ house: "x", stage: 99, broom: -4, length: "a", stats: { goals: "7" } });
  assert.equal(s.house, null); assert.equal(s.stage, 9); assert.equal(s.broom, 0); assert.equal(s.length, 1); assert.equal(s.stats.goals, 0);
});

test("every file the offline copy lists exists", () => {
  const sw = readFileSync("app/quidditch/sw.js", "utf8"), list = sw.slice(sw.indexOf("["), sw.indexOf("];"));
  for (const [, f] of list.matchAll(/"([^"]+)"/g)) assert.ok(existsSync("app/quidditch/" + f), f);
});

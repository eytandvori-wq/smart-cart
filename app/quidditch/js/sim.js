// The match itself: rules, flight physics and AI. No rendering and no DOM, so it can run in tests.
// Axes: x = pitch length (team 0 attacks +x), y = height, z = pitch width. Units are metres.
export const HOOP_X = 55, HOOP_R = 2.3;
export const HOOPS = [{ y: 14, z: -7.5 }, { y: 18, z: 0 }, { y: 14, z: 7.5 }];
export const PITCH_A = 70, PITCH_B = 42, MIN_Y = 2.2, MAX_Y = 40;
const KEEP_X = 52.5, BASE = 19.5, G = 6;
export const GOAL_PTS = 10, SNITCH_PTS = 150;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hyp = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
export const dist = (a, b) => hyp(a.x - b.x, a.y - b.y, a.z - b.z);
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

const LINEUP = ["keeper", "chaser", "chaser", "chaser", "beater", "beater", "seeker"];
export const attackDir = (team) => (team === 0 ? 1 : -1);

/**
 * opts: role (null = everything is AI), diff (row of DIFFS), stage 0..9, bonus (extra strength),
 *       broom (row of BROOMS), length (match length factor), assist, seed
 */
export function createMatch(opts) {
  let seed = (opts.seed ?? (Math.random() * 2 ** 31)) | 0;
  const rnd = () => { // mulberry32
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) * 1.15;
  const { role = null, diff, stage = 0, bonus = 0, broom, length = 1 } = opts;
  const lvl = stage + bonus * 2;
  const skill = [clamp(0.45 + stage * 0.03, 0, 0.85), clamp(diff.k + lvl * 0.028, 0.1, 1.15)];
  const pace = [BASE * (0.98 + stage * 0.022), BASE * (0.9 + 0.17 * diff.k + lvl * 0.023)];

  const players = [];
  for (let team = 0; team < 2; team++) {
    LINEUP.forEach((r, i) => {
      const d = attackDir(team), n = LINEUP.slice(0, i).filter((q) => q === r).length;
      const home = r === "keeper" ? [-KEEP_X, 15, 0] : r === "chaser" ? [-9 - (n === 0 ? 0 : 5), 14, (n === 0 ? 0 : n === 1 ? -13 : 13)]
        : r === "beater" ? [-22, 17, n ? 14 : -14] : [-16, 30, 0];
      players.push({
        id: players.length, team, role: r, n, user: team === 0 && r === role && n === 0,
        x: home[0] * d, y: home[1], z: home[2] * d, vx: 0, vy: 0, vz: 0,
        yaw: d > 0 ? 0 : Math.PI, pitch: 0, roll: 0, stun: 0, cd: 0, held: 0, immune: 0, hitImmune: 0,
        phase: rnd() * 6.28, shootAt: 18, lunge: 0, spin: 0, swing: 0, react: 0, speedNow: 0,
      });
    });
  }
  const user = players.find((p) => p.user) || null;
  const mates = (p) => players.filter((q) => q.team === p.team && q.role === "chaser" && q !== p);
  const chasers = [0, 1].map((t) => players.filter((p) => p.team === t && p.role === "chaser"));
  const keepers = [0, 1].map((t) => players.find((p) => p.team === t && p.role === "keeper"));
  const seekers = [0, 1].map((t) => players.find((p) => p.team === t && p.role === "seeker"));
  const beaters = [0, 1].map((t) => players.filter((p) => p.team === t && p.role === "beater"));

  const quaffle = { x: 0, y: 12, z: 0, vx: 0, vy: 9, vz: 0, state: "loose", holder: null, to: null, t: 0, lock: 0, last: null, shot: null };
  const bludgers = [-1, 1].map((s) => ({ x: 0, y: 6, z: s * 8, vx: 0, vy: 4, vz: s * 6, target: null, by: -1, live: 0, t: 1.5 + rnd(), cd: 0, spin: 0, rest: 0 }));
  const snitch = { x: 0, y: 25, z: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 25, wz: 0, t: 0, bolt: 0, out: false, taken: null };

  const releaseAt = role === "seeker" ? 7 : (role ? 72 : 100) * length + rnd() * 12;
  const m = {
    players, user, quaffle, bludgers, snitch, score: [0, 0], race: [0, 0], time: 0, over: false, overT: 0, winner: null, catcher: -1,
    events: [], input: { x: 0, y: 0, boost: false, charge: 0 }, stamina: 100, aimHoop: 1, aimMate: null, beatTarget: null, beatBall: null,
    objective: null, releaseAt, role, stats: { goals: 0, saves: 0, hits: 0, catches: 0, steals: 0, shots: 0, conceded: 0 },
    step, action, finishNow,
  };
  const emit = (t, data) => { if (m.events.length < 64) m.events.push({ t, ...data }); };

  // ---------------------------------------------------------------- movement
  function fly(p, tx, ty, tz, max, dt, arrive = 6) {
    const dx = tx - p.x, dy = ty - p.y, dz = tz - p.z, d = hyp(dx, dy, dz) || 1;
    const s = max * Math.min(1, d / arrive);
    const k = Math.min(1, 3.2 * dt);
    p.vx += (dx / d * s - p.vx) * k; p.vy += (dy / d * s - p.vy) * k; p.vz += (dz / d * s - p.vz) * k;
  }
  function integrate(p, dt) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.y = clamp(p.y, MIN_Y, MAX_Y);
    const e = Math.hypot(p.x / PITCH_A, p.z / PITCH_B);
    if (e > 1) { p.x /= e; p.z /= e; }
  }
  function face(p, dt, look) {
    // AI riders and keepers: heading follows velocity, or a point to look at when slow.
    const sp = Math.hypot(p.vx, p.vz);
    p.speedNow = sp;
    let want = p.yaw;
    if (look) want = Math.atan2(look.z - p.z, look.x - p.x);
    else if (sp > 2) want = Math.atan2(p.vz, p.vx);
    const dy = wrap(want - p.yaw), st = dy * Math.min(1, 6 * dt);
    p.yaw = wrap(p.yaw + st);
    const side = look ? (-Math.sin(p.yaw) * p.vx + Math.cos(p.yaw) * p.vz) * 0.045 : clamp(dy * 1.4, -1, 1);
    p.roll += (side - p.roll) * Math.min(1, 6 * dt);
    p.pitch += (clamp(p.vy / 24, -0.7, 0.7) - p.pitch) * Math.min(1, 6 * dt);
  }

  const hoopSide = (team) => attackDir(team) * HOOP_X; // where this team scores
  function objectiveFor(p) {
    const q = quaffle;
    if (p.role === "seeker") return snitch.out ? snitch : null;
    if (p.role === "beater") return m.beatBall;
    if (p.role === "chaser") {
      if (q.holder === p) return m.goalPoint;
      if (q.holder && q.holder.team === p.team) {
        const d = attackDir(p.team);
        m.support.x = clamp(q.holder.x + d * 14, -46, 46); m.support.y = q.holder.y + 2;
        m.support.z = clamp(q.holder.z + (p.z > q.holder.z ? 12 : -12), -24, 24);
        return m.support;
      }
      if (q.holder && q.holder.role === "keeper") { m.support.x = q.holder.x * 0.45; m.support.y = 16; m.support.z = 0; return m.support; }
      return q;
    }
    return q;
  }
  m.goalPoint = { x: HOOP_X, y: 15.5, z: 0 };
  m.support = { x: 0, y: 0, z: 0 };

  function userFly(p, dt) {
    const inp = m.input, mag = Math.min(1, Math.hypot(inp.x, inp.y));
    const top = BASE * 1.04 * broom.speed;
    const want = inp.boost && m.stamina > 1 && p.stun <= 0;
    if (want && !p.boosting && m.stamina > 15) { p.boosting = true; p.spin = 0.5; m.stamina -= 8; p.immune = Math.max(p.immune, 0.5); emit("boost", {}); }
    if (!want) p.boosting = false;
    if (p.boosting) m.stamina = Math.max(0, m.stamina - 26 * dt); else m.stamina = Math.min(100, m.stamina + 13 * broom.stam * dt);

    const turn = 2.5 * broom.turn;
    let yr = 0, wantPitch = 0, slow = 0;
    p.idle = mag > 0.12 ? 0 : (p.idle || 0) + dt;
    const obj = m.objective = objectiveFor(p);
    if (mag > 0.12) {
      yr = inp.x * turn; wantPitch = inp.y * 0.95; slow = Math.abs(inp.x) * 0.22;
      // A light pull toward the objective while steering roughly at it: makes thumbs feel precise.
      if (obj && opts.assist !== false) {
        const da = wrap(Math.atan2(obj.z - p.z, obj.x - p.x) - p.yaw);
        if (Math.abs(da) < 0.5) yr += da * 1.1 * diff.assist;
      }
    } else if (obj && opts.assist !== false && p.idle > 0.12) {
      // Nothing pressed: the broom flies itself to where the play is.
      const dx = obj.x - p.x, dz = obj.z - p.z, h = Math.hypot(dx, dz);
      const da = wrap(Math.atan2(dz, dx) - p.yaw);
      const a = 0.45 + 0.55 * diff.assist;
      yr = clamp(da * 3.2, -1, 1) * turn * a;
      wantPitch = clamp(Math.atan2(obj.y - p.y, Math.max(h, 3)), -0.95, 0.95) * (0.5 + 0.5 * a);
      slow = clamp(Math.abs(da) * 0.4, 0, 0.55);
      if (obj === m.support && h < 8) slow = 0.7;
    }
    // Turn back softly at the edge of the pitch.
    const e = Math.hypot(p.x / PITCH_A, p.z / PITCH_B);
    if (e > 0.93) { const da = wrap(Math.atan2(-p.z, -p.x) - p.yaw); if (Math.abs(da) > 1.2) yr = Math.sign(da) * turn * 1.3; slow = Math.max(slow, 0.35); }
    if (p.y < MIN_Y + 1.5 && wantPitch < 0) wantPitch = 0;
    if (p.y > MAX_Y - 1.5 && wantPitch > 0) wantPitch = 0;

    p.yr = (p.yr || 0) + (yr - (p.yr || 0)) * Math.min(1, 10 * dt);
    p.yaw = wrap(p.yaw + p.yr * dt);
    p.pitch += (wantPitch - p.pitch) * Math.min(1, 7 * dt);
    p.roll += (clamp(p.yr * 0.36, -1, 1) - p.roll) * Math.min(1, 8 * dt);
    let s = top * (1 - slow) * (p.boosting ? 1.38 : 1) * (quaffle.holder === p ? 0.95 : 1);
    if (p.lunge > 0) s *= 1.7;
    if (p.stun > 0) s *= 0.25;
    p.speedNow = (p.speedNow || 0) + (s - (p.speedNow || 0)) * Math.min(1, 4.5 * dt);
    const c = Math.cos(p.pitch);
    p.vx = Math.cos(p.yaw) * c * p.speedNow; p.vz = Math.sin(p.yaw) * c * p.speedNow; p.vy = Math.sin(p.pitch) * p.speedNow;
    integrate(p, dt);
  }

  function userKeeper(p, dt) {
    const inp = m.input, sp = 15.5 * broom.speed * (p.lunge > 0 ? 2.1 : 1) * (p.stun > 0 ? 0.3 : 1);
    let vz = inp.x * sp, vy = inp.y * sp;
    m.stamina = Math.min(100, m.stamina + 24 * broom.stam * dt);
    if (Math.hypot(inp.x, inp.y) < 0.12 && opts.assist !== false) {
      // Idle hands: drift gently toward the ball's side.
      const l = landing(p.x), g = diff.assist * 0.2;
      const tz = l ? l.z : clamp(quaffle.z * 0.18, -5, 5), ty = l ? l.y : 15.5;
      vz = clamp((tz - p.z) * 3, -1, 1) * sp * g; vy = clamp((ty - p.y) * 3, -1, 1) * sp * g;
    }
    const k = Math.min(1, 11 * dt);
    p.vz += (vz - p.vz) * k; p.vy += (vy - p.vy) * k; p.vx = (-KEEP_X - p.x) * 3;
    p.x += p.vx * dt; p.y = clamp(p.y + p.vy * dt, 9, 23); p.z = clamp(p.z + p.vz * dt, -13, 13);
    p.yaw = wrap(p.yaw + wrap(0 - p.yaw) * Math.min(1, 5 * dt));
    p.roll += (clamp(p.vz * 0.05, -1, 1) - p.roll) * Math.min(1, 9 * dt);
    p.pitch += (clamp(p.vy / 40, -0.5, 0.5) - p.pitch) * Math.min(1, 8 * dt);
    m.objective = quaffle;
  }

  // ---------------------------------------------------------------- quaffle
  function give(p) {
    const q = quaffle;
    q.state = "held"; q.holder = p; q.to = null; q.shot = null; q.t = 0; q.last = p;
    p.held = 0; p.immune = Math.max(p.immune, 0.9);
    p.shootAt = 15 + rnd() * 13; p.decide = 0.7 + rnd() * 0.8;
    p.weave = (rnd() - 0.5) * 26;
    if (p === user) emit("got", {});
  }
  function drop(p, vx = 0, vy = 2, vz = 0) {
    const q = quaffle;
    if (q.holder !== p) return;
    q.state = "loose"; q.holder = null; q.lock = 0.45; q.lockId = p.id; q.vx = vx; q.vy = vy; q.vz = vz; q.t = 0;
  }
  function shoot(p, hoop, power, acc) {
    const q = quaffle, h = HOOPS[hoop], gx = hoopSide(p.team);
    const d = hyp(gx - p.x, h.y - p.y, h.z - p.z);
    const spread = (1 - acc) * (0.7 + d / 16);
    const ty = h.y + gauss() * spread, tz = h.z + gauss() * spread;
    const v = 27 + power * 20, t = Math.max(0.12, d / v);
    q.holder = null; q.state = "shot"; q.t = 0; q.last = p; q.lock = 0.3; q.lockId = p.id;
    q.vx = (gx - p.x) / t; q.vy = (ty - p.y) / t + (G * t) / 2; q.vz = (tz - p.z) / t;
    q.shot = { team: p.team, by: p, hoop, power };
    p.swing = 0.35;
    const k = keepers[1 - p.team];
    k.react = 0.42 - skill[k.team] * 0.24 + rnd() * 0.12;
    k.fumble = rnd() < 0.1 + power * 0.14 - skill[k.team] * 0.08;
    if (p === user) m.stats.shots++;
    emit("shot", { team: p.team, user: p === user });
  }
  function pass(p, to) {
    const q = quaffle;
    if (!to) return;
    q.holder = null; q.state = "pass"; q.to = to; q.t = 0; q.last = p; q.lock = 0.35; q.lockId = p.id; p.swing = 0.35;
    const d = dist(p, to) || 1;
    q.vx = (to.x - p.x) / d * 30; q.vy = (to.y - p.y) / d * 30; q.vz = (to.z - p.z) / d * 30;
    emit("pass", { team: p.team, user: p === user });
  }
  /** Where a live shot will cross the plane x = px, or null. */
  function landing(px) {
    const q = quaffle;
    if (q.state !== "shot" || !q.shot || Math.sign(q.vx) !== Math.sign(px)) return null;
    const t = (px - q.x) / q.vx;
    if (t < 0) return null;
    return { t, y: q.y + q.vy * t - (G * t * t) / 2, z: q.z + q.vz * t };
  }
  m.landing = landing;

  function momentum(team, v) {
    if (m.over) return;
    m.race[team] = clamp(m.race[team] + v, 0, snitch.out ? 0.985 : 0.4);
    m.race[1 - team] = Math.max(0, m.race[1 - team] - v * 0.35);
  }

  function goal(team, by) {
    m.score[team] += GOAL_PTS;
    if (by === user) m.stats.goals++;
    if (team === 1 && role === "keeper") m.stats.conceded++;
    momentum(team, by === user ? 0.1 : 0.045);
    emit("goal", { team, user: by === user, x: quaffle.x, y: quaffle.y, z: quaffle.z });
    const k = keepers[1 - team];
    give(k); k.held = -0.9; // short pause before the restart
  }

  function stepQuaffle(dt) {
    const q = quaffle;
    q.t += dt; q.lock -= dt;
    if (q.state === "held") {
      const p = q.holder;
      q.x = p.x + Math.cos(p.yaw) * 0.9 - Math.sin(p.yaw) * 0.45; q.z = p.z + Math.sin(p.yaw) * 0.9 + Math.cos(p.yaw) * 0.45; q.y = p.y + 0.35;
      q.vx = p.vx; q.vy = p.vy; q.vz = p.vz;
      return;
    }
    const px = q.x;
    if (q.state === "pass") {
      const to = q.to, d = dist(q, to) || 1;
      if (to.stun > 0 || q.t > 2.6) { q.state = "loose"; q.to = null; }
      else {
        const s = 31, k = Math.min(1, 9 * dt);
        q.vx += ((to.x - q.x) / d * s + to.vx * 0.4 - q.vx) * k; q.vy += ((to.y - q.y) / d * s + to.vy * 0.4 - q.vy) * k; q.vz += ((to.z - q.z) / d * s + to.vz * 0.4 - q.vz) * k;
      }
    } else if (q.state === "shot") q.vy -= G * dt;
    else { const f = Math.exp(-1.1 * dt); q.vx *= f; q.vz *= f; q.vy = Math.max(-5, q.vy * f - 4.5 * dt); }
    q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    if (q.y < 1.2) { q.y = 1.2; q.vy = Math.abs(q.vy) * 0.5; if (q.state === "shot") { q.state = "loose"; q.shot = null; } }

    // Goal line crossing
    if (q.state === "shot") {
      const team = q.shot.team, gx = hoopSide(team);
      const k = keepers[1 - team];
      const reach = k === user ? diff.reach + (k.lunge > 0 ? 0.5 : 0) : 1.75 + skill[k.team] * 0.5;
      if (k.stun <= 0 && Math.abs(q.x - k.x) < 1.6 && Math.hypot(q.y - k.y, q.z - k.z) < reach) {
        if (k === user || !k.fumble) {
          k.swing = 0.4;
          if (k === user) m.stats.saves++;
          momentum(k.team, k === user ? 0.055 : 0.03);
          emit("save", { team: k.team, user: k === user, by: q.shot.by === user, x: q.x, y: q.y, z: q.z });
          give(k);
          return;
        }
        k.fumble = false; q.vy += 1;
      }
      if ((px - gx) * (q.x - gx) <= 0 && px !== q.x) {
        const f = (gx - px) / (q.x - px), y = q.y - q.vy * dt * (1 - f), z = q.z - q.vz * dt * (1 - f);
        let best = 99;
        for (const h of HOOPS) best = Math.min(best, Math.hypot(y - h.y, z - h.z));
        if (best < HOOP_R) { goal(team, q.shot.by); return; }
        const rim = best < HOOP_R + 0.7;
        emit(rim ? "rim" : "miss", { team, user: q.shot.by === user });
        q.state = "loose"; q.shot = null; q.t = 0;
        q.vx = -Math.sign(gx) * (rim ? 12 : 4); q.vy = 3; q.vz *= 0.3; q.x = gx - Math.sign(gx) * 0.5;
      }
      if (q.t > 4) { q.state = "loose"; q.shot = null; }
    }
    const e = Math.hypot(q.x / PITCH_A, q.z / PITCH_B);
    if (e > 1) { q.x /= e; q.z /= e; q.vx *= -0.4; q.vz *= -0.4; if (q.state === "shot") { q.state = "loose"; q.shot = null; } }

    // Catching
    for (const p of players) {
      if (p.stun > 0 || (p.role !== "chaser" && p.role !== "keeper")) continue;
      if (q.lock > 0 && q.lockId === p.id) continue;
      const d = dist(p, q);
      if (q.state === "loose" && d < (p.user ? 3.1 : 2.1)) { give(p); return; }
      if (q.state === "pass") {
        if (p === q.to && d < 2.4) { give(p); return; }
        if (p.team !== q.last.team && p.role === "chaser" && d < (p.user ? 2.8 : 1.5) && !(p.tried === q.last.id + q.t)) {
          if (p.user || rnd() < dt * (2 + skill[p.team] * 5)) { emit("intercept", { team: p.team, user: p.user }); give(p); return; }
        }
      }
    }
  }

  function bestMate(p, aimYaw) {
    let best = null, bs = -1e9;
    for (const q of chasers[p.team]) {
      if (q === p || q.stun > 0) continue;
      let open = 12;
      for (const o of chasers[1 - p.team]) open = Math.min(open, dist(o, q));
      let s = open * 0.6 + (q.x - p.x) * attackDir(p.team) * 0.25 - Math.abs(dist(p, q) - 14) * 0.15;
      if (aimYaw != null) s -= Math.abs(wrap(Math.atan2(q.z - p.z, q.x - p.x) - aimYaw)) * 7;
      if (q.user) s += 5;
      if (s > bs) { bs = s; best = q; }
    }
    return best;
  }

  function steal(p, from) {
    from.immune = 0.6; from.stun = Math.max(from.stun, 0.35);
    emit("steal", { team: p.team, user: p.user, victim: from.user });
    if (p.user) { m.stats.steals++; momentum(0, 0.03); }
    give(p);
  }

  // ---------------------------------------------------------------- AI
  function aiChaser(p, dt) {
    const q = quaffle, d = attackDir(p.team), k = skill[p.team], top = pace[p.team];
    const t = m.time + p.phase;
    if (q.holder === p) {
      p.held += dt; p.decide -= dt;
      const gx = hoopSide(p.team), gd = Math.abs(gx - p.x);
      let near = 99;
      for (const o of chasers[1 - p.team]) near = Math.min(near, dist(o, p));
      if (gd < p.shootAt && p.held > 0.4) {
        const kp = keepers[1 - p.team];
        // Better teams pick the hoop the keeper has left open.
        let hoop = (rnd() * 3) | 0;
        if (rnd() < 0.25 + k * 0.5) { let far = -1; HOOPS.forEach((h, i) => { const s = Math.hypot(h.y - kp.y, h.z - kp.z); if (s > far) { far = s; hoop = i; } }); }
        shoot(p, hoop, 0.1 + rnd() * 0.45 + k * 0.2, 0.55 + k * 0.32);
        return;
      }
      if (p.decide <= 0) {
        p.decide = 0.45 + rnd() * 0.7;
        const mate = bestMate(p);
        const eager = mate && mate.user ? 0.55 : near < 7 ? 0.3 + k * 0.35 : 0.1;
        if (mate && rnd() < eager) { pass(p, mate); return; }
        p.weave = (rnd() - 0.5) * 26;
      }
      fly(p, gx, 15 + Math.sin(t * 1.3) * 3, p.weave * clamp(gd / 40, 0.2, 1) + Math.sin(t * 2.1) * 5, top * 0.93, dt, 1);
      return;
    }
    if (q.holder && q.holder.team === p.team) {
      const h = q.holder, lane = p.n === 0 ? 0 : p.n === 1 ? -1 : 1;
      const tz = h.role === "keeper" ? lane * 13 : clamp(h.z + (p.z >= h.z ? 13 : -13), -26, 26);
      const tx = h.role === "keeper" ? h.x + d * (18 + (p.n === 0 ? 8 : 0)) : clamp(h.x + d * (p.n === 0 ? 5 : 13), -47, 47);
      fly(p, tx, 14 + Math.sin(t) * 4, tz + Math.sin(t * 1.7) * 3, top, dt);
      return;
    }
    if (q.holder) {
      const h = q.holder;
      if (h.role === "keeper") { fly(p, h.x * 0.35 + d * -4, 14 + Math.sin(t) * 2, (p.n - 1) * 12, top * 0.85, dt); return; }
      let rank = 0; const md = dist(p, h);
      for (const o of chasers[p.team]) if (o !== p && !o.user && dist(o, h) < md) rank++;
      if (rank === 0) {
        fly(p, h.x + h.vx * 0.35, h.y + h.vy * 0.3, h.z + h.vz * 0.35, top * 1.03, dt, 1);
        if (md < 2.7 && p.cd <= 0) {
          p.cd = 1.15;
          const chance = 0.28 + k * 0.36;
          if (h.immune <= 0 && rnd() < chance) steal(p, h); else p.swing = 0.3;
        }
      } else fly(p, h.x - d * 13, h.y, h.z * 0.6 + (rank === 1 ? -7 : 7), top, dt);
      return;
    }
    // Loose ball, pass or shot in the air
    let rank = 0; const md = dist(p, q);
    for (const o of chasers[p.team]) if (o !== p && dist(o, q) < md) rank++;
    if (q.state === "pass" && q.to === p) fly(p, p.x + d * 10, p.y, p.z, top * 0.6, dt);
    else if (q.state === "shot") fly(p, q.shot.team === p.team ? d * 34 : d * -34, 13, (p.n - 1) * 11, top * 0.8, dt);
    else if (rank < 2 && q.state === "loose") fly(p, q.x + q.vx * 0.3, q.y + q.vy * 0.3, q.z + q.vz * 0.3, top * (p.team === 0 && role === "chaser" ? 0.88 : 1), dt, 1);
    else fly(p, q.x - d * 12, 14, q.z * 0.5 + (p.n - 1) * 9, top, dt);
  }

  function aiKeeper(p, dt) {
    const q = quaffle, side = -attackDir(p.team), k = skill[p.team];
    if (q.holder === p) {
      p.held += dt;
      fly(p, side * (KEEP_X - 5), 15, 0, 9, dt);
      if (p.held > 1.1) { const to = bestMate(p); if (to) pass(p, to); }
      return;
    }
    p.react -= dt;
    const l = landing(p.x);
    let ty = 15.5, tz = 0, sp = 9;
    if (l && p.react <= 0) { ty = l.y; tz = l.z; sp = 13 + k * 7; }
    else if (!l) { const b = clamp(1 - Math.abs(q.x - p.x) / 60, 0, 1); tz = clamp(q.z * 0.3 * b, -4.5, 4.5); ty = 15.5 + clamp((q.y - 15) * 0.2 * b, -2, 2); }
    else { tz = p.z; ty = p.y; sp = 3; }
    const kk = Math.min(1, 9 * dt);
    const dy = ty - p.y, dz = tz - p.z, d = Math.hypot(dy, dz) || 1, s = sp * Math.min(1, d / 1.2);
    p.vy += (dy / d * s - p.vy) * kk; p.vz += (dz / d * s - p.vz) * kk; p.vx += ((side * KEEP_X - p.x) * 3 - p.vx) * kk;
  }

  function foesFor(team) { return players.filter((o) => o.team !== team && o.role !== "keeper"); }
  const foes = [foesFor(0), foesFor(1)];

  function strike(p, b, target) {
    b.by = p.team; b.byUser = p.user; b.target = target; b.live = 3.2; b.cd = 0.6; b.t = 4;
    const d = dist(b, target) || 1;
    b.vx = (target.x - b.x) / d * 36; b.vy = (target.y - b.y) / d * 36; b.vz = (target.z - b.z) / d * 36;
    p.swing = 0.4;
    emit("bat", { team: p.team, user: p.user, x: b.x, y: b.y, z: b.z });
  }
  function aiBeater(p, dt) {
    let best = null, bd = 1e9;
    for (const b of bludgers) {
      let d = dist(p, b);
      if (b.by === p.team && b.live > 0) d += 60;
      if (b.target && b.target.team === p.team) d -= 12;
      if (b === bludgers[p.n]) d -= 10;
      if (d < bd) { bd = d; best = b; }
    }
    if (!best) return;
    const real = dist(p, best);
    fly(p, best.x + best.vx * 0.2, best.y, best.z + best.vz * 0.2, pace[p.team] * 0.95, dt, 3);
    if (real < 3 && p.cd <= 0 && best.cd <= 0) {
      p.cd = 6.5 - skill[p.team] * 3 + rnd() * 3;
      const h = quaffle.holder;
      let target = h && h.team !== p.team && h.role !== "keeper" && rnd() < 0.55 ? h : foes[p.team][(rnd() * foes[p.team].length) | 0];
      if (target.user && target.hitImmune > 0) target = foes[p.team].find((o) => !o.user);
      strike(p, best, target);
    }
  }
  function aiSeeker(p, dt) {
    const t = m.time * 0.5 + p.phase;
    if (!snitch.out) { fly(p, Math.cos(t) * 32, 29 + Math.sin(t * 1.7) * 5, Math.sin(t) * 22, 13, dt); return; }
    const s = p.team ? 4 : -4;
    fly(p, snitch.x - snitch.vx * 0.22 + s * 0.4, snitch.y + Math.sin(t * 5) * 1.5, snitch.z + s, Math.max(24, pace[p.team] * 1.12), dt, 3);
  }

  // ---------------------------------------------------------------- bludgers and snitch
  function stepBludger(b, dt) {
    b.t -= dt; b.cd -= dt; b.rest -= dt; b.live -= dt; b.spin += dt * 9;
    const wild = b.live <= 0;
    if (wild && b.by !== -1) { b.by = -1; b.t = 0; }
    if (!b.target || b.t <= 0) {
      b.t = 5 + rnd() * 3.5;
      if (role === "beater" && user.stun <= 0 && rnd() < 0.62) b.target = user;
      else { do { b.target = players[(rnd() * players.length) | 0]; } while (b.target.role === "keeper" || (b.target.user && b.target.hitImmune > 0)); }
    }
    if (b.rest > 0) { // rebounding after a hit: wanders before it hunts again
      const f = Math.exp(-0.7 * dt); b.vx *= f; b.vy *= f; b.vz *= f;
      b.x = clamp(b.x + b.vx * dt, -60, 60); b.y = clamp(b.y + b.vy * dt, 2, 36); b.z = clamp(b.z + b.vz * dt, -36, 36);
      return;
    }
    const g = b.target, d = dist(b, g) || 1;
    const sp = wild ? 15 + diff.k * 7 : 35, k = Math.min(1, (wild ? 1.7 : 5) * dt);
    b.vx += ((g.x - b.x) / d * sp - b.vx) * k; b.vy += ((g.y - b.y) / d * sp - b.vy) * k; b.vz += ((g.z - b.z) / d * sp - b.vz) * k;
    b.x += b.vx * dt; b.y = Math.max(1.5, b.y + b.vy * dt); b.z += b.vz * dt;
    if (b.cd > 0 || d > 1.7) return;
    // Contact
    b.cd = 0.8; b.vy += 14; b.vx *= -0.4; b.vz *= -0.4; b.rest = role === "beater" ? 2.2 : 2; b.t = 0;
    const byTeam = b.by, byUser = b.byUser && byTeam >= 0;
    b.live = 0; b.byUser = false;
    if (g.stun > 0) return;
    const dodge = g.user ? (g.spin > 0 || g.hitImmune > 0) : rnd() < (byUser ? 0.04 + diff.k * 0.3 : 0.2 + skill[g.team] * 0.3);
    if (dodge) { emit("dodge", { user: g.user }); if (g.user) g.hitImmune = Math.max(g.hitImmune, 1); return; }
    g.stun = g.user ? 1.3 : 2.1;
    if (g.user) g.hitImmune = role === "beater" ? 2.5 : diff.immune;
    if (g.role === "seeker") m.race[g.team] = Math.max(0, m.race[g.team] - (g.user ? 0.15 : 0.12));
    if (byUser) { m.stats.hits++; momentum(0, 0.028); }
    else if (byTeam >= 0) momentum(byTeam, 0.02);
    drop(g, g.vx * 0.3, 3, g.vz * 0.3);
    emit("hit", { team: g.team, victim: g.user, user: byUser, x: g.x, y: g.y, z: g.z });
  }

  function stepSnitch(dt) {
    const s = snitch;
    if (!s.out) {
      if (m.time < releaseAt) return;
      s.out = true;
      const u = role === "seeker" ? user : null;
      const a = u ? u.yaw : rnd() * 6.28;
      s.x = u ? clamp(u.x + Math.cos(a) * 30, -45, 45) : Math.cos(a) * 25; s.z = u ? clamp(u.z + Math.sin(a) * 30, -28, 28) : Math.sin(a) * 18; s.y = 20;
      emit("snitch", {});
    }
    if (s.taken) { const p = s.taken; s.x = p.x + Math.cos(p.yaw) * 1.1; s.y = p.y + 0.9; s.z = p.z + Math.sin(p.yaw) * 1.1; return; }
    s.t -= dt;
    const ud = role === "seeker" ? dist(user, s) : 99;
    if (s.t <= 0 || hyp(s.wx - s.x, s.wy - s.y, s.wz - s.z) < 4) {
      s.t = (ud < 14 ? 1.3 : 2.4) + rnd() * 1.4;
      const a = Math.atan2(s.vz, s.vx) + (rnd() - 0.5) * (1.8 + diff.k * 1.6), r = 20 + rnd() * 14;
      s.wx = s.x + Math.cos(a) * r; s.wz = s.z + Math.sin(a) * r; s.wy = 6 + rnd() * 27;
      const e = Math.hypot(s.wx / 54, s.wz / 32);
      if (e > 1) { s.wx = -s.x * 0.5 + (rnd() - 0.5) * 30; s.wz = -s.z * 0.5 + (rnd() - 0.5) * 20; }
    }
    const top = BASE * (role === "seeker" ? 0.97 + diff.k * 0.15 + stage * 0.041 : 1);
    const tired = role === "seeker" ? 1 - m.race[0] * 0.16 : 1;
    s.bolt -= dt;
    const sp = top * tired * (s.bolt > 0 ? 1.75 : 1) * (ud < 5 ? 1.08 : ud > 32 ? 0.6 : 1);
    const d = hyp(s.wx - s.x, s.wy - s.y, s.wz - s.z) || 1, k = Math.min(1, (2.2 + diff.k * 1.6) * dt);
    s.vx += ((s.wx - s.x) / d * sp - s.vx) * k; s.vy += ((s.wy - s.y) / d * sp - s.vy) * k; s.vz += ((s.wz - s.z) / d * sp - s.vz) * k;
    s.x += s.vx * dt; s.y = clamp(s.y + s.vy * dt, 3, 38); s.z += s.vz * dt;

    for (let t = 0; t < 2; t++) {
      const p = seekers[t];
      if (p === user) {
        if (p.stun <= 0 && ud < 8.5) {
          const was = m.race[0];
          m.race[0] = Math.min(1, was + dt / (9 + diff.k * 6));
          // At a third and two thirds it bolts, so one good approach is never enough.
          if ((was < 0.34 && m.race[0] >= 0.34) || (was < 0.68 && m.race[0] >= 0.68)) { s.bolt = 1.7; s.t = 0; emit("bolt", {}); }
        }
        else m.race[0] = Math.max(0, m.race[0] - dt * 0.012);
        continue;
      }
      if (p.stun > 0) continue;
      const base = role === "seeker" ? diff.rival * (1 + stage * 0.02) / 78 : (0.0165 + (t ? (skill[1] - 0.55) * 0.006 : 0)) / length;
      m.race[t] += base * dt * (dist(p, s) < 14 ? 1 : 0.45) * (0.7 + rnd() * 0.6);
      if (m.race[t] >= 1) { caught(p); return; }
    }
  }
  function caught(p) {
    m.over = true; m.catcher = p.team; snitch.taken = p;
    m.score[p.team] += SNITCH_PTS; m.race[p.team] = 1;
    if (p.user) m.stats.catches++;
    m.winner = m.score[0] === m.score[1] ? -1 : m.score[0] > m.score[1] ? 0 : 1;
    emit("caught", { team: p.team, user: p.user, x: snitch.x, y: snitch.y, z: snitch.z });
  }
  function finishNow(team) { if (!m.over) caught(seekers[team]); }

  // ---------------------------------------------------------------- user actions
  /** name: "main" | "second"; power 0..1 for a charged throw. Returns true when something happened. */
  function action(name, power = 0) {
    const p = user, q = quaffle;
    if (!p || m.over || p.stun > 0) return false;
    if (role === "chaser") {
      if (q.holder === p) {
        if (name === "main") {
          const gd = Math.abs(HOOP_X - p.x), facing = Math.cos(p.yaw) > -0.1;
          if (!facing || gd > 62) { const to = bestMate(p, p.yaw); if (to) pass(p, to); return true; }
          // Long shots are less accurate; full power trades a little accuracy for speed.
          shoot(p, m.aimHoop, power, clamp(1.02 - Math.max(0, gd - 18) * 0.011 - power * 0.06, 0.45, 1));
          return true;
        }
        pass(p, m.aimMate || bestMate(p, p.yaw)); return true;
      }
      if (q.holder && q.holder.team === 0) {
        if (q.holder.role === "keeper" && q.holder.held < 0) return false;
        pass(q.holder, p); return true;
      }
      if (p.cd > 0) return false;
      p.cd = 0.9; p.lunge = 0.32; p.swing = 0.35; emit("lunge", {});
      return true;
    }
    if (role === "keeper") {
      if (q.holder === p) { pass(p, bestMate(p, m.input.x * 0.7)); return true; }
      if (p.cd > 0) return false;
      p.cd = 0.75; p.lunge = 0.24; p.swing = 0.35; emit("lunge", {});
      return true;
    }
    if (role === "beater") {
      if (p.cd > 0) return false;
      const b = m.beatBall;
      if (b && dist(b, p) < 7 && m.beatTarget) { p.cd = 1.3; strike(p, b, m.beatTarget); return true; }
      p.cd = 0.55; p.swing = 0.3; emit("lunge", {});
      return false;
    }
    if (role === "seeker") {
      if (p.cd > 0) return false;
      p.cd = 0.8; p.lunge = 0.34; p.swing = 0.45; emit("lunge", {});
      return true;
    }
    return false;
  }

  function userThink(dt) {
    const p = user, q = quaffle;
    if (role === "chaser") {
      if (q.holder === p) {
        // The aimed hoop is the one nearest to where the broom (plus the stick) points.
        const a = p.yaw + m.input.x * 0.22; let best = 9;
        for (let i = 0; i < 3; i++) {
          const da = Math.abs(wrap(Math.atan2(HOOPS[i].z - p.z, HOOP_X - p.x) - a)) + (i === m.aimHoop ? -0.02 : 0);
          if (da < best) { best = da; m.aimHoop = i; }
        }
        m.aimMate = bestMate(p, p.yaw);
      } else m.aimMate = null;
      if (p.lunge > 0 && q.holder && q.holder.team === 1 && q.holder.role === "chaser" && dist(p, q.holder) < 4.6 && q.holder.immune <= 0.35) { p.lunge = 0; steal(p, q.holder); }
    } else if (role === "beater") {
      let bd = 1e9; m.beatBall = null;
      for (const b of bludgers) {
        let d = dist(p, b) + (b.live > 0 && b.by === 0 ? 80 : 0) - (b.target === p ? 8 : 0);
        if (d < bd) { bd = d; m.beatBall = b; }
      }
      let bs = 1e9; const old = m.beatTarget; m.beatTarget = null;
      for (const o of foes[0]) {
        if (o.stun > 0) continue;
        const da = Math.abs(wrap(Math.atan2(o.z - p.z, o.x - p.x) - p.yaw - m.input.x * 0.2));
        const s = da * 22 + dist(o, p) * 0.4 - (quaffle.holder === o ? 14 : 0) - (o.role === "seeker" && snitch.out ? 6 : 0) - (o === old ? 4 : 0);
        if (s < bs) { bs = s; m.beatTarget = o; }
      }
    } else if (role === "seeker") {
      if (snitch.out && m.race[0] >= 1 && p.lunge > 0 && dist(p, snitch) < 5.5) caught(p);
    } else if (role === "keeper" && q.holder === p) {
      p.held += dt;
      if (p.held > 2.2) pass(p, bestMate(p));
    }
  }

  // ---------------------------------------------------------------- main step
  function sub(dt) {
    m.time += dt;
    if (m.over) m.overT += dt;
    for (const p of players) {
      p.stun -= dt; p.cd -= dt; p.immune -= dt; p.hitImmune -= dt; p.lunge -= dt; p.spin -= dt; p.swing -= dt;
      if (p === user) {
        if (m.over) { m.input.x = m.input.y = 0; m.input.boost = false; }
        if (role === "keeper") userKeeper(p, dt); else userFly(p, dt);
        continue;
      }
      if (p.stun > 0) { const f = Math.exp(-2 * dt); p.vx *= f; p.vz *= f; p.vy = p.vy * f - 3 * dt; p.roll += dt * 5; }
      else if (p.role === "chaser") aiChaser(p, dt);
      else if (p.role === "keeper") aiKeeper(p, dt);
      else if (p.role === "beater") aiBeater(p, dt);
      else aiSeeker(p, dt);
      // Keep riders from overlapping
      const o = players[(p.id + 1 + ((m.time * 60) | 0) % 13) % 14], d = dist(p, o);
      if (d < 2 && d > 0.01) { const f = (2 - d) * 2.5 / d; p.vx += (p.x - o.x) * f; p.vy += (p.y - o.y) * f; p.vz += (p.z - o.z) * f; }
      integrate(p, dt);
      if (p.stun <= 0) face(p, dt, p.role === "keeper" ? quaffle : null);
    }
    if (user) userThink(dt);
    if (!m.over) stepQuaffle(dt);
    for (const b of bludgers) if (!m.over) stepBludger(b, dt);
    if (!m.over || snitch.taken) stepSnitch(dt);
  }
  function step(dt) {
    dt = Math.min(dt, 0.1);
    const n = Math.max(1, Math.ceil(dt * 60 - 0.2));
    for (let i = 0; i < n; i++) sub(dt / n);
  }
  return m;
}

/** A simple stand-in for a human player. Used by tests and for balancing. level 0..1 */
export function botInput(m, level = 0.7, t = m.time) {
  const u = m.user, q = m.quaffle, i = m.input;
  if (!u) return;
  i.x = i.y = 0; i.boost = false;
  if (m.role === "chaser") {
    if (q.holder === u) { i.boost = m.stamina > 40; if (55 - u.x < 24 && Math.random() < 0.08 * level + 0.01) { if (Math.random() < level) { let f = -1; const k = m.players[7]; HOOPS.forEach((h, n) => { const s = Math.hypot(h.z - k.z, h.y - k.y); if (s > f) { f = s; m.aimHoop = n; } }); } m.action("main", level * 0.8); } }
    else if (q.holder && q.holder.team === 1 && dist(u, q.holder) < 5.5 && Math.random() < 0.1 * level) m.action("main");
    else if (q.holder && q.holder.team === 0 && u.x > q.holder.x && Math.random() < 0.02 * level) m.action("main");
  } else if (m.role === "keeper") {
    const l = m.landing(u.x);
    if (l && q.t > 0.32 - level * 0.12) { const dz = l.z - u.z, dy = l.y - u.y, d = Math.hypot(dz, dy) || 1; i.x = dz / Math.max(d, 1); i.y = dy / Math.max(d, 1); if (d > 5 && Math.random() < level * 0.15) m.action("main"); }
    else if (q.holder === u) m.action("second");
  } else if (m.role === "beater") {
    if (m.beatBall && dist(m.beatBall, u) < 5.5 && Math.random() < 0.12 * level) m.action("main");
  } else if (m.role === "seeker" && m.snitch.out) {
    const s = m.snitch, d = dist(u, s), da = wrap(Math.atan2(s.z - u.z, s.x - u.x) - u.yaw);
    if (level > 0.3) { i.x = clamp(da * 2, -1, 1); i.y = clamp((s.y - u.y) / Math.max(d, 1) * 1.2, -1, 1); }
    i.boost = m.stamina > 30 && d > 6 && Math.abs(da) < 0.6;
    if (m.race[0] >= 1 && d < 5 && Math.random() < 0.2) m.action("main");
  }
}

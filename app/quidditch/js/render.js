// Everything drawn in 3D. Static scenery is merged into a few meshes so phones stay fast.
import * as THREE from "../vendor/three.module.min.js";
import { HOOPS, HOOP_X, HOOP_R, PITCH_A, PITCH_B } from "./sim.js";
import { WORLD_START } from "./data.js";

const C = (c) => new THREE.Color(c);
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
const lerp = (a, b, k) => a + (b - a) * k;

const SKIES = {
  day: { top: "#2f7fd0", mid: "#8fc9ee", low: "#e6f3f2", fog: "#cfe6ea", sun: "#fff3d6", sunI: 2.5, hemi: "#cfe6ff", ground: "#6b8a4a", hemiI: 1.5, grass: "#4c9440", hill: "#5f8f62", cloud: "#ffffff" },
  gold: { top: "#33548c", mid: "#ee9a6b", low: "#ffd79a", fog: "#f3bd8d", sun: "#ffd09a", sunI: 2.7, hemi: "#ffd9bd", ground: "#5c5a3a", hemiI: 1.35, grass: "#5c8d38", hill: "#7d6a58", cloud: "#ffd2b0" },
  rain: { top: "#46586a", mid: "#7d90a0", low: "#a9b8c0", fog: "#93a4ae", sun: "#dfeaf2", sunI: 1.3, hemi: "#c6d5e0", ground: "#48583f", hemiI: 1.7, grass: "#3f7a40", hill: "#4e6a5c", cloud: "#8796a3" },
  night: { top: "#0b1430", mid: "#1d2f5c", low: "#4a5a8c", fog: "#26365f", sun: "#e8efff", sunI: 2.3, hemi: "#8fa4e0", ground: "#2c4a30", hemiI: 1.3, grass: "#3a8443", hill: "#1c2a49", cloud: "#33436f" },
};

/** Collects coloured parts and bakes them into one mesh. */
class Baker {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz));
    g.applyMatrix4(M);
    const col = C(color), P = g.attributes.position.array, N = g.attributes.normal.array;
    for (let i = 0; i < P.length; i++) { this.p.push(P[i]); this.n.push(N[i]); }
    for (let i = 0; i < P.length / 3; i++) this.c.push(col.r, col.g, col.b);
    g.dispose();
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 7), cone = new THREE.ConeGeometry(1, 1, 7);
const ball = new THREE.SphereGeometry(1, 10, 8), cone4 = new THREE.ConeGeometry(1, 1, 4), taper = new THREE.CylinderGeometry(0.62, 1, 1, 8);
const skins = ["#f0c6a0", "#d79b6c", "#8d5a3a", "#e8b48c", "#6d452d", "#f3d2b3"], hairs = ["#2a1c14", "#6b3a1c", "#c9502a", "#16161a", "#d8b46a", "#4a2c1a"];

/** A rider on a broom, facing +x. */
function riderGeometry(team, role, i, broom) {
  const b = new Baker(), skin = skins[(i * 5 + team.name.length) % 6], hair = hairs[(i * 7 + team.name.length) % 6];
  const wood = broom?.wood || "#6b4a2c", twig = broom?.twig || "#a98a55", metal = broom?.metal || "#b9b0a0";
  // Broom: slightly kinked handle, metal bands, brush of twigs
  b.add(cyl, wood, 0.85, -0.02, 0, 0, 0, Math.PI / 2 + 0.06, 0.05, 1.5, 0.05).add(cyl, wood, -0.35, -0.03, 0, 0, 0, Math.PI / 2 - 0.05, 0.055, 1.2, 0.055);
  b.add(ball, metal, 1.6, 0.03, 0, 0, 0, 0, 0.07).add(cyl, metal, -0.93, -0.06, 0, 0, 0, Math.PI / 2, 0.1, 0.14, 0.1);
  b.add(cone, twig, -1.28, -0.07, 0, 0, 0, -Math.PI / 2, 0.23, 0.75, 0.2).add(cone, twig, -1.62, -0.08, 0, 0, 0, Math.PI / 2, 0.2, 0.62, 0.16);
  for (let k = 0; k < 5; k++) b.add(cone4, twig, -1.85, -0.08 + Math.sin(k * 1.26) * 0.1, Math.cos(k * 1.26) * 0.1, 0, 0, Math.PI / 2, 0.05, 0.6, 0.05);
  // Body leaning forward
  b.add(taper, team.c1, -0.08, 0.42, 0, 0, 0, -0.75, 0.29, 0.86, 0.25);
  b.add(box, team.c2, 0.07, 0.43, 0, 0, 0, -0.75, 0.53, 0.11, 0.47);
  b.add(cyl, team.c2, 0.24, 0.72, 0, 0, 0, -0.75, 0.15, 0.12, 0.15);
  // Head, hair, goggles
  b.add(ball, skin, 0.42, 0.93, 0, 0, 0, 0, 0.21, 0.23, 0.2).add(ball, hair, 0.36, 0.99, 0, 0, 0, 0.25, 0.23, 0.21, 0.225);
  b.add(box, "#2b2320", 0.6, 0.97, 0, 0, 0, 0, 0.06, 0.07, 0.3);
  if (i % 3 === 1) b.add(ball, hair, 0.08, 0.98, 0, 0, 0, 0.5, 0.2, 0.08, 0.08);
  for (const s of [-1, 1]) {
    // Arms to the handle, legs tucked back
    if (!(role === "beater" && s === 1)) b.add(cyl, team.c1, 0.46, 0.38, s * 0.2, s * 0.25, 0, 0.75, 0.085, 0.62, 0.085).add(ball, role === "keeper" ? team.c2 : "#6b4a34", 0.7, 0.13, s * 0.11, 0, 0, 0, role === "keeper" ? 0.15 : 0.1);
    b.add(cyl, "#efe9dc", -0.22, 0.03, s * 0.2, s * 0.2, 0, 0.75, 0.12, 0.6, 0.12).add(cyl, "#4a3226", -0.62, -0.18, s * 0.2, 0, 0, 1.3, 0.1, 0.55, 0.1).add(box, "#33221a", -0.92, -0.25, s * 0.2, 0, 0, 0.3, 0.14, 0.26, 0.15);
  }
  if (role === "beater") b.add(cyl, team.c1, 0.2, 0.62, 0.34, 1.1, 0, 0.2, 0.09, 0.5, 0.09).add(ball, "#6b4a34", 0.22, 0.74, 0.58, 0, 0, 0, 0.1).add(taper, "#9a6b3c", 0.26, 1.12, 0.66, Math.PI, 0, 0.1, 0.12, 0.8, 0.12);
  if (role === "keeper") b.add(box, team.c2, 0.05, 0.66, 0, 0, 0, -0.75, 0.3, 0.1, 0.72);
  return b.geometry();
}

function pitchTexture(grass, big) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 640;
  const g = c.getContext("2d"), base = C(grass), X = (x) => (x / 160 + 0.5) * 1024, Y = (z) => (z / 100 + 0.5) * 640;
  for (let i = 0; i < 20; i++) { const k = base.clone().multiplyScalar(i % 2 ? 1.0 : 0.88); g.fillStyle = `#${k.getHexString()}`; g.fillRect(i * 51.2, 0, 52, 640); }
  for (let i = 0; i < 5000; i++) { g.fillStyle = i % 2 ? "rgba(255,255,200,.05)" : "rgba(0,30,0,.07)"; g.fillRect(Math.random() * 1024, Math.random() * 640, 3, 2); }
  g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 4;
  g.beginPath(); g.ellipse(512, 320, X(PITCH_A) - 512, Y(PITCH_B) - 320, 0, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(512, Y(-PITCH_B)); g.lineTo(512, Y(PITCH_B)); g.stroke();
  g.beginPath(); g.arc(512, 320, 50, 0, 7); g.stroke();
  for (const s of [-1, 1]) { g.fillStyle = "#d9c391"; g.beginPath(); g.ellipse(X(s * HOOP_X), 320, 45, 95, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.ellipse(X(s * 60), 320, 150, 175, 0, s > 0 ? 1.95 : -1.2, s > 0 ? 4.33 : 1.2); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = big ? 4 : 1;
  return t;
}
function glowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,.55)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: (window.devicePixelRatio || 1) < 2.5, powerPreference: "high-performance" });
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.3, 900);
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.flat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.maxRatio = Math.min(window.devicePixelRatio || 1, 2); this.ratio = this.maxRatio;
    this.slow = 0; this.fast = 0; this.avg = 16;
    this.camPos = new THREE.Vector3(0, 20, 0); this.look = new THREE.Vector3(1, 20, 0);
    this.camYaw = 0; this.camPitch = 0; this.shake = 0; this.fov = 60; this.time = 0; this.cheer = 0;
    this.glow = glowTexture();
    this.sun = new THREE.DirectionalLight(0xffffff, 2); this.hemi = new THREE.HemisphereLight(0xffffff, 0x448844, 1.4);
    this.scene.add(this.sun, this.hemi);
    this.world = null; this.actors = null; this.resize();
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener("webglcontextrestored", () => { this.lost = false; });
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.w = w; this.h = h; this.portrait = h > w;
    this.gl.setPixelRatio(this.ratio); this.gl.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }

  /** Lower the drawing resolution when frames are slow; raise it again when there is room. */
  adapt(ms) {
    if (ms > 100) return;
    this.avg += (ms - this.avg) * 0.05;
    if (this.avg > 21) { this.slow++; this.fast = 0; } else { this.slow = 0; this.fast = this.avg < 17.6 ? this.fast + 1 : 0; }
    if (this.slow > 40 && this.ratio > 0.75) { this.ratio = Math.max(0.75, this.ratio * 0.82); this.slow = 0; this.fast = -1200; this.avg = 17; this.resize(); }
    else if (this.fast > 900 && this.ratio < this.maxRatio) { this.ratio = Math.min(this.maxRatio, this.ratio * 1.12); this.fast = 0; this.resize(); }
  }

  free(group) {
    if (!group) return;
    this.scene.remove(group);
    group.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose();
      if (o.material && o.material !== this.mat && o.material !== this.flat) { if (o.material.map && o.material.map !== this.glow) o.material.map.dispose(); o.material.dispose(); }
    });
  }

  // ------------------------------------------------------------ scenery
  buildWorld(skyId, home, away, stage) {
    const key = [skyId, home.id, away.id, stage >= WORLD_START].join();
    if (this.worldKey === key) return;
    this.worldKey = key;
    this.free(this.world);
    const sky = SKIES[skyId], g = this.world = new THREE.Group(), cup = stage >= WORLD_START;
    this.scene.fog = new THREE.Fog(sky.fog, 130, 520); this.scene.background = C(sky.low);
    this.sun.color.set(sky.sun); this.sun.intensity = sky.sunI; this.sun.position.set(-60, 90, 55);
    this.hemi.color.set(sky.hemi); this.hemi.groundColor.set(sky.ground); this.hemi.intensity = sky.hemiI;

    // Sky dome with a vertical gradient
    const dome = new THREE.SphereGeometry(620, 20, 14), pos = dome.attributes.position, col = [], top = C(sky.top), mid = C(sky.mid), low = C(sky.low), k = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { const h = pos.getY(i) / 620; if (h < 0.28) k.copy(low).lerp(mid, Math.max(0, h) / 0.28); else k.copy(mid).lerp(top, Math.min(1, (h - 0.28) / 0.5)); col.push(k.r, k.g, k.b); }
    dome.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    this.dome = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); this.dome.renderOrder = -2; g.add(this.dome);
    if (skyId === "night") {
      const p = []; for (let i = 0; i < 260; i++) { const a = Math.random() * 6.28, e = 0.25 + Math.random() * 1.2; p.push(Math.cos(a) * Math.cos(e) * 580, Math.sin(e) * 580, Math.sin(a) * Math.cos(e) * 580); }
      const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      g.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: "#dfe8ff", size: 2.2, sizeAttenuation: false, fog: false })));
    }
    if (skyId !== "rain") {
      const disc = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: sky.sun, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
      disc.position.set(330, skyId === "gold" ? 95 : 260, -330); disc.scale.setScalar(skyId === "gold" ? 260 : 130); g.add(disc);
    }

    // Ground and pitch
    const ground = new THREE.Mesh(new THREE.CircleGeometry(640, 40), new THREE.MeshLambertMaterial({ color: C(sky.grass).multiplyScalar(0.8) }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.3; g.add(ground);
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(160, 100), new THREE.MeshLambertMaterial({ map: pitchTexture(sky.grass, this.maxRatio > 1) }));
    pitch.rotation.x = -Math.PI / 2; g.add(pitch);

    const b = new Baker(), lit = new Baker(), crowd = [];
    // Hills
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * 6.283 + (i % 3) * 0.08, r = 330 + (i * 37 % 90), h = 45 + (i * 53 % 80);
      b.add(ball, C(sky.hill).multiplyScalar(0.85 + (i % 4) * 0.08), Math.cos(a) * r, -14, Math.sin(a) * r, 0, a, 0, 70 + (i * 29 % 50), h, 80);
    }
    if (cup) {
      // One continuous stadium bowl with flags and floodlights
      const N = 40;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * 6.2832, ca = Math.cos(a), sa = Math.sin(a), side = ca > 0.3 ? away : ca < -0.3 ? home : null;
        for (let r = 0; r < 4; r++) {
          const R = 92 + r * 8, x = ca * R, z = sa * (R - 24), y = 5 + r * 6.5;
          const ang = -Math.atan2(sa * R, ca * (R - 24));
          b.add(box, r % 2 ? "#cfc8ba" : "#b9b2a5", x, y / 2, z, 0, ang, 0, 8.4, y, 17.5);
          b.add(box, side ? side.c1 : i % 2 ? home.c2 : away.c2, x - ca * 4, y - 0.7, z - sa * 4, 0, ang, 0, 0.8, 1.7, 17.6);
          for (let s = 0; s < 10; s++) crowd.push(x + Math.sin(a) * (s - 4.5) * 1.65 + (Math.random() - 0.5), y + 1.1, z - ca * (s - 4.5) * 1.65 + (Math.random() - 0.5), side ? (Math.random() < 0.7 ? side.c1 : side.c2) : Math.random() < 0.5 ? home.c1 : away.c1);
        }
        if (i % 4 === 0) { const f = (i / 4) % 2 ? home : away; b.add(cyl, "#8a8378", ca * 121, 20, sa * 97, 0, 0, 0, 0.35, 40, 0.35).add(box, f.c1, ca * 121, 38, sa * 97 + 3.2, 0, 0, 0, 0.2, 2.2, 6).add(box, f.c2, ca * 121, 35.8, sa * 97 + 3.2, 0, 0, 0, 0.2, 2.2, 6); }
      }
      for (const [x, z] of [[-88, -78], [88, -78], [-88, 78], [88, 78]]) { b.add(cyl, "#6f7480", x, 30, z, 0, 0, 0, 1, 60, 1); lit.add(box, "#fffbe6", x * 0.985, 60, z * 0.985, 0, Math.atan2(x, z), 0, 14, 7, 1); }
    } else {
      // School grounds: tall cloth-draped wooden towers, and a castle on the hill
      const N = 18;
      for (let i = 0; i < N; i++) {
        const a = ((i + 0.5) / N) * 6.2832, x = Math.cos(a) * 92, z = Math.sin(a) * 62, t = Math.cos(a) < 0 ? home : away, h = 15 + (i % 3) * 5, ry = -Math.atan2(Math.sin(a) * 92, Math.cos(a) * 62);
        b.add(box, "#6d4d33", x, h / 2, z, 0, ry, 0, 8, h, 11);
        for (let s = 0; s < 4; s++) b.add(box, s % 2 ? t.c2 : t.c1, x - Math.cos(a) * 0.3, h * 0.62, z - Math.sin(a) * 0.3, 0, ry, 0, 8.4 + s * 0.35, h * 0.72 + s * 0.1, 11.3 - s * 2.9);
        b.add(box, "#8a6544", x, h + 0.2, z, 0, ry, 0, 9.4, 0.8, 12.4);
        for (const s of [-1, 1]) b.add(cyl, "#6d4d33", x + Math.sin(a) * s * 5.2 + Math.cos(a) * 3.4, h + 3.4, z - Math.cos(a) * s * 5.2 + Math.sin(a) * 3.4, 0, 0, 0, 0.3, 6.5, 0.3);
        b.add(cone4, t.c1, x + Math.cos(a) * 1.6, h + 9, z + Math.sin(a) * 1.6, 0, ry + Math.PI / 4, 0, 8, 5.5, 8).add(cyl, "#3d2a1c", x, h + 13, z, 0, 0, 0, 0.15, 5, 0.15).add(box, t.c2, x + 1.4, h + 14.6, z, 0, 0, 0, 2.8, 1.5, 0.12);
        for (let r = 0; r < 2; r++) for (let s = 0; s < 8; s++) crowd.push(x + Math.sin(a) * (s - 3.5) * 1.35 - Math.cos(a) * (2.6 - r * 2), h + 1.5 + r * 0.8, z - Math.cos(a) * (s - 3.5) * 1.35 - Math.sin(a) * (2.6 - r * 2), Math.random() < 0.6 ? t.c1 : Math.random() < 0.5 ? t.c2 : "#3a3230");
      }
      const cx = 235, cz = -95, st = "#8f8a86", rf = "#46505e";
      b.add(ball, C(sky.hill).multiplyScalar(0.8), cx, -8, cz, 0, 0, 0, 105, 42, 90);
      b.add(box, st, cx, 48, cz, 0, 0.3, 0, 34, 34, 62).add(cone4, rf, cx, 72, cz, 0, 0.3 + Math.PI / 4, 0, 34, 16, 34);
      [[-18, -34, 58, 8], [14, -42, 78, 7], [-20, 6, 92, 9], [18, 22, 66, 8], [-14, 44, 74, 7], [-30, 26, 48, 6], [4, 62, 52, 6], [26, -12, 104, 6], [-32, -14, 50, 5]].forEach(([x, z, h, r], i) => {
        b.add(cyl, C(st).multiplyScalar(0.9 + (i % 3) * 0.07), cx + x, 14 + h / 2, cz + z, 0, 0, 0, r, h, r).add(cyl, "#77736f", cx + x, 14 + h, cz + z, 0, 0, 0, r * 1.16, 3, r * 1.16).add(cone, rf, cx + x, 14 + h + r * 1.6, cz + z, 0, 0, 0, r * 1.25, r * 3.2, r * 1.25);
        for (let w = 0; w < 5; w++) lit.add(box, "#ffd98a", cx + x - r * 0.97, 30 + w * h * 0.15, cz + z + ((w * 7) % 5 - 2), 0, 0, 0, 0.6, 3, 1.3);
      });
      const lake = new THREE.Mesh(new THREE.CircleGeometry(75, 24), new THREE.MeshBasicMaterial({ color: C(sky.mid).lerp(C("#ffffff"), 0.12) })); lake.rotation.x = -Math.PI / 2; lake.position.set(190, 0.2, 105); lake.scale.set(1.3, 0.8, 1); g.add(lake);
    }
    // Trees
    for (let i = 0; i < 60; i++) { const a = i * 2.399, r = 150 + (i * 31 % 130); if (cup && r < 170) continue; const h = 10 + (i % 5) * 3; b.add(cone, C(sky.hill).multiplyScalar(0.55 + (i % 3) * 0.08), Math.cos(a) * r, h / 2, Math.sin(a) * r, 0, 0, 0, h * 0.32, h, h * 0.32); }
    // Hoops
    for (const s of [-1, 1]) for (const h of HOOPS) {
      const c = s < 0 ? home : away;
      b.add(cyl, "#d9a93a", s * HOOP_X, (h.y - HOOP_R) / 2, h.z, 0, 0, 0, 0.17, h.y - HOOP_R, 0.17).add(cyl, c.c1, s * HOOP_X, 2.5, h.z, 0, 0, 0, 0.5, 5, 0.5);
      b.add(new THREE.TorusGeometry(HOOP_R + 0.12, 0.17, 6, 26), "#f0c14c", s * HOOP_X, h.y, h.z, 0, Math.PI / 2, 0);
    }
    const scenery = new THREE.Mesh(b.geometry(), this.flat); g.add(scenery);
    g.add(new THREE.Mesh(lit.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));

    const people = this.crowd = new THREE.InstancedMesh(new THREE.BoxGeometry(...(cup ? [1.15, 2.3, 1] : [0.85, 1.7, 0.7])), new THREE.MeshLambertMaterial(), crowd.length / 4);
    for (let i = 0; i < crowd.length; i += 4) { M.makeTranslation(crowd[i], crowd[i + 1], crowd[i + 2]); people.setMatrixAt(i / 4, M); people.setColorAt(i / 4, C(crowd[i + 3])); }
    people.frustumCulled = false; g.add(people);

    // Clouds
    const cb = new Baker();
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 210 + (i * 47 % 210), y = 95 + (i * 23 % 70); for (let j = 0; j < 4; j++) cb.add(ball, sky.cloud, Math.cos(a) * r + (j - 1.5) * 17, y + (j % 2) * 5, Math.sin(a) * r + (j % 3) * 7, 0, 0, 0, 19 - Math.abs(j - 1.5) * 5, 8, 13); }
    this.clouds = new THREE.Mesh(cb.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.86 })); g.add(this.clouds);

    this.rain = null;
    if (skyId === "rain") {
      const p = []; for (let i = 0; i < 380; i++) { const x = (Math.random() - 0.5) * 60, y = Math.random() * 40 - 20, z = (Math.random() - 0.5) * 60; p.push(x, y, z, x + 0.12, y + 1.5, z); }
      const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: "#dce9f2", transparent: true, opacity: 0.4 })); this.rain.frustumCulled = false; g.add(this.rain);
    }
    this.scene.add(g);
  }

  // ------------------------------------------------------------ players and balls
  buildActors(match, home, away, broom) {
    this.free(this.actors);
    const g = this.actors = new THREE.Group(); this.riders = [];
    this.capes = [home, away].map((t) => {
      const geo = new THREE.PlaneGeometry(1.5, 0.95, 5, 2); geo.rotateX(Math.PI / 2); geo.translate(-0.75, 0, 0);
      geo.userData.base = geo.attributes.position.array.slice();
      return { geo, mat: new THREE.MeshLambertMaterial({ color: t.c1, side: THREE.DoubleSide }) };
    });
    match.players.forEach((p, i) => {
      const t = p.team ? away : home, r = new THREE.Group(); r.rotation.order = "YZX";
      const body = new THREE.Mesh(riderGeometry(t, p.role, i, p.team === 0 ? broom : null), this.mat);
      const cape = new THREE.Mesh(this.capes[p.team].geo, this.capes[p.team].mat); cape.position.set(0.14, 0.76, 0); cape.rotation.z = 0.3;
      r.add(body, cape); r.scale.setScalar(1.25); g.add(r); this.riders.push(r);
    });
    // Quaffle, bludgers, snitch
    const qb = new Baker().add(ball, "#b3261e", 0, 0, 0, 0, 0, 0, 0.42); for (const s of [-1, 1]) qb.add(ball, "#7d1512", s * 0.3, 0, 0, 0, 0, 0, 0.17).add(ball, "#7d1512", 0, s * 0.3, 0, 0, 0, 0, 0.17).add(ball, "#7d1512", 0, 0, s * 0.3, 0, 0, 0, 0.17);
    this.quaffle = new THREE.Mesh(qb.geometry(), this.mat);
    this.qGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: "#ff7a55", transparent: true, opacity: 0.55, depthWrite: false })); this.qGlow.scale.setScalar(2.6);
    const bb = new Baker().add(ball, "#26262b", 0, 0, 0, 0, 0, 0, 0.55); for (let i = 0; i < 8; i++) bb.add(ball, "#54545e", Math.cos(i * 0.785) * 0.52, Math.sin(i * 2.1) * 0.25, Math.sin(i * 0.785) * 0.52, 0, 0, 0, 0.1);
    const bg = bb.geometry(); this.bludgers = match.bludgers.map(() => { const x = new THREE.Mesh(bg, this.mat); g.add(x); return x; });
    this.snitch = new THREE.Group();
    this.snitch.add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), new THREE.MeshBasicMaterial({ color: "#ffd23e" })));
    this.wings = [-1, 1].map((s) => { const wg = new THREE.PlaneGeometry(0.32, 1.0); wg.rotateX(Math.PI / 2); wg.translate(0, 0, s * 0.62); const w = new THREE.Mesh(wg, new THREE.MeshBasicMaterial({ color: "#fff4c9", side: THREE.DoubleSide, transparent: true, opacity: 0.85 })); this.snitch.add(w); return w; });
    this.sGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: "#ffcf3a", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.snitch.add(this.sGlow);
    // Aim ring, landing ring, blob shadows
    const ringMat = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false, depthTest: false });
    this.aim = new THREE.Mesh(new THREE.TorusGeometry(HOOP_R + 0.1, 0.24, 6, 30), ringMat("#ffffff")); this.aim.rotation.y = Math.PI / 2;
    this.land = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 32), ringMat("#ffffff")); this.land.rotation.y = Math.PI / 2; this.land.renderOrder = 5;
    this.dot = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20), ringMat("#e8402a")); this.dot.rotation.y = Math.PI / 2; this.dot.renderOrder = 5;
    const sh = new THREE.CircleGeometry(1.1, 14); sh.rotateX(-Math.PI / 2);
    this.shadows = new THREE.InstancedMesh(sh, new THREE.MeshBasicMaterial({ color: "#0a1c08", transparent: true, opacity: 0.32, depthWrite: false }), 18); this.shadows.frustumCulled = false; this.shadows.renderOrder = 1;
    // Particles: one pool for sparks, confetti and trails
    const n = this.pn = 240, pg = new THREE.BufferGeometry(); this.pi = 0;
    this.pp = new Float32Array(n * 3).fill(-999); this.pc = new Float32Array(n * 3); this.pv = new Float32Array(n * 3); this.pl = new Float32Array(n); this.pg = new Float32Array(n);
    pg.setAttribute("position", new THREE.BufferAttribute(this.pp, 3)); pg.setAttribute("color", new THREE.BufferAttribute(this.pc, 3));
    this.points = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.75, map: this.glow, vertexColors: true, transparent: true, depthWrite: false })); this.points.frustumCulled = false;
    // Speed streaks around the camera
    const sp = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 2.6 + (i % 5) * 0.9, z = -4 - (i % 7) * 3; sp.push(Math.cos(a) * r, Math.sin(a) * r, z, Math.cos(a) * r, Math.sin(a) * r, z - 2.2); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.streaks = new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false })); this.streaks.frustumCulled = false;
    g.add(this.quaffle, this.qGlow, this.snitch, this.aim, this.land, this.dot, this.shadows, this.points, this.streaks);
    this.teamCol = [[C(home.c1), C(home.c2)], [C(away.c1), C(away.c2)]];
    this.gold = C("#ffd23e"); this.white = C("#ffffff"); this.smoke = C("#c9c0b4");
    this.scene.add(g);
    this.snap = true;
  }

  spark(x, y, z, vx, vy, vz, col, life, grav) {
    const i = this.pi = (this.pi + 1) % this.pn, j = i * 3;
    this.pp[j] = x; this.pp[j + 1] = y; this.pp[j + 2] = z; this.pv[j] = vx; this.pv[j + 1] = vy; this.pv[j + 2] = vz;
    this.pc[j] = col.r; this.pc[j + 1] = col.g; this.pc[j + 2] = col.b; this.pl[i] = life; this.pg[i] = grav;
  }
  burst(x, y, z, n, speed, cols, life = 1, grav = 9) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), s = speed * (0.4 + Math.random() * 0.6); this.spark(x, y, z, Math.cos(a) * r * s, u * s + 2, Math.sin(a) * r * s, cols[i % cols.length], life * (0.6 + Math.random() * 0.5), grav); }
  }
  onEvent(e) {
    if (e.t === "goal") { this.burst(e.x, e.y, e.z, 70, 13, this.teamCol[e.team], 1.7, 7); this.cheer = 2.2; }
    else if (e.t === "caught") { this.burst(e.x, e.y, e.z, 110, 12, [this.gold, this.white], 2.4, 3); this.cheer = 6; }
    else if (e.t === "hit") { this.burst(e.x, e.y, e.z, 16, 7, [this.smoke, this.white], 0.6, 2); if (e.victim) this.shake = 0.8; }
    else if (e.t === "bat") { this.burst(e.x, e.y, e.z, 12, 9, [this.white, this.gold], 0.35, 0); if (e.user) this.shake = 0.35; }
    else if (e.t === "save") { this.burst(e.x, e.y, e.z, 20, 8, [this.white, this.teamCol[e.team][0]], 0.6, 4); if (e.user) this.shake = 0.3; }
    else if (e.t === "bolt") this.burst(this.snitch.position.x, this.snitch.position.y, this.snitch.position.z, 24, 9, [this.gold], 0.7, 1);
  }

  draw(m, dt, menu) {
    if (this.lost) return;
    this.time += dt; const T = this.time;
    // Cape cloth: one shared geometry per team, 18 vertices each
    for (const c of this.capes) { const a = c.geo.attributes.position, base = c.geo.userData.base; for (let i = 0; i < a.count; i++) { const x = base[i * 3]; a.array[i * 3 + 1] = Math.sin(T * 11 + x * 4 + base[i * 3 + 2] * 2) * 0.13 * -x; a.array[i * 3 + 2] = base[i * 3 + 2] * (0.55 - x * 0.35); } a.needsUpdate = true; }
    m.players.forEach((p, i) => {
      const r = this.riders[i]; r.position.set(p.x, p.y + Math.sin(T * 2.6 + i) * 0.12, p.z);
      let roll = p.roll; if (p.user && p.spin > 0) roll += (0.5 - p.spin) * 2 * 6.283;
      r.rotation.set(roll, -p.yaw + (p.swing > 0 ? Math.sin(p.swing * 9) * 0.5 : 0), p.pitch);
      M.makeTranslation(p.x, 0.06, p.z); const s = Math.max(0.5, 1.5 - p.y * 0.022); M.scale(S.set(s, 1, s)); this.shadows.setMatrixAt(i, M);
    });
    const q = m.quaffle, sn = m.snitch;
    this.quaffle.position.set(q.x, q.y, q.z); this.quaffle.rotation.x += dt * 3; this.qGlow.position.copy(this.quaffle.position); this.qGlow.visible = q.state !== "held" || !q.holder.user;
    M.makeTranslation(q.x, 0.07, q.z); M.scale(S.set(0.6, 1, 0.6)); this.shadows.setMatrixAt(14, M);
    m.bludgers.forEach((b, i) => { const o = this.bludgers[i]; o.position.set(b.x, b.y, b.z); o.rotation.set(b.spin, b.spin * 0.7, 0); M.makeTranslation(b.x, 0.07, b.z); M.scale(S.set(0.7, 1, 0.7)); this.shadows.setMatrixAt(15 + i, M); if (b.live > 0 && Math.random() < 0.6) this.spark(b.x, b.y, b.z, 0, 0, 0, this.smoke, 0.35, 0); });
    this.snitch.visible = sn.out; M.makeTranslation(sn.x, sn.out ? 0.07 : -9, sn.z); M.scale(S.set(0.4, 1, 0.4)); this.shadows.setMatrixAt(17, M);
    this.shadows.instanceMatrix.needsUpdate = true;
    if (sn.out) {
      this.snitch.position.set(sn.x, sn.y, sn.z); this.snitch.rotation.y = -Math.atan2(sn.vz, sn.vx);
      const f = Math.sin(T * 60) * 0.7; this.wings[0].rotation.x = f; this.wings[1].rotation.x = -f;
      const d = this.camPos.distanceTo(this.snitch.position); this.sGlow.scale.setScalar(1.8 + d * 0.055 + Math.sin(T * 9) * 0.3);
      if (Math.random() < 0.5) this.spark(sn.x, sn.y, sn.z, Math.random() - 0.5, -0.5, Math.random() - 0.5, this.gold, 0.9, 0.6);
    }
    // Aids for the current role
    const u = m.user, carrying = u && q.holder === u && u.role === "chaser";
    this.aim.visible = !!carrying && !menu; if (carrying) { const h = HOOPS[m.aimHoop]; this.aim.position.set(HOOP_X, h.y, h.z); this.aim.scale.setScalar(1 + Math.sin(T * 9) * 0.04 + m.input.charge * 0.12); this.aim.material.color.setHSL(0.13 - m.input.charge * 0.13, 1, 0.62); }
    let l = null; if (u && u.role === "keeper" && !m.over && q.t >= (m.hintDelay || 0)) { l = m.landing(u.x); }
    this.land.visible = this.dot.visible = !!l; if (l) { this.land.position.set(u.x, l.y, l.z); this.dot.position.copy(this.land.position); this.land.scale.setScalar(1 + l.t * 5.5); this.land.material.color.setHSL(l.t > 0.35 ? 0.13 : 0.02, 1, 0.6); }
    // Particles
    for (let i = 0; i < this.pn; i++) { const j = i * 3; if (this.pl[i] <= 0) { if (this.pp[j + 1] > -900) this.pp[j + 1] = -999; continue; } this.pl[i] -= dt; this.pv[j + 1] -= this.pg[i] * dt; this.pp[j] += this.pv[j] * dt; this.pp[j + 1] += this.pv[j + 1] * dt; this.pp[j + 2] += this.pv[j + 2] * dt; }
    this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.color.needsUpdate = true;
    // Crowd bounces as one when something good happens
    this.cheer = Math.max(0, this.cheer - dt); this.crowd.position.y = this.cheer > 0 ? Math.abs(Math.sin(T * 9)) * 0.7 * Math.min(1, this.cheer) : Math.sin(T * 1.6) * 0.06;
    this.clouds.rotation.y += dt * 0.003;

    if (menu) this.menuCamera(m, dt); else this.gameCamera(m, dt);
    this.dome.position.set(this.cam.position.x, 0, this.cam.position.z);
    if (this.rain) { this.rain.position.set(this.cam.position.x, this.cam.position.y - ((T * 34) % 20) + 10, this.cam.position.z); }
    this.gl.render(this.scene, this.cam);
  }

  gameCamera(m, dt) {
    if (this.shifted) { this.shifted = false; this.cam.clearViewOffset(); }
    const p = m.user; let fov = this.portrait ? 78 : 58;
    if (m.over && m.snitch.taken) { // orbit the catch
      const w = m.snitch.taken, a = m.overT * 0.7 + 2.4; V.set(w.x + Math.cos(a) * 8, w.y + 2, w.z + Math.sin(a) * 8); V2.set(w.x, w.y + 0.6, w.z);
      this.camPos.lerp(V, Math.min(1, 3 * dt)); this.look.lerp(V2, Math.min(1, 5 * dt)); this.streaks.material.opacity = 0;
    } else if (p.role === "keeper") {
      const back = this.portrait ? 17.5 : 11;
      V.set(p.x - back, 17.5 + (p.y - 15) * 0.35, p.z * 0.45); V2.set(6, 13 + (p.y - 15) * 0.2, p.z * 0.35 + m.quaffle.z * 0.06);
      const k = this.snap ? 1 : Math.min(1, 7 * dt); this.camPos.lerp(V, k); this.look.lerp(V2, k); fov = this.portrait ? 68 : 60; this.streaks.material.opacity = 0;
    } else {
      const k = this.snap ? 1 : Math.min(1, 5.5 * dt); let d = p.yaw - this.camYaw; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832;
      this.camYaw += d * k; this.camPitch = lerp(this.camPitch, p.pitch, k);
      const c = Math.cos(this.camPitch * 0.7), fx = Math.cos(this.camYaw) * c, fy = Math.sin(this.camPitch * 0.7), fz = Math.sin(this.camYaw) * c, back = this.portrait ? 8.6 : 7.2;
      V.set(p.x - fx * back, Math.max(1.6, p.y + 2.6 - fy * back), p.z - fz * back);
      this.camPos.lerp(V, this.snap ? 1 : Math.min(1, 14 * dt));
      this.look.set(p.x + fx * 12, p.y + 1.3 + fy * 12, p.z + fz * 12);
      if (p.boosting || p.lunge > 0) fov += 11;
      const o = this.streaks.material; o.opacity = lerp(o.opacity, p.boosting ? 0.5 : 0.1, Math.min(1, 5 * dt));
    }
    this.snap = false;
    this.fov = lerp(this.fov, fov, Math.min(1, 5 * dt));
    if (Math.abs(this.cam.fov - this.fov) > 0.05) { this.cam.fov = this.fov; this.cam.updateProjectionMatrix(); }
    this.shake = Math.max(0, this.shake - dt * 1.8);
    const s = this.shake * 0.7; this.cam.position.set(this.camPos.x + (Math.random() - 0.5) * s, this.camPos.y + (Math.random() - 0.5) * s, this.camPos.z + (Math.random() - 0.5) * s);
    this.cam.lookAt(this.look);
    if (p.role !== "keeper" && !m.over) this.cam.rotateZ(-p.roll * 0.16);
    this.streaks.position.copy(this.cam.position); this.streaks.quaternion.copy(this.cam.quaternion);
    this.streaks.translateZ((this.time * 40) % 3);
  }

  menuCamera(m, dt) {
    // A hero shot: your rider on your best broom, castle or stadium behind
    const T = this.time, h = this.riders[1], a = 0.62 + Math.sin(T * 0.22) * 0.16;
    this.riders.forEach((r, i) => { r.visible = i === 1; });
    h.position.set(-6, 24 + Math.sin(T * 1.1) * 0.35, 6); h.rotation.set(Math.sin(T * 0.8) * 0.16, 0.0, 0.1 + Math.sin(T * 1.1 + 1.2) * 0.06);
    this.quaffle.visible = this.qGlow.visible = false; this.bludgers.forEach((b) => { b.visible = false; });
    this.streaks.material.opacity = 0.1;
    // Three-quarter view from the front; the picture is shifted into the part of the screen the menu leaves free
    const R = this.portrait ? 6.4 : 5.6;
    this.cam.position.set(h.position.x + Math.cos(a) * R * 0.75, h.position.y + 0.5, h.position.z + Math.sin(a) * R * 1.3);
    V.set(h.position.x - 0.25, h.position.y + 0.35, h.position.z);
    this.cam.fov = this.fov = this.portrait ? 62 : 52; this.shifted = true;
    this.cam.setViewOffset(this.w, this.h, this.portrait ? 0 : this.w * 0.27, this.portrait ? this.h * 0.225 : 0, this.w, this.h); this.cam.lookAt(V);
    this.streaks.position.copy(this.cam.position); this.streaks.quaternion.copy(this.cam.quaternion);
  }

  /** World point → screen. Writes into out: x, y (px), on (inside the frame), behind. */
  project(o, out, lift = 0) {
    V.set(o.x, o.y + lift, o.z).applyMatrix4(this.cam.matrixWorldInverse); out.behind = V.z > -0.3;
    V.applyMatrix4(this.cam.projectionMatrix); let x = V.x, y = V.y; if (out.behind) { x = -x; y = -y; }
    out.on = !out.behind && Math.abs(x) < 0.94 && Math.abs(y) < 0.9; out.nx = x; out.ny = y;
    out.x = (x + 1) / 2 * this.w; out.y = (1 - y) / 2 * this.h; return out;
  }
}

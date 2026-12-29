// Custom Mot Kiem V5 seamless portal vortex modeled on pixelfx arcane/portal.js (MIT License).
import { fit, cycle, tileNoise, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { tone, mote, floorRing } from "../arcane/_lib.js";

const D = 2.0;
const V5_JADE = ["#14232c", "#213f4b", "#336675", "#4c919e", "#76bcc2", "#aedcd8", "#e0f5ef"];
const LANTERN_GOLD = 0xe8b96a;

export const meta = {
  name: "Portal loop",
  desc: "Seamless V5 void vortex for the Eastern stone gate: hard-stepped spiral bands, dark-ink rim, drifting lantern motes, subtle floor rune glow.",
  tags: ["portal", "loop", "motkiem", "v5"],
  size: [128, 128],
  origin: [64, 114],
  duration: D,
  loop: true,
  fps: 30,
  bg: "ground",
  options: { palette: V5_JADE, width: 20, height: 34, seed: 11 },
};

const wrapPi = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);

export function draw(p, t, o) {
  const C = fit(o.palette, 7);
  const rx = o.width ?? 20;
  const ry = o.height ?? 34;
  const ph = (t % D) / D;
  const S = o.seed ?? 11;
  const CY = -48;

  const rim = (th) =>
    1 + 0.032 * tileNoise((th / TAU) * 8 + ph * 8, ph * 4, 8, 4, S) + 0.015 * Math.sin(th * 3 - ph * TAU * 2);

  const spots = [ph * TAU * 2 - 0.7, ph * TAU * 2 + Math.PI - 0.7];
  const hot = (th) =>
    Math.max(
      Math.exp(-(wrapPi(th - spots[0]) ** 2) / 0.14),
      0.75 * Math.exp(-(wrapPi(th - spots[1]) ** 2) / 0.1)
    ) + 0.25 * Math.max(0, Math.cos(th + 2.2));

  // Subtle ground rune ring beneath the doorway
  floorRing(p, 0, -2, rx + 11, 0.26, C[4], 0.52 + 0.16 * Math.sin(ph * TAU * 2));
  floorRing(p, 0, -2, rx + 4, 0.26, C[5], 0.42);
  p.glow(0, -2, rx + 14, C[4], 0.16);

  // Upright vortex with crisp V5 dark-ink rim and stepped spiral arms
  p.shade(-rx - 4, CY - ry - 4, rx + 4, CY + ry + 4, (x, y, out) => {
    const u = x / rx;
    const v = (y - CY) / ry;
    const r = Math.hypot(u, v) || 1e-6;
    const th = Math.atan2(v, u);
    const R0 = rim(th);
    const g = Math.hypot(u / rx, v / ry) / r;
    const e = (r - R0) / g;
    const h = hot(th);
    if (e > 2.2) return;
    if (e > 0.9) {
      out.c = C[0];
      return;
    }
    if (e > -0.3) {
      out.c = h > 0.58 ? C[6] : h > 0.28 ? C[5] : C[3];
      out.k = 0.14 + 0.18 * h;
      return;
    }
    const d = r / R0;
    const z = -Math.log(Math.max(0.03, d));
    const phi = 3 * th + 5.8 * z - TAU * 2 * ph;
    const arm1 = Math.pow(0.5 + 0.5 * Math.cos(phi), 12);
    const arm2 = Math.pow(0.5 + 0.5 * Math.cos(phi + Math.PI + 0.5 * z), 14);
    const ring = Math.pow(0.5 + 0.5 * Math.cos(TAU * (z * 1.4 - ph * 2)), 16);
    const edge = smooth(0.76, 1.0, d);
    const depth = smooth(0.18, 0.95, d);
    const st = depth * 0.42 + arm1 * 0.55 * depth + arm2 * 0.28 * depth + ring * 0.2 * depth + edge * 0.36;
    out.c = tone(C, Math.min(1, st), x, y, 0.0, 0.72);
    if (arm1 > 0.72 && d > 0.35) out.k = 0.12;
  });

  // Specks drawn inward seamlessly inside the well
  cycle(t, D, 14, S * 5 + 3, (g) => g.range(0.9, 1.4), (age, life, r) => {
    const q = age / life;
    const th = r.range(0, TAU) + q * 2.4;
    const rho = 0.88 * (1 - ease.inQuad(q) * 0.85);
    const R0 = rim(th);
    const x = Math.cos(th) * rho * R0 * rx;
    const y = CY + Math.sin(th) * rho * R0 * ry;
    const a = Math.min(1, q * 5) * (rho > 0.24 ? 1 : rho / 0.24);
    p.dot(x, y, rho > 0.62 ? WHITE : C[5], a * 0.9);
  });

  // Orbiting jade & warm lantern motes framing the gate
  for (let i = 0; i < 6; i++) {
    const k = (ph + i / 6) % 1;
    const th = i * (TAU / 6) + ph * TAU;
    const wob = 1.18 + 0.12 * Math.sin(ph * TAU * 2 + i);
    const x = Math.cos(th) * (rx + 4) * wob;
    const y = CY + Math.sin(th) * (ry + 2) * wob;
    const col = i % 3 === 0 ? LANTERN_GOLD : C[6];
    const a = 0.55 + 0.45 * Math.sin(k * TAU);
    mote(p, x, y, -Math.sin(th) * rx * 4, Math.cos(th) * ry * 3, col, 0.65, a, 0.2);
  }
}

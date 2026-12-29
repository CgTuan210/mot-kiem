// Custom Mot Kiem V5 recipe built on pixelfx core (MIT License).
import { Particles, P, Rng, fit, clamp, smooth, ease, sparkle, WHITE } from "../../core/index.js";

const D = 0.50;
const V5_STEEL = ["#262326", "#444047", "#68636a", "#89838a", "#b0aba8", "#cfcbc5", "#e5dfd5"];

export const meta = {
  name: "Execute burst",
  desc: "V5 execution / parry-riposte signature: two-frame crossed X slash with white flash, sharp 4-point star, flying sparks, crisp dotted fade.",
  tags: ["execute", "parry", "crit", "motkiem", "v5", "one-shot"],
  size: [192, 128],
  origin: [96, 92],
  duration: D,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: V5_STEEL, seed: 31 },
};

function cutStroke(p, cx, cy, ang, halfLen, halfW, C, age, a) {
  const co = Math.cos(ang);
  const si = Math.sin(ang);
  const step = 0.75;
  for (let u = -halfLen; u <= halfLen; u += step) {
    const au = Math.abs(u);
    const w = halfW * Math.pow(Math.max(0, 1 - au / halfLen), 0.72);
    const maxV = Math.ceil(w + 1.2);
    for (let v = -maxV; v <= maxV; v += step) {
      const av = Math.abs(v);
      if (av > w + 1.2) continue;
      const x = cx + u * co - v * si;
      const y = cy + u * si + v * co;
      if (av > w) {
        p.dot(x, y, C[0], a * 0.9);
        continue;
      }
      const q = av / Math.max(0.4, w);
      const col = age < 0.22 && q < 0.55 ? WHITE : q < 0.35 ? C[6] : q < 0.7 ? C[4] : C[2];
      p.dot(x, y, col, a);
      if (age < 0.26 && q < 0.4 && Math.abs(u) % 12 < 1) p.glow(x, y, 7, C[5], 0.14 * a);
    }
  }
}

export function create(o) {
  const C = fit(o.palette, 7);
  const R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], C[3]] });
  const CY = -30;
  let t = 0;
  let hit = false;

  return {
    update(dt) {
      t += dt;
      if (!hit && t >= 0.05) {
        hit = true;
        for (let i = 0; i < 20; i++) {
          const a = (i % 2 === 0 ? -0.45 : 0.45) + R.range(-0.35, 0.35) + (i < 10 ? 0 : Math.PI);
          const sp = R.range(120, 290);
          ps.spawn(P.SPARK, 0, CY, Math.cos(a) * sp, Math.sin(a) * sp - 28, R.range(0.14, 0.32));
        }
        for (let i = 0; i < 10; i++) {
          const a = R.range(0, Math.PI * 2);
          const sp = R.range(45, 115);
          ps.spawn(P.MOTE, 0, CY, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.16, 0.32), C[5], 0.9);
        }
      }
      ps.update(dt);
    },
    draw(p) {
      if (t >= D) return;
      const u = clamp(t / D);

      // Stroke 1 then crossing stroke 2 for a punchy X signature
      if (t < 0.38) {
        const s1 = clamp(t / 0.08);
        const a1 = 1 - smooth(0.32, 1.0, t / 0.38);
        const len1 = 18 + 62 * ease.outExpo(s1);
        cutStroke(p, 0, CY, -0.52, len1, 6.0 * (1 - 0.55 * (t / 0.38)), C, t / 0.38, a1);
      }
      if (t >= 0.03 && t < 0.42) {
        const lt = t - 0.03;
        const s2 = clamp(lt / 0.08);
        const a2 = 1 - smooth(0.32, 1.0, lt / 0.39);
        const len2 = 16 + 58 * ease.outExpo(s2);
        cutStroke(p, 0, CY, 0.56, len2, 5.4 * (1 - 0.55 * (lt / 0.39)), C, lt / 0.39, a2);
      }

      // Expanding crisp impact ring at center
      if (t >= 0.04 && t < 0.34) {
        const q = (t - 0.04) / 0.30;
        const rad = 8 + 38 * ease.outQuart(q);
        const steps = Math.max(24, Math.round(rad * 6));
        for (let i = 0; i < steps; i++) {
          const ang = (i / steps) * Math.PI * 2;
          p.dot(Math.cos(ang) * rad, CY + Math.sin(ang) * rad, q < 0.25 ? WHITE : C[5], 1 - q);
        }
      }

      // Sharp 4-point hero starburst
      if (t >= 0.04 && t < 0.22) {
        const k = 1 - (t - 0.04) / 0.18;
        sparkle(p, 0, CY, 18 * k, WHITE, C[5]);
        p.glow(0, CY, 22 * k, C[5], 0.22 * k);
      }

      if (u < 0.96) ps.draw(p);
    },
  };
}

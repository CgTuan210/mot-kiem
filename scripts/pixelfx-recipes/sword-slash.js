// Custom Mot Kiem V5 recipe built on pixelfx core (MIT License).
import { Particles, P, Rng, fit, clamp, smooth, ease, sparkle, WHITE } from "../../core/index.js";

const D = 0.28;
const V5_STEEL = ["#161923", "#2b3242", "#4e5b73", "#8393a8", "#b9c7d6", "#e4edf5", "#f6f9fc"];

export const meta = {
  name: "Sword slash V5",
  desc: "Fast stepped horizontal-diagonal V5 sword arc with dark ink trailing rim, bright steel edge, and white hero flash.",
  tags: ["sword", "slash", "melee", "motkiem", "v5", "directional", "one-shot"],
  size: [148, 96],
  origin: [40, 74],
  duration: D,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: V5_STEEL, seed: 17, radius: 42 },
};

export function create(o) {
  const C = fit(o.palette, 7);
  const R = new Rng(o.seed);
  const rad = o.radius ?? 42;
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], C[3]] });
  let t = 0;
  let emitted = false;

  return {
    update(dt) {
      t += dt;
      if (!emitted && t >= 0.04) {
        emitted = true;
        for (let i = 0; i < 6; i++) {
          const a = -0.9 + i * 0.3;
          const sx = Math.cos(a) * rad * 0.85;
          const sy = -28 + Math.sin(a) * rad * 0.55;
          ps.spawn(P.SPARK, sx, sy, R.range(50, 145), R.range(-45, 35), R.range(0.10, 0.19));
        }
      }
      ps.update(dt);
    },
    draw(p) {
      if (t >= D) return;
      const u = clamp(t / D);
      const fade = 1 - smooth(0.45, 1.0, u);
      const head = ease.outQuart(clamp(t / 0.14));
      const tail = ease.inCubic(clamp((t - 0.04) / 0.22));
      const a0 = -2.05 + tail * 2.55;
      const a1 = -1.65 + head * 2.45;
      const cy = -28;
      const thick = (11 + 6 * (1 - u)) * (1 - smooth(0.65, 1.0, u));

      p.shade(-rad - 12, cy - rad - 10, rad + 26, cy + rad + 10, (x, y, out) => {
        const dx = x - 8;
        const dy = (y - cy) * 1.18;
        const d = Math.hypot(dx, dy);
        if (d < rad - thick - 2 || d > rad + 2) return;
        const ang = Math.atan2(dy, dx);
        if (ang < a0 || ang > a1) return;
        const span = Math.max(0.08, a1 - a0);
        const s = (ang - a0) / span; // 0 tail -> 1 head
        const q = (rad - d) / Math.max(1, thick); // 0 outer -> 1 inner
        if (q > 0.92 || s < 0.08) {
          out.c = C[0];
          out.a = fade * 0.9;
          return;
        }
        if (q < 0.22 && s > 0.45) {
          out.c = u < 0.30 ? WHITE : C[6];
          out.k = 0.26 * fade;
        } else if (q < 0.50 && s > 0.25) {
          out.c = C[5];
        } else if (q < 0.78) {
          out.c = C[3];
        } else {
          out.c = C[1];
        }
        out.a = fade * Math.min(1, s * 2.4);
      });

      if (t < 0.09) {
        const k = 1 - t / 0.09;
        sparkle(p, 8 + rad * 0.85, cy - 6, 12 * k, WHITE, C[6]);
      }

      ps.draw(p);
    },
  };
}

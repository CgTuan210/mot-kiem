// Custom Mot Kiem V5 recipe built on pixelfx core (MIT License).
import { Particles, P, Rng, fit, clamp, smooth, ease, sparkle, WHITE } from "../../core/index.js";

const D = 0.26;
const V5_STEEL = ["#161923", "#2b3242", "#4e5b73", "#8393a8", "#b9c7d6", "#e4edf5", "#f6f9fc"];

export const meta = {
  name: "Double slash X-smear",
  desc: "Snappy twin opposing X-shaped crescent smear arcs for dualblades Active frame, white-hot crossing core, dark ink trailing rim.",
  tags: ["dualblades", "slash", "cross", "melee", "motkiem", "v5", "directional", "one-shot"],
  size: [152, 108],
  origin: [44, 82],
  duration: D,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: V5_STEEL, seed: 29, radius: 40 },
};

function drawArc(p, C, cx, cy, rad, a0, a1, thick, flipY, u, fade) {
  p.shade(cx - rad - 10, cy - rad - 10, cx + rad + 10, cy + rad + 10, (x, y, out) => {
    const dx = x - cx;
    const dy = (y - cy) * (flipY ? -1.16 : 1.16);
    const d = Math.hypot(dx, dy);
    if (d < rad - thick - 2 || d > rad + 2) return;
    const ang = Math.atan2(dy, dx);
    if (ang < a0 || ang > a1) return;
    const span = Math.max(0.08, a1 - a0);
    const s = (ang - a0) / span;
    const q = (rad - d) / Math.max(1, thick);
    if (q > 0.90 || s < 0.08) {
      out.c = C[0];
      out.a = Math.max(out.a, fade * 0.9);
      return;
    }
    if (q < 0.25 && s > 0.42) {
      out.c = u < 0.28 ? WHITE : C[6];
      out.k = Math.max(out.k, 0.28 * fade);
    } else if (q < 0.52 && s > 0.22) {
      out.c = C[5];
    } else if (q < 0.80) {
      out.c = C[3];
    } else {
      out.c = C[1];
    }
    out.a = Math.max(out.a, fade * Math.min(1, s * 2.6));
  });
}

export function create(o) {
  const C = fit(o.palette, 7);
  const R = new Rng(o.seed);
  const rad = o.radius ?? 40;
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], C[3]] });
  let t = 0;
  let emitted = false;

  return {
    update(dt) {
      t += dt;
      if (!emitted && t >= 0.02) {
        emitted = true;
        for (let i = 0; i < 8; i++) {
          const sx = 24 + R.range(-8, 22);
          const sy = -30 + R.range(-16, 16);
          ps.spawn(P.SPARK, sx, sy, R.range(45, 160), R.range(-65, 65), R.range(0.09, 0.17));
        }
      }
      ps.update(dt);
    },
    draw(p) {
      if (t >= D) return;
      const u = clamp(t / D);
      const fade = 1 - smooth(0.45, 1.0, u);
      const head = ease.outQuart(clamp(t / 0.12));
      const tail = ease.inCubic(clamp((t - 0.03) / 0.21));
      const a0 = -1.95 + tail * 2.55;
      const a1 = -1.55 + head * 2.50;
      const thick = (10 + 5 * (1 - u)) * (1 - smooth(0.65, 1.0, u));

      drawArc(p, C, 8, -28, rad, a0, a1, thick, false, u, fade);
      drawArc(p, C, 12, -32, rad - 2, a0 - 0.1, a1 - 0.05, thick, true, u, fade);

      if (t < 0.08) {
        const k = 1 - t / 0.08;
        sparkle(p, 8 + rad * 0.78, -30, 14 * k, WHITE, C[6]);
      }

      ps.draw(p);
    },
  };
}

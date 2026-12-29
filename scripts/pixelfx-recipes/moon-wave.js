// Custom Mot Kiem V5 recipe built on pixelfx core (MIT License).
import { Particles, P, Rng, fit, clamp, smooth, ease, sparkle, WHITE } from "../../core/index.js";

const D = 0.48;
const V5_JADE = ["#14232c", "#213f4b", "#336675", "#4c919e", "#76bcc2", "#aedcd8", "#e0f5ef"];

export const meta = {
  name: "Moon wave",
  desc: "V5 vertical crescent sword-wave sweeping right: dark-ink trailing edge, stepped jade body, bright leading rim and shed motes.",
  tags: ["sword", "wave", "slash", "motkiem", "v5", "directional", "one-shot"],
  size: [176, 112],
  origin: [44, 92],
  duration: D,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: V5_JADE, seed: 41 },
};

export function create(o) {
  const C = fit(o.palette, 7);
  const R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], C[3]] });
  let t = 0;
  let lastEmit = 0;

  return {
    update(dt) {
      t += dt;
      if (t < 0.24 && t - lastEmit >= 0.03) {
        lastEmit = t;
        const u = clamp(t / D);
        const wx = 18 + 94 * ease.outCubic(clamp(t / 0.38));
        for (let i = 0; i < 3; i++) {
          const y = -34 + R.range(-26, 26);
          ps.spawn(P.MOTE, wx - R.range(4, 14), y, R.range(-55, -18), R.range(-14, 14), R.range(0.1, 0.18), i === 0 ? C[6] : C[4], R.range(0.6, 1.0));
        }
        if (u < 0.2) {
          ps.spawn(P.SPARK, wx + 6, -34 + R.range(-16, 16), R.range(40, 120), R.range(-30, 30), 0.14);
        }
      }
      ps.update(dt);
    },
    draw(p) {
      if (t >= D) return;
      const u = clamp(t / D);
      const prog = ease.outCubic(clamp(t / 0.38));
      const fade = 1 - smooth(0.55, 1.0, u);
      const cx = 18 + 94 * prog;
      const cy = -34;
      const halfH = 34 * (0.72 + 0.34 * ease.outBack(clamp(t / 0.14)));
      const thick = 18 * (1 - smooth(0.45, 1.0, u) * 0.65);

      p.shade(cx - thick - 16, cy - halfH - 4, cx + 22, cy + halfH + 4, (x, y, out) => {
        const ny = (y - cy) / Math.max(4, halfH);
        if (Math.abs(ny) > 1.0) return;
        const arch = 1 - ny * ny;
        const frontX = cx + 19 * arch - 6;
        const backX = frontX - Math.max(2, thick * Math.pow(arch, 0.62)) + 6 * (1 - arch);
        if (x > frontX + 1.4 || x < backX - 1.4) return;
        if (x > frontX + 0.2 || x < backX - 0.3) {
          out.c = C[0];
          out.a = fade * 0.92;
          return;
        }
        const q = (frontX - x) / Math.max(1, frontX - backX);
        if (q < 0.16) {
          out.c = u < 0.38 ? WHITE : C[6];
          out.k = 0.24 * fade;
        } else if (q < 0.42) {
          out.c = C[5];
        } else if (q < 0.7) {
          out.c = C[3];
        } else {
          out.c = C[1];
        }
        out.a = fade * Math.min(1, arch * 2.2);
      });

      // Trailing wind streaks along the floor edge
      if (t < 0.38) {
        const a = (1 - t / 0.38) * 0.85;
        p.line(Math.max(0, cx - 34), -1, cx - 4, -1, C[5], a);
        p.line(Math.max(0, cx - 22), -5, cx - 2, -5, C[3], a * 0.7);
      }

      if (t < 0.14) {
        const k = 1 - t / 0.14;
        sparkle(p, 24, cy, 13 * k, WHITE, C[6]);
      }

      ps.draw(p);
    },
  };
}

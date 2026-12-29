// Custom Mot Kiem V5 recipe built on pixelfx core (MIT License).
import { Particles, P, Rng, fit, clamp, ease, sparkle, TAU, WHITE } from "../../core/index.js";
import { floorRing, streak } from "../arcane/_lib.js";

const D = 0.40;
const V5_JADE = ["#14232c", "#213f4b", "#336675", "#4c919e", "#76bcc2", "#aedcd8", "#e0f5ef"];

export const meta = {
  name: "Portal enter",
  desc: "Short V5 warp suction flash: inward streaks pull into the gate core, two-frame white-jade pinch flash, crisp thin ring pop, clears cleanly.",
  tags: ["portal", "teleport", "enter", "motkiem", "v5", "one-shot"],
  size: [128, 128],
  origin: [64, 114],
  duration: D,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: V5_JADE, seed: 19 },
};

export function create(o) {
  const C = fit(o.palette, 7);
  const R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], C[3]] });
  const CY = -48;
  const rays = Array.from({ length: 14 }, () => ({
    a: R.range(0, TAU),
    r0: R.range(36, 54),
    spin: R.range(-0.9, 0.9),
  }));
  let t = 0;
  let burst = false;

  return {
    update(dt) {
      t += dt;
      if (!burst && t >= 0.16) {
        burst = true;
        for (let i = 0; i < 16; i++) {
          const a = R.range(0, TAU);
          const sp = R.range(90, 210);
          ps.spawn(P.SPARK, 0, CY, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.1, 0.22));
        }
      }
      ps.update(dt);
    },
    draw(p) {
      if (t >= D) return;
      const u = clamp(t / D);

      // Phase 1: fast inward suction into the center
      if (t < 0.2) {
        const q = clamp(t / 0.19);
        const pull = 1 - ease.inQuad(q);
        for (const ray of rays) {
          const ang = ray.a + ray.spin * q;
          const r = 4 + ray.r0 * pull;
          const x = Math.cos(ang) * r;
          const y = CY + Math.sin(ang) * r;
          streak(p, x, y, -Math.cos(ang) * 180, -Math.sin(ang) * 180, q > 0.6 ? WHITE : C[6], Math.sin(q * Math.PI), 9, 0.22);
        }
        floorRing(p, 0, -2, 8 + 28 * pull, 0.26, C[5], 0.85 * pull + 0.15);
      }

      // Phase 2: crisp 2-frame hero pinch flash
      if (t >= 0.13 && t < 0.23) {
        const flashR = t < 0.19 ? 16 : 9;
        p.shade(-flashR - 2, CY - flashR - 2, flashR + 2, CY + flashR + 2, (x, y, out) => {
          const d = Math.hypot(x, y - CY) / flashR;
          if (d > 1.05) return;
          if (d > 0.82) out.c = C[0];
          else if (d > 0.56) out.c = C[5];
          else out.c = WHITE;
        });
        sparkle(p, 0, CY, 19, WHITE, C[6]);
        p.glow(0, CY, 24, C[5], 0.24);
      }

      // Phase 3: crisp expanding shock ring that thins out cleanly
      if (t >= 0.16 && t < D) {
        const q = clamp((t - 0.16) / (D - 0.16));
        const rad = 8 + 38 * ease.outQuart(q);
        const a = 1 - q;
        p.shade(-rad - 2, CY - rad - 2, rad + 2, CY + rad + 2, (x, y, out) => {
          const d = Math.hypot(x, y - CY);
          if (Math.abs(d - rad) <= 1.1) {
            out.c = q < 0.3 ? C[6] : C[4];
            out.a = a;
          }
        });
      }

      if (u < 0.96) ps.draw(p);
    },
  };
}

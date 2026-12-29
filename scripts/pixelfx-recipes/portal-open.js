// Custom Mot Kiem V5 recipe built on pixelfx core (MIT License).
import { Particles, P, Rng, fit, clamp, smooth, ease, sparkle, TAU, WHITE } from "../../core/index.js";
import { floorRing, glyph } from "../arcane/_lib.js";

const D = 0.65;
const V5_JADE = ["#14232c", "#213f4b", "#336675", "#4c919e", "#76bcc2", "#aedcd8", "#e0f5ef"];

export const meta = {
  name: "Portal open",
  desc: "V5 eastern gate ignition: ground rune ring lights up, a vertical sword-rift tears open with dark ink rim and jade-white core, sparks rise, then yields to portal-loop.",
  tags: ["portal", "open", "motkiem", "v5", "one-shot"],
  size: [128, 128],
  origin: [64, 114],
  duration: D,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: V5_JADE, seed: 7 },
};

export function create(o) {
  const C = fit(o.palette, 7);
  const R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], C[3]] });
  const CY = -48;
  let t = 0;
  let popped = false;

  return {
    update(dt) {
      t += dt;
      if (!popped && t >= 0.14) {
        popped = true;
        for (let i = 0; i < 18; i++) {
          const a = R.range(-Math.PI, 0);
          const sp = R.range(45, 130);
          ps.spawn(P.MOTE, R.range(-10, 10), CY + R.range(-24, 24), Math.cos(a) * sp * 0.55, Math.sin(a) * sp - 24, R.range(0.18, 0.36), i % 3 === 0 ? C[6] : C[5], R.range(0.6, 1.1));
        }
        for (let i = 0; i < 10; i++) {
          const sx = R.range(-22, 22);
          ps.spawn(P.SPARK, sx, -1, sx * 1.4, R.range(-95, -40), R.range(0.16, 0.3));
        }
      }
      ps.update(dt);
    },
    draw(p) {
      if (t >= D) return;
      const u = clamp(t / D);
      const fade = 1 - smooth(0.68, 1.0, u);
      const tear = ease.outQuart(clamp((t - 0.04) / 0.18));
      const wide = ease.outExpo(clamp((t - 0.14) / 0.22));
      const shrink = smooth(0.55, 1.0, u);

      // Ground rune circle expanding under the gate threshold
      const gr = 12 + 24 * ease.outCubic(clamp(t / 0.28));
      floorRing(p, 0, -2, gr, 0.28, C[5], fade * 0.9);
      floorRing(p, 0, -2, gr * 0.72, 0.28, C[6], fade * 0.65);

      // Vertical sword-rift tearing open upward into the archway
      const ry = (34 * tear) * (1 - shrink * 0.25);
      const rx = (2 + 18 * wide) * (1 - shrink * 0.45);
      if (ry > 1 && rx > 0.6) {
        const halfH = Math.ceil(ry) + 3;
        const halfW = Math.ceil(rx) + 3;
        p.shade(-halfW, CY - halfH, halfW, CY + halfH, (x, y, out) => {
          const nx = x / Math.max(0.8, rx);
          const ny = (y - CY) / Math.max(0.8, ry);
          const d = Math.hypot(nx, ny);
          if (d > 1.24) return;
          if (d > 1.06) {
            out.c = C[0];
            out.a = fade * 0.92;
            return;
          }
          if (d > 0.92) {
            out.c = C[5];
            out.a = fade;
            out.k = 0.22 * fade;
            return;
          }
          if (d > 0.72) {
            out.c = C[3];
            out.a = fade;
            return;
          }
          if (d > 0.46) {
            out.c = C[1];
            out.a = fade;
            return;
          }
          out.c = u < 0.34 ? WHITE : u < 0.55 ? C[6] : C[0];
          out.a = fade;
          if (u < 0.42) out.k = 0.28 * fade;
        });
      }

      // Flash slit at ignition
      if (t >= 0.08 && t < 0.3) {
        const k = 1 - Math.abs((t - 0.17) / 0.13);
        if (k > 0) {
          sparkle(p, 0, CY, 14 * k, WHITE, C[5]);
          p.glow(0, CY, 26 * k, C[5], 0.26 * k);
        }
      }

      // Brief flanking rune ticks that ignite and dissolve
      if (t >= 0.12 && t < 0.55) {
        const ga = Math.sin(clamp((t - 0.12) / 0.43) * Math.PI);
        glyph(p, 2, -26, -24, C[6], ga * 0.85, C[0]);
        glyph(p, 5, 26, -24, C[6], ga * 0.85, C[0]);
      }

      ps.draw(p);
    },
  };
}

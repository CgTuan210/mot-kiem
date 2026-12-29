// Custom Mot Kiem V5 recipe built on pixelfx core (MIT License).
import { Particles, P, Rng, fit, clamp, smooth, ease, WHITE } from "../../core/index.js";

const D = 0.36;
const V5_STEEL = ["#262326", "#444047", "#68636a", "#89838a", "#b0aba8", "#cfcbc5", "#e5dfd5"];

export const meta = {
  name: "Hero dash",
  desc: "Crisp V5 dash burst behind the character: stepped horizontal speed ribbons, a tight leading wind arc, dust kicked off the heel, tintable per hero.",
  tags: ["dash", "mobility", "wind", "motkiem", "v5", "directional", "one-shot"],
  size: [128, 72],
  origin: [84, 62],
  duration: D,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: V5_STEEL, seed: 23 },
};

export function create(o) {
  const C = fit(o.palette, 7);
  const R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], C[3]] });
  const lines = [
    { y: -42, len: 52, delay: 0.0, col: 6, w: 1.4 },
    { y: -32, len: 68, delay: 0.02, col: 5, w: 1.8 },
    { y: -23, len: 58, delay: 0.01, col: 6, w: 1.2 },
    { y: -14, len: 46, delay: 0.03, col: 4, w: 1.2 },
    { y: -6, len: 38, delay: 0.0, col: 3, w: 1.0 },
  ];
  for (let i = 0; i < 8; i++) {
    ps.spawn(P.DUST, R.range(-48, -6), R.range(-6, -1), R.range(-90, -25), R.range(-38, -8), R.range(0.16, 0.3), C[3], R.range(2.2, 4.0));
  }
  for (let i = 0; i < 9; i++) {
    ps.spawn(P.MOTE, R.range(-18, 4), R.range(-44, -8), R.range(-160, -70), R.range(-14, 14), R.range(0.14, 0.28), i % 2 ? C[6] : C[5], 0.85);
  }
  let t = 0;

  return {
    update(dt) {
      t += dt;
      ps.update(dt);
    },
    draw(p) {
      if (t >= D) return;
      const u = clamp(t / D);

      // Horizontal wind ribbons that extend fast and detach backward
      for (const ln of lines) {
        const lt = t - ln.delay;
        if (lt < 0 || lt > 0.28) continue;
        const q = lt / 0.28;
        const headX = 6 - q * 18;
        const tailX = headX - ln.len * ease.outExpo(clamp(lt / 0.08)) * (1 - smooth(0.28, 1, q));
        const a = 1 - smooth(0.45, 1, q);
        p.line(tailX, ln.y + 1, headX, ln.y + 1, C[0], a * 0.85);
        p.line(tailX, ln.y, headX, ln.y, q < 0.2 ? WHITE : C[ln.col], a);
      }

      // Leading curved air-cone crescent framing the dash silhouette
      if (t < 0.24) {
        const q = t / 0.24;
        const a = 1 - smooth(0.35, 1, q);
        const rx = 14 + q * 8;
        p.shade(-12, -52, 24, -4, (x, y, out) => {
          const dy = (y + 26) / 22;
          if (Math.abs(dy) > 1) return;
          const curveX = rx * (1 - dy * dy) - q * 8;
          const dx = x - curveX;
          if (dx >= -2.4 && dx <= 1.2) {
            out.c = dx > 0.2 ? C[0] : q < 0.28 ? WHITE : C[6];
            out.a = a * (1 - dy * dy * 0.4);
            if (q < 0.3) out.k = 0.22 * a;
          }
        });
      }

      ps.draw(p);
    },
  };
}

// Mot Kiem heel plant, rendered with the PixelFX painter.
import { Rng, fit, ease, smooth } from "../../core/index.js";

export const meta = {
  name: "Heel scuff",
  desc: "A grounded streak and a small fan of warm grit as the heel catches the ground.",
  tags: ["ground", "step", "recoil", "motkiem"],
  size: [76, 38],
  origin: [27, 30],
  duration: .38,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { seed: 71, palette: ["#302722", "#503f33", "#785c43", "#a98862", "#d8b98e"] },
};

export function create(o) {
  const rng = new Rng(o.seed);
  const palette = fit(o.palette, 5);
  const grit = Array.from({ length: 11 }, (_, i) => ({
    delay: rng.range(0, .047),
    x: rng.range(-6, 4), v: rng.range(27, 93), lift: rng.range(22, 76),
    life: rng.range(.13, .31), radius: i < 4 ? 2 : 1,
  }));
  let elapsed = 0;
  return {
    update(dt) { elapsed += dt; },
    draw(p) {
      if (elapsed >= meta.duration) return;
      if (elapsed < .12) {
        const sweep = ease.outCubic(elapsed / .12);
        p.line(-8, -1, 3 + sweep * 18, -1, palette[3], .8 * (1 - sweep));
      }
      for (const chip of grit) {
        const t = elapsed - chip.delay;
        if (t < 0 || t >= chip.life) continue;
        const x = chip.x + chip.v * t;
        const y = Math.min(-1, -2 - chip.lift * t + 182 * t * t);
        const alpha = 1 - smooth(.20, 1, t / chip.life);
        p.disc(x, y, chip.radius, palette[2], alpha);
        if (chip.radius > 1) p.px(x, y - 1, palette[4], alpha * .65);
      }
    },
  };
}

// Mot Kiem three-beat impact, drawn with the PixelFX painter.
import { Rng, fit, ease, smooth, WHITE } from "../../core/index.js";

export const meta = {
  name: "Strike contact",
  desc: "A hard contact frame, split steel sparks and falling chips. The heavy take has a wide broken ring.",
  tags: ["impact","melee","directional","motkiem"],
  size: [142,100],
  origin: [56,48],
  duration: .44,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { seed: 51, heavy: false, palette: ["#211a24", "#48343c", "#694b4a", "#8d6856", "#bd8a66", "#e2be88", "#f9e6b6"] },
};

export function create(o) {
  const rng = new Rng(o.seed);
  const palette = fit(o.palette, 7);
  const weight = o.heavy ? 1.36 : 1;
  const chips = Array.from({ length: o.heavy ? 17 : 11 }, (_, i) => ({
    vx: rng.range(-72, 196), vy: rng.range(-142, 24), life: rng.range(.15,.40), size: i%4 ? 1 : 2,
  }));
  let t=0;
  return {
    update(dt) { t+=dt; },
    draw(p) {
      if (t >= meta.duration) return;
      const core = 1 - smooth(.021,.117,t);
      if (core > 0) {
        const q = weight * (1 + ease.outCubic(Math.min(1,t/.065)) * .21);
        const outline = [[-25,7],[-8,-3],[-17,-15],[-2,-7],[7,-23],[8,-6],[31,-9],[14,1],[20,11],[5,6],[-2,21],[-5,5]];
        p.poly(outline.map(([x,y])=>[x*q,y*q]),palette[0],core);
        p.poly(outline.map(([x,y])=>[x*q*.84,y*q*.82]),palette[5],core);
        p.poly([[-21,5],[-4,-2],[-1,-10],[4,-3],[21,-5],[8,1],[11,6],[-1,5]],WHITE,core);
      }
      for (const c of chips) {
        if (t >= c.life) continue;
        const life = t/c.life;
        const x = c.vx*t + Math.sign(c.vx)*4;
        const y = c.vy*t + 225*t*t;
        const a = 1-smooth(.22,1,life);
        p.line(x-c.vx*.043*(1-life), y-c.vy*.029*(1-life),x,y,palette[4],a*.88);
        p.disc(x,y,c.size,life < .3 ? WHITE : palette[5],a);
      }
      if (o.heavy && t < .25) {
        const q = t/.25;
        const r = 12+33*ease.outCubic(q);
        for (const [a,b] of [[-.70,-.17],[.23,.54],[2.74,3.12],[3.68,4.18]]) {
          for (let i=0;i<6;i++) {
            const u=a+(b-a)*i/6, v=a+(b-a)*(i+1)/6;
            p.line(Math.cos(u)*r,Math.sin(u)*r*.63,Math.cos(v)*r,Math.sin(v)*r*.63,palette[4],(1-q)*.8);
          }
        }
      }
    },
  };
}

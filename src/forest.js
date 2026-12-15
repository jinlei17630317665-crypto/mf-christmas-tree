/* The same seeded point set feeds the GPU and the Canvas fallback. */
'use strict';

window.Winter = (() => {
  const tau = Math.PI * 2;
  const clamp = x => Math.max(0, Math.min(1, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, x) => {
    const u = clamp((x - a) / (b - a));
    return u * u * (3 - 2 * u);
  };
  function random(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  // World units are tree heights. The camera looks toward the origin from +Z.
  const radius = y => .441 * Math.pow(Math.max(0, 1 - y), .88);
  function garland(y, shift = 0) {
    const a = (3.72 * y + .075 * Math.sin(7 * y)) * tau + shift + .35;
    const r = radius(y) * 1.044 + .013;
    return [Math.cos(a) * r, y + .013, Math.sin(a) * r];
  }
  const pans = [
    [.595, .092, [1, .68, .22]],
    [1.01, .137, [1, .29, .59]],
    [1.53, .151, [.18, .57, 1]]
  ];

  // Interleave the cloud so a slower device can draw a prefix without losing a layer.
  function cloud(capacity, seed, create) {
    const rng = random(seed);
    const array = new Float32Array(capacity * 8);
    const scatter = () => rng() + rng() + rng() - 1.5;
    let count = 0;
    function dot(x, y, z, size, r, g, b) {
      const i = count++ * 8;
      array[i] = x; array[i+1] = y; array[i+2] = z; array[i+3] = size;
      array[i+4] = r; array[i+5] = g; array[i+6] = b; array[i+7] = rng();
    }
    create(dot, rng, scatter);
    if (count > capacity) throw new RangeError('Point buffer capacity');
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      for (let k = 0; k < 8; k++) {
        const a = i * 8 + k, b = j * 8 + k, v = array[a];
        array[a] = array[b]; array[b] = v;
      }
    }
    return array.subarray(0, count * 8);
  }

  // A whorl of boughs has a drooping spine, an upturned tip and paired sprays.
  // Needles grow along the sprays. The gaps between adjacent whorls stay open.
  function pine(dot, rng, scatter) {
    const tiers = 15;
    for (let level = 0; level < tiers; level++) {
      const height = 1 - Math.pow(1 - level / tiers, 1.32);
      const width = radius(height);
      const n = Math.round(12 + 18 * Math.sqrt(1 - height));
      const offset = (level * .382 + .08 * rng()) * tau;
      for (let b = 0; b < n; b++) {
        const angle = offset + (b + rng() * .3) / n * tau;
        const cos = Math.cos(angle), sin = Math.sin(angle);
        const length = width * (.85 + rng() * .16);
        const curl = (.044 + rng() * .061) * length;
        const lean = scatter() * .095;
        const h = height + scatter() * .011 + .011;
        const lift = .035 + .26 * length;
        const light = .60 + rng() * .51;
        const twigs = Math.round(10 + 38 * length);
        for (let j = 0; j < twigs; j++) {
          const along = (j + rng()) / twigs;
          const s = .134 + .862 * Math.sqrt(along);
          const spread = (.018 + .144 * length) * (.26 + .74 * Math.sin(s * 3.1));
          const stem = lift * Math.pow(1 - s, 1.38);
          const bend = Math.pow(s, 8) * curl;
          const jitter = scatter() * .011;
          for (const side of [-1, 1]) {
            const span = spread * (.5 + .7 * rng());
            const tip = span * (.08 + .33 * rng());
            const needles = 4 + Math.round(12 * length);
            const frosted = rng() < .135;
            for (let i = 0; i < needles; i++) {
              const t = (i + rng()) / needles;
              const u = t * t;
              const r = s * length + span * (.46 * t + .18 * u) + scatter() * .006;
              const x = r * cos - (lean * r * s + span * t * side) * sin;
              const z = r * sin + (lean * r * s + span * t * side) * cos;
              const y = h + stem + bend + tip * u + jitter + scatter() * .012;
              const v = rng();
              const energy = light * (.2 + .8 * s) * (.34 + .66 * v);
              const k = energy * (frosted ? .82 : .64);
              if (rng() < .024) {
                dot(x, y, z, 1.7 + 2.2 * v, .92, .83, .59);
              } else if (frosted || t > .89 && v > .45) {
                dot(x, y, z, 1.03 + 1.3 * v, 1.28*k, .75*k, .94*k);
              } else {
                dot(x, y, z, 1.01 + 1.25 * v, 1.26*k, (.135+.16*s)*k, (.48+.23*s)*k);
              }
            }
          }
        }
      }
    }
  }

  // Fine strands along each outer bough. Their lifted tips give the edge a
  // stepped outline that stays visible when the camera comes close.
  function filaments(dot, rng, scatter) {
    const tiers = 12;
    for (let i=0; i<tiers; i++) {
      const y = 1 - Math.pow(1 - i/tiers,1.22);
      const width = radius(y);
      const arms = Math.round(10+25*width);
      for (let b=0; b<arms; b++) {
        const a = tau*((b+.28*rng())/arms + i*.385);
        const span = width*(.91+.145*rng());
        const offset = scatter()*.013;
        const sweep = (.09+rng()*.18)*span;
        const lift = (.085+.044*rng())*span;
        const value = .3+.7*rng();
        for (let j=0; j<7; j++) {
          const len = span*(1-.18*rng());
          const branchAngle = a + scatter() * .224;
          const stride = 31+Math.floor(len * 112);
          const ice = rng() < .15;
          const light = (.54+.46*rng())*value;
          const split = scatter()*.021;
          for (let s=0; s<stride; s++) {
            const u = .185 + .815*(s+rng())/stride;
            const angle = branchAngle + .25*u + .11*u*u;
            const r = len*u;
            const up = y + .035 + (.035 + sweep)*(1-u)**1.32 + lift*u**8;
            const height = up+offset+split*u+scatter()*.0017;
            const f = (.12+.88*u)*light * (.55+.45*rng());
            const size = .94+rng()*.68;
            dot(r*Math.cos(angle),height,r*Math.sin(angle),size,
              1.06*f, f*(ice ? .61 : .17), f*(ice ? .87 : .5));
          }
        }
      }
    }
  }

  function lights(dot, rng, scatter) {
    for (let i = 0; i < 18400; i++) {
      const y = 1 - Math.pow(rng(), .70);
      const t = i / 18400;
      const [x, h, z] = garland(y, t > .84 ? .114 : 0);
      const fuzz = (.37 + (1 - y) * .77) * (t < .24 ? .025 : t > .7 ? .002 : .008);
      const v = rng();
      const f = .21 + .58 * v;
      const pink = t > .84;
      dot(x + scatter()*fuzz, h + scatter()*fuzz, z + scatter()*fuzz, .84 + v*1.8,
        f, f * (pink ? .43 : .72 + v * .17), f * (pink ? .57 : .25 + v * .27));
    }
    for (let i = 0; i < 4000; i++) {
      const y = 1 - Math.pow(rng(), .58);
      const a = rng() * tau, r = radius(y) * (.59 + rng() * .51);
      const v = rng();
      const c = i%4 === 0 ? [1,.42,.68] : i%4 === 1 ? [1,.82,.94] : [1,.87,.56];
      dot(r * Math.cos(a), y, r * Math.sin(a), 1.5 + v*v * 3.4, ...c);
    }
  }

  function rings(dot, rng, scatter) {
    for (let band = 0; band < 3; band++) {
      const [base, spread, col] = pans[band];
      const count = 25800 + band * 9200;
      for (let i = 0; i < count; i++) {
        const a = tau * rng(), v = rng(), mode = i / count;
        const arm = Math.sin(a * 3 + 1.6 * band) * .024;
        const strand = .023 * Math.cos(a * 2 + band * .7);
        let offset = scatter() * spread;
        if (mode < .39) offset = offset * .19 + strand;
        else if (mode < .55) offset = offset * .12 - spread * .54 - strand;
        else if (mode > .94) offset *= 2.45;
        // Ease only the far outliers back into the outer band. This keeps
        // individual flecks above the caption as perspective steepens.
        const distance = base + offset + arm;
        const r = distance<1.59 ? distance : 1.59+.17*(1-Math.exp((1.59-distance)/.17));
        const l = (.15 + v*v * .52) * (.83 + .17 * Math.cos(4 * a - offset * 33));
        const size = .82 + 1.57 * rng() + (rng() < .018 ? 1.55 : 0);
        dot(r * Math.cos(a), -.028 + scatter() * .025, r * Math.sin(a), size,
          l * (col[0] + .24*v), l * (col[1] + .27*v), l * (col[2] + .18*v));
      }
    }
  }

  // The lower branches stay anchored. A layer of needles and ornaments
  // separates during the flash and returns on the following notes.
  const paths=new WeakMap();
  function flights(points) {
    if (paths.has(points)) return paths.get(points);
    const map=new Float32Array(points.length/2);
    const rng=random(27182);
    for(let j=0,k=0;j<points.length;j+=8,k+=4) {
      const h=points[j+1];
      if(h<.085 || rng()>.32+.35*h){
        map[k+3]=-1;
        continue;
      }
      // Directions on a sphere, with different launch speeds and a soft rim.
      const longitude=tau*rng(), z=rng()*2-1;
      const speed=.15+.85*Math.sqrt(rng()*(.55+.45*rng()));
      const radius=Math.sqrt(1-z*z)*speed;
      map[k]=radius*Math.cos(longitude);
      map[k+1]=radius*Math.sin(longitude);
      map[k+2]=z*speed;
      map[k+3]=rng();
    }
    paths.set(points,map);
    return map;
  }

  function createForest() {
    return [cloud(212000, 1225, (...args) => { pine(...args); filaments(...args); }), cloud(23000, 2501, lights), cloud(106000, 1215, rings)];
  }
  return { tau, clamp, mix, ease, random, radius, garland, pans, flights, createForest };
})();

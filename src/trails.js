'use strict';
(() => {
  const { clamp, mix, ease, tau, random, radius, colors } = Winter;

  // Each comet travels in screen space on approach. Beyond the convergence point
  // it follows a helix in world space, leaving the previous positions behind.
  function path(v, i, t) {
    const offset = tau * i / 3;
    const a = offset + (t - 2.25) * 3.38 + .62;
    if (t < 2.25) {
      const u = ease(.1, 2.25, t);
      const arc = Math.min(v.w * .402, v.h * .728) * (1 - ease(.21, 2.25, t));
      return [v.w * .5 + Math.cos(a) * arc + Math.sin(t*3.1) * arc * .18,
        mix(v.h*.29, v.landing, u) - (.55 * Math.sin(a) + .22 * Math.cos(a*1.8)) * Math.min(arc, v.h*.375),
        Math.sin(a)];
    }
    const y = ease(3.05, 9.05, t);
    const land = ease(2.25, 3.07, t);
    const angle = offset + (t - 2.25) * 6.25 - y * 1.87;
    const distance = radius(y) + .075 + Math.sin(y*9) * .013;
    const r = Math.min(distance, .438 * v.w/v.span) * land * (1 - ease(8.71, 9.61, t));
    return v.project(r*Math.cos(angle), 1.065*y + .021*land, r*Math.sin(angle),0);
  }

  function tail(ctx, brush, v, i) {
    const rng = random(331904 + i*111);
    const alpha = ease(0,.22,v.t) * (1 - ease(9.34,9.67,v.t));
    const unit = Math.min(v.h, v.w * 1.24) / 700;
    const [x,y,z] = path(v, i, v.t);
    const depth = clamp(.73 + z);
    const large = v.t < 2.34;
    const steps = 86;
    let last = [x, y, z];
    const period = mix(1.11, .81, ease(2.22, 3.1, v.t));
    const weight = Math.max(.78,unit);
    ctx.lineCap = 'round';
    ctx.strokeStyle = colors[i];
    ctx.fillStyle = colors[i];
    for (let j = 1; j < steps; j++) {
      const f = j / steps;
      const age = f * period;
      const pt = path(v, i, v.t - age);
      const fade = (1 - f) * alpha * (large ? .99 : .48 + .60*clamp(.63+pt[2]*1.8));
      if (fade < .002) break;
      ctx.beginPath();
      ctx.moveTo(last[0],last[1]);
      ctx.lineTo(pt[0],pt[1]);
      for (const [width, opacity] of [[15,.048],[7,.13],[2.3,.40]]) {
        ctx.globalAlpha = opacity * fade * (large ? .27 : .97);
        ctx.lineWidth = width * weight * (1 - f*.8);
        ctx.stroke();
      }
      const sigma = (large ? 26 : 15) * (f + .08) * weight;
      for (let k = 0; k < (large ? 24 : 15); k++) {
        const m = rng(), drift = (rng()-.5)*sigma;
        const px = mix(pt[0],last[0],m) + (rng()+rng()-1) * sigma;
        const py = mix(pt[1],last[1],m) + drift + (rng()-.5)*sigma;
        const r = (.56 + rng() * 1.64) * weight;
        ctx.globalAlpha = (.22 + rng() * .78) * fade;
        ctx.fillStyle = k%4 === 0 ? '#fffcf1' : colors[i];
        ctx.fillRect(px,py,r,r);
      }
      last = pt;
    }
    const d = (large ? 88 : 61) * weight * (.89 + depth*.19 + v.pulse*.22);
    brush(ctx,'fog',i,x,y,d*1.89,.47*alpha);
    brush(ctx,'dust',i,x,y,d*.92,alpha);
    brush(ctx,'star',i,x,y,d*1.28,alpha);
  }

  function trails(ctx, brush, v) {
    if (v.cover || v.reduced || v.t > 9.94) return;
    const t = v.t;
    if (t < 3.5) {
      const x = v.w/2, y = v.landing;
      const a = (1-ease(2.25,3.3,t)) * ease(.02,.46,t);
      const burst = ease(1.94,2.25,t) * (1-ease(2.32,3.19,t));
      const r = Math.min(v.w*.59,v.h*.56);
      brush(ctx,'fog',0,x,y,r*.64,.19*a + burst*.68);
      brush(ctx,'star',0,x,y,r*(.47 + burst*.74),a);
      brush(ctx,'star',3,x,y,r*1.4,a*.81,r*.062);
      brush(ctx,'fog',3,x,y,v.w*2.25,burst*.84,r*.52);
    }
    for (let i = 0; i < 3; i++) tail(ctx,brush,v,i);
  }

  function ground(ctx, brush, v) {
    if (!v.show) return;
    const amp = v.show * (1 - .52 * v.end);
    const spread = ease(2.12,3.02,v.clock);
    if (!spread) return;
    const energy = .68 + v.ringBloom * .8;
    for (let i = 2; i >= 0; i--) {
      const r = [ .604, 1.02, 1.47 ][i] * spread;
      const a = .32 + 2.15*i + v.motion * (.63 - i*.12);
      const count = 106;
      let last;
      ctx.strokeStyle = colors[i];
      for (let j=0; j<=count; j++) {
        const u = j/count, angle = a - u * tau;
        const k = r * (1+.05 * Math.sin(3*angle + v.motion*.18));
        const [x,y,z] = v.project(k * Math.cos(angle), -.026, k * Math.sin(angle),0,true);
        const span = v.textReach;
        const dim = 1 - v.reveal*.93*(1-ease(span,span+.22,Math.abs(x/v.w-.5)))*ease(v.textTop,v.textTop+.093,y/v.h);
        const amt = (1-u) * (.28+.72*ease(-r,r,z)) * amp * energy * dim * Winter.ringVisibility(v,x,z);
        if (j > 0 && amt > .012) {
          ctx.beginPath();
          ctx.moveTo(...last);
          ctx.lineTo(x,y);
          ctx.lineWidth = Math.max(.54,v.scale/438) * (1.12 - u*.7);
          ctx.globalAlpha = clamp(amt);
          ctx.stroke();
          brush(ctx,'fog',i,x,y,v.scale*.132,amt*.18,v.scale*.059);
        } else if (j === 0) {
          brush(ctx,'star',i,x,y,v.scale*.103,.9*amp);
        }
        last = [x,y];
      }
    }
    brush(ctx,'fog',0,v.x,v.y,v.scale*1.93,.074*amp,v.scale*.45);
    brush(ctx,'fog',2,v.x,v.y,v.scale*3.95,.063*amp,v.scale*.91);
  }
  Object.assign(Winter, { trails, ground });
})();

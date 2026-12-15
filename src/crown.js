'use strict';
(() => {
  const { clamp, ease, colors, tau, random, mix } = Winter;

  // P-01 R-002 R-002.S01
  // A sloping central stroke, high crossbar and a small rose heart under the F.
  // The two paths are the same mark at the summit and on the keepsake.
  const m = new Path2D('M-51 22 Q-44 22 -44 15 L-43 -16 Q-43 -21 -50 -21 L-50 -23 L-35 -23 L-20 11 L-5 -23 L9 -23 L9 -21 Q3 -21 3 -18 L4 17 Q4 22 10 22 L10 24 L-11 24 L-11 22 Q-3 22 -3 17 L-4 -16 L-21 24 L-23 24 L-40 -15 L-40 15 Q-40 22 -33 22 L-33 24 L-51 24 Z');
  const f = new Path2D('M12 -23 H48 L49 -11 L47 -11 Q45 -20 35 -20 H26 V-1 H32 Q39 -1 39 -8 L41 -8 L41 10 L39 10 Q39 2 32 2 L26 2 V17 Q26 22 34 22 L34 24 H12 V22 Q19 22 19 17 V-16 Q19 -21 12 -21 Z');
  const heart = new Path2D('M0 6 C-1 4 -9 -1 -6 -5 C-4 -8 0 -6 0 -3 C1 -7 5 -8 7 -5 C10 -1 2 5 0 6 Z');
  function monogram(ctx,x,y,unit,alpha = 1) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(unit,unit);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fff3ce';
    ctx.fill(m);
    ctx.fill(f);
    ctx.translate(45,18.5);
    ctx.scale(.75,.75);
    ctx.fillStyle = '#ffb4cb';
    ctx.fill(heart);
    ctx.restore();
  }

  function orbit(ctx, brush, x, y, width, id, opacity, time) {
    const a = (id ? .345 : -.35) + Math.sin(time*.84+id)*.086;
    const rx = width * (.915 - .09*id), ry = width * (.356+.026*id);
    const rng = random(5617+id);
    const angle = id === 0 ? -time*1.23 : time*1.44 + 2.04;
    const ca = Math.cos(a), sa = Math.sin(a);
    const pos = t => [x + Math.cos(t)*rx*ca - Math.sin(t)*ry*sa, y + Math.sin(t)*ry*ca + Math.cos(t)*rx*sa];
    const head = pos(angle);
    let p = head;
    ctx.strokeStyle = colors[id];
    for (let j = 1; j <= 92; j++) {
      const u = j / 92, t = angle + (id ? -1 : 1)*tau*u;
      const q = pos(t);
      const dist = Math.max(Math.abs((q[0]-x) / (.56*width)), Math.abs((q[1]-y) / (.27*width)));
      const fade = ease(.89, 1.26, dist) * opacity * (.99 - .60 * u);
      if (fade > .02) {
        ctx.beginPath();
        ctx.moveTo(p[0],p[1]);
        ctx.lineTo(q[0],q[1]);
        ctx.globalAlpha = fade;
        ctx.lineWidth = Math.max(.73, width*.025) * (1.13 - u*.48);
        ctx.stroke();
        brush(ctx,'dust',id,q[0],q[1],width*.199,fade*.36);
        brush(ctx,'dust',id,q[0]+(rng()-.5)*width*.1,q[1]+(rng()-.5)*width*.1,
          width*(.031+rng()*.063),fade*.83);
      }
      p = q;
    }
    brush(ctx,'star',id,head[0],head[1],width*.56,opacity);
  }

  function crown(ctx, brush, v) {
    if (!v.crown) return;
    const unit = Math.min(v.scale, v.h*.78, v.w*.94);
    const width = Math.max(32,unit*.154) * (1+.26*v.flare) * (1-.045*v.end);
    const x = v.x;
    const y = Math.max(width*.62+3, v.y - v.scale - .61*width);
    const opacity = v.crown;
    const draw = v.intro || v.cover ? 1 : ease(9.575,10.24,v.clock);
    const shine = v.flare * (1 - .91*draw);
    brush(ctx,'fog',0,x,y,width*4.33,(.14+.39*shine)*opacity);
    brush(ctx,'fog',1,x,y,width*2.47,.15*opacity);
    if (shine) {
      brush(ctx,'star',3,x,y,width*1.8,shine);
      brush(ctx,'star',0,x,y,width*5,shine*.72,width*.38);
      brush(ctx,'fog',0,x,y,width*2.37,shine*.66);
    }
    for (const id of [0,1]) orbit(ctx,brush,x,y,width,id,opacity,v.motion);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x-width*.6,y-width*.4,width*1.2*draw,width*.86);
    ctx.clip();
    monogram(ctx,x,y,width/101,opacity*draw);
    ctx.restore();
    const twinkle = .5 + .45*Math.cos(v.motion*2.84);
    brush(ctx,'star',0,x+width*.458,y-width*.211,width*.43,draw*opacity*twinkle);
    brush(ctx,'star',1,x-width*.409,y+width*.209,width*.39,draw*opacity*(1-twinkle));
    brush(ctx,'star',3,x,y+width*.59,width*.62,opacity*(.75 + .25*twinkle));
    brush(ctx,'dust',0,x,y+width*.64,width*.35,opacity);
  }
  Object.assign(Winter, { crown, monogram });
})();

'use strict';
(() => {
  const { random, clamp, tau } = Winter;
  const colors = ['#ffd17b', '#ff8fbf', '#77caff', '#f7f5ff', '#ff478f'];

  function gradient(ctx, r, stops) {
    const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    for (const [at, color] of stops) fade.addColorStop(at, color);
    ctx.fillStyle = fade;
    ctx.fillRect(-r, -r, 2*r, 2*r);
  }

  function sprite(color, kind) {
    const image = document.createElement('canvas');
    const s = kind === 'star' ? 256 : 96;
    image.width = image.height = s;
    const ctx = image.getContext('2d');
    ctx.translate(s/2, s/2);
    if (kind === 'fog') {
      gradient(ctx, s/2, [[0, color+'cc'], [.17, color+'89'], [.42, color+'44'],
        [.68, color+'13'], [1, color+'00']]);
    } else if (kind === 'dust') {
      gradient(ctx, s/2, [[0, '#fffdfc'], [.11, color+'fc'], [.26, color+'83'],
        [.54, color+'19'], [1, color+'00']]);
    } else if (kind === 'blur') {
      gradient(ctx, s/2, [[0, color+'eb'], [.27,color+'bc'], [.48,color+'aa'],
        [.72,color+'39'], [1,color+'00']]);
    } else {
      gradient(ctx, 124, [[0, '#fffefa'], [.045, '#fff6eafb'], [.094, color+'e5'],
        [.19, color+'51'], [.36, color+'17'], [.75, color+'0a'], [1, color+'00']]);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 8; i++) {
        const main = i%2 === 0;
        const r = main ? 128 : 78;
        const w = main ? 3.8 : 2;
        const ray = ctx.createLinearGradient(0,0,r,0);
        ray.addColorStop(0, '#ffffff');
        ray.addColorStop(.17, main ? '#fffffff9' : '#ffffffe1');
        ray.addColorStop(.43, color+(main ? 'ed' : 'b8'));
        ray.addColorStop(1, color+'00');
        ctx.fillStyle = ray;
        ctx.beginPath();
        ctx.moveTo(0, -w*1.9);
        ctx.quadraticCurveTo(r*.067, -w*.44, r, -.28);
        ctx.lineTo(r, .28);
        ctx.quadraticCurveTo(r*.067, w*.44, 0, w*1.9);
        ctx.fill();
        ctx.rotate(tau / 8);
      }
      gradient(ctx, 13, [[0, '#ffffff'], [.39, '#fffef7'], [1, color+'00']]);
    }
    return image;
  }

  function brushes() {
    // Sprites share a single texture so colour changes in a snow shower
    // do not require rebinding a different canvas for every flake.
    const pens = {};
    const atlas = document.createElement('canvas');
    atlas.width = colors.length * 264;
    atlas.height = 264 + 3 * 104;
    const sheet = atlas.getContext('2d');
    let y = 4;
    for (const kind of ['star','dust','fog','blur']) {
      const side = kind==='star' ? 256 : 96;
      pens[kind] = colors.map((c,i)=>{
        const x = i * (side+8) + 4;
        sheet.drawImage(sprite(c,kind),x,y);
        return [x,y,side];
      });
      y+=side+8;
    }
    return (ctx,kind,id,x,y,w,opacity=1,h=w)=>{
      if(opacity<=.007 || w<=.1) return;
      const pen=pens[kind][id];
      ctx.globalAlpha=clamp(opacity);
      ctx.drawImage(atlas,pen[0],pen[1],pen[2],pen[2],x-w/2,y-h/2,w,h);
    };
  }

  // Constellations and out-of-focus clusters are painted once per change of size.
  function backdrop(canvas, w, h, px, brush) {
    const ctx = canvas.getContext('2d', { alpha:false });
    canvas.width = Math.round(w * px);
    canvas.height = Math.round(h * px);
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    ctx.fillStyle = '#040510';
    ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation = 'lighter';
    const rng = random(50213), area = w * h;
    const scatter = () => rng()+rng()+rng()-1.5;
    for (let i = 0; i < 75; i++) {
      const x = rng(), y = .68 - x * .54 + scatter() * .5;
      const color = rng() < .77 ? 2 : rng() < .42 ? 0 : 1;
      const r = (.24 + rng() * .53) * Math.max(w,h);
      brush(ctx,'fog',color,x*w,y*h,r,.012+rng()*.026,r*.6);
    }
    for (let i = 0, n = Math.round(Math.max(780,area/420)); i < n; i++) {
      const x = rng(), y = i % 3 ? rng() : .68 - x*.54 + scatter()*.21;
      const a = rng(), r = .4 + a*a*1.09;
      const color = [3,2,3,3,1,0][i%6];
      ctx.globalAlpha = .09 + Math.pow(rng(),3)*.55;
      ctx.fillStyle = colors[color];
      ctx.beginPath();
      ctx.arc(x*w,y*h,.51*r,0,tau);
      ctx.fill();
      if (a > .9) brush(ctx,'dust',color,x*w,y*h,5+r*4,rng()*.39);
    }
    for (let i=0; i < Math.floor(16 + area / 11000); i++) {
      const r = 7 + Math.pow(rng(),3)*32;
      brush(ctx,'blur',i%4,w*rng(),h*rng(),r,.025 + rng()*.12);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  Object.assign(Winter, { colors, brushes, backdrop });
})();

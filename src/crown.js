'use strict';
(() => {
  const { clamp, ease, colors, tau, random, mix } = Winter;

  // P-01 R-002 R-002.S01
  // A sloping central stroke, high crossbar and a small rose heart under the F.
  // Draw the letters only at the summit, after the stardust returns.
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

  function orbit(ctx, brush, x, y, width, id, opacity, v, draw) {
    const time=v.motion-8.81;
    const spin=ease(8.49,9.38,v.clock);
    const tilt=(id ? .33 : -.48) + Math.sin(time*2.25+id)*.143;
    const a=mix(-.083,tilt,spin);
    const rx=width*(.951-.116*id);
    const ry=width*mix(.021,.237+.186*Math.sin(time*2.72+.41*id)**2,spin);
    const rng=random(5617+id);
    const angle=id===0 ? -time*3.27 : time*3.67+2.41;
    const ca = Math.cos(a), sa = Math.sin(a);
    const pos = t => [x + Math.cos(t)*rx*ca - Math.sin(t)*ry*sa, y + Math.sin(t)*ry*ca + Math.cos(t)*rx*sa];
    const head = pos(angle);
    let p = head;
    ctx.strokeStyle = colors[id];
    for (let j = 1; j <= 92; j++) {
      const u = j / 92, t = angle + (id ? -1 : 1)*tau*u;
      const q = pos(t);
      const dist = Math.max(Math.abs((q[0]-x) / (.56*width)), Math.abs((q[1]-y) / (.27*width)));
      const fade = mix(1,ease(.89, 1.26, dist),draw) * opacity * (.99 - .60 * u);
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

  // A second, faster layer leaves the two orbital planes at the downbeat.
  // Keep the bright airborne flakes separate from the needles that fly home.
  const snowSeed = random(9312);
  const ice = Array.from({length:5580}, (_,i)=>{
    const theta = tau*snowSeed(), z = 2*snowSeed()-1;
    const velocity = .24+.98*Math.sqrt(snowSeed());
    const depth = .82+.26*z;
    const r = Math.sqrt(1-z*z)*velocity*depth;
    return {
      x:r*Math.cos(theta), y:r*Math.sin(theta), depth,
      lag:snowSeed()*.041, life:.61+snowSeed()*.93,
      brightness:.42+.57*snowSeed(), phase:snowSeed()*tau,
      color:[0,2,3,1,0,3,2][i%7], size:.56+snowSeed()**3*2.71
    };
  });
  function shower(ctx,brush,v,x,y,width) {
    const t=v.clock-9.535;
    if(t<=0 || t>1.56 || v.reduced) return;
    const h=v.h-v.top-v.bottom;
    const rad=Math.min(.88*v.w,h*1.04);
    const reach=Math.min(.68*h,rad*1.41);
    const unit=Math.max(.75,Math.min(v.w/420,h/550));
    const pulse=ease(0,.051,t)*(1-ease(.092,.49,t));
    // As the lens pulls back, the two expanding shock rings tilt apart.
    const wave=1-Math.exp(-4.68*t);
    for(const dir of [-1,1]) {
      const r=width*(.75+wave*4.8);
      const alpha=(1-ease(.137,.694,t))*ease(.048,.155,t);
      if(alpha<.005)continue;
      ctx.strokeStyle=colors[dir>0?0:2];
      for(const weight of [1,3.5,12]) {
        ctx.globalAlpha=alpha*.42/weight;
        ctx.lineWidth=unit*weight;
        ctx.beginPath();
        ctx.ellipse(x,y,r,r*(.163+.058*dir),dir*(.25-.22*wave),0,tau);
        ctx.stroke();
      }
    }
    for(let i=0,n=Math.ceil(ice.length*(.43+.57*v.detail));i<n;i++){
      const p=ice[i], age=t-p.lag;
      if(age<=0||age>=p.life)continue;
      const travel=(1-Math.exp(-27*age))*(1+.68*age)*(1-.43*v.settle);
      const gravity=h*age*(.17*age+.078)*p.depth;
      const px=x+rad*p.x*travel + age*24*Math.sin(3.3*age+p.phase);
      const py=y+reach*p.y*travel+gravity;
      if(px< -9 || px>v.w+9 || py< -9 || py>v.h+9)continue;
      const flash=.7+.3*Math.sin(17*age+p.phase);
      const alpha=(1-ease(.06,p.life,age))*flash*p.brightness*(1.02+.58*pulse);
      const r=unit*p.size*p.depth*(1+.68*pulse)*(1-.44*v.settle);
      if(i%73===0)brush(ctx,'star',p.color,px,py,r*6.9,alpha);
      if(r>2.24*unit||i%9===0)brush(ctx,'blur',p.color,px,py,r*2.16,alpha*.74);
      else {
        ctx.fillStyle=colors[p.color];
        ctx.globalAlpha=clamp(alpha);
        ctx.fillRect(px-r*.5,py-r*.5,r,r);
      }
    }
    brush(ctx,'fog',2,x,y,v.w*2.9,v.plume*.63,width*.685);
    brush(ctx,'star',2,x,y,v.w*2.4,pulse,width*.56);
    brush(ctx,'star',3,x,y,v.w*2.81,pulse,width*.142);
    brush(ctx,'star',3,x,y,width*4,pulse);
  }

  function crown(ctx, brush, v) {
    if (!v.crown) return;
    const unit = Math.min(v.scale, v.h*.78, v.w*.94);
    const width = Math.max(32,unit*.154) * (1+.26*v.flare) * (1-.045*v.end);
    const x = v.x;
    const y = Math.max(v.top+width*.69+3, v.y - v.scale - .61*width);
    const opacity = v.crown;
    const draw = ease(10.35,10.94,v.clock);
    const shine = Math.max(v.flare,.74*(1-draw))*opacity;
    brush(ctx,'fog',0,x,y,width*4.33,(.14+.39*shine)*opacity);
    brush(ctx,'fog',1,x,y,width*2.47,.15*opacity);
    shower(ctx,brush,v,x,y,width);
    if (shine) {
      const radius=width*(.055+.104*ease(8.47,9.45,v.clock));
      ctx.beginPath();
      ctx.arc(x,y,radius,0,tau);
      ctx.strokeStyle='#fffffa';
      ctx.globalAlpha=shine*.91;
      ctx.lineWidth=width*.021;
      ctx.stroke();
      brush(ctx,'star',3,x,y,width*1.8,shine);
      brush(ctx,'star',0,x,y,width*5,shine*.72,width*.38);
      brush(ctx,'fog',0,x,y,width*2.37,shine*.66);
    }
    for (const id of [0,1]) orbit(ctx,brush,x,y,width,id,opacity,v,draw);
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

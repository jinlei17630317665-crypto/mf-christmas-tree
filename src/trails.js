'use strict';
(() => {
  const { clamp, mix, ease, tau, random, radius, colors } = Winter;

  // Three independent splines meet at the first downbeat. The final knot
  // coincides with the 3D origin of the spiral in every aspect ratio.
  const cues=[0,.27,.71,1.07,1.45,1.665,1.837,2.145,2.25];
  const arcs=[
    [[0,-.228,.1],[-.119,-.149,.4],[.411,-.191,.19],[.335,-.347,-.43],[.217,-.361,.43],[.188,-.416,-.12],[-.237,-.232,.32],[.026,-.038,.24],[0,0,0]],
    [[0,-.228,.1],[-.22,-.35,.3],[.365,-.251,.52],[.38,-.411,-.16],[-.115,-.407,-.48],[.095,-.322,.02],[.212,-.231,.28],[-.025,-.038,.1],[0,0,0]],
    [[0,-.228,.1],[.235,-.337,-.07],[-.318,-.388,-.12],[.16,-.158,.58],[-.02,-.371,.16],[-.32,-.364,.54],[.099,-.271,-.53],[.005,-.074,.24],[0,0,0]]
  ];
  function approach(v,i,t) {
    let n=0;
    while(n<cues.length-2 && t>cues[n+1]) n++;
    const points=arcs[i], p=points[Math.max(n-1,0)], a=points[n], b=points[n+1], q=points[Math.min(n+2,cues.length-1)];
    const u=clamp((t-cues[n])/(cues[n+1]-cues[n])), k=u*(1-u), h=u*u*(3-2*u);
    const at=j=>mix(a[j],b[j],h)+.5*k*((1-u)*(b[j]-p[j])-u*(q[j]-a[j]));
    const height=v.h-v.top-v.bottom;
    return [v.x+at(0)*Math.min(v.w,height*1.71),v.landing+at(1)*height,at(2)];
  }

  // The two leaders are diametrically opposed, with a 0.653 s revolution.
  function path(v,i,t) {
    if(t<2.25) return approach(v,i,t);
    const land=ease(2.25,3.41,t);
    if(i===1) {
      const a=(t-2.25)*7.66;
      return v.project(land*Math.cos(a),-.025*land,land*Math.sin(a),0,true);
    }
    const y=ease(3.02,8.59,t);
    const angle=.99-9.615*(t-5)+(i===2?Math.PI:0);
    const reach=.487-.072*ease(3.5,5.35,t)-.096*ease(5.37,6.96,t)-.137*ease(6.66,8.5,t);
    const r=Math.min(reach,.42*v.w/v.span)*land*(1-ease(8.08,8.77,t));
    return v.project(r*Math.cos(angle),1.038*y+.044*land,r*Math.sin(angle),0);
  }

  function tail(ctx, brush, v, i) {
    const rng = random(331904 + i*111);
    const arrival=1-ease(2.22,2.47,v.t);
    const climb=i===1?0:ease(3.28,3.72,v.t)*(1-ease(8.43,8.78,v.t));
    const alpha=ease(0,.151,v.t)*(arrival+climb);
    if(alpha<.002)return;
    const unit = Math.min(v.h, v.w * 1.24) / 700;
    const [x,y,z] = path(v, i, v.t);
    const depth = clamp(.73 + z);
    const large = v.t < 2.34;
    const steps = 96;
    let last = [x, y, z];
    const period = Math.min(v.t,mix(1.26,.61,ease(2.23,3.3,v.t)));
    const weight = Math.max(.87,unit);
    ctx.lineCap = 'round';
    ctx.strokeStyle = colors[i];
    ctx.fillStyle = colors[i];
    for (let j = 1; j < steps; j++) {
      const f = j / steps;
      const age = f * period;
      if (age<=0) break;
      const pt = path(v, i, v.t - age);
      const fade = (1-f)**.78 * alpha * (large ? 1.06 : .25+.87*ease(-.23,.035,pt[2]));
      if (fade < .002) break;
      ctx.beginPath();
      ctx.moveTo(last[0],last[1]);
      ctx.lineTo(pt[0],pt[1]);
      for (const [width, opacity] of [[18,.043],[7.4,.145],[1.8,.54]]) {
        ctx.globalAlpha = opacity * fade * (large ? .46 : .93);
        ctx.lineWidth = width * weight * (1 - f*.8);
        ctx.stroke();
      }
      const sigma = (large ? 39 : 21) * (f + .134) * weight;
      for (let k = 0; k < (large ? 27 : 16); k++) {
        const m = rng(), drift = (rng()-.5)*sigma;
        const px = mix(pt[0],last[0],m) + (rng()+rng()-1) * sigma;
        const py = mix(pt[1],last[1],m) + drift + (rng()-.5)*sigma;
        const r = (.49+rng()**2*1.9) * weight;
        ctx.globalAlpha = clamp((.28 + rng() * .78) * fade);
        ctx.fillStyle = k%4 === 0 ? '#fffcf1' : colors[i];
        ctx.fillRect(px,py,r,r);
        if (k===1 && j%2===0) brush(ctx,'dust',i,px,py,r*5,fade*.59);
      }
      last = pt;
    }
    const d = (large ? 102 : 74) * weight * (.89 + depth*.19 + v.pulse*.22);
    brush(ctx,'fog',i,x,y,d*1.89,.47*alpha);
    brush(ctx,'dust',i,x,y,d*.92,alpha);
    if(large)brush(ctx,'star',i,x,y,d*1.28,alpha);
    else {
      brush(ctx,'dust',i,x,y,d*.63,.98*alpha);
      brush(ctx,'star',i,x,y,d*.49,.66*alpha);
    }
  }

  function trails(ctx, brush, v) {
    if (v.cover || v.reduced || v.t > 9.02) return;
    const t = v.t;
    if (t < 3.5) {
      const x = v.w/2;
      const y = v.landing+(v.h-v.top-v.bottom)*(-.228+.318*ease(0,.57,t)-.09*ease(1.02,2.18,t));
      const first=ease(0,.056,t)*(1-ease(.11,.55,t));
      const orb=Math.min(v.w,v.h)*.026;
      if(first>.001){
        ctx.globalAlpha=first;
        ctx.lineWidth=Math.max(.73,orb*.18);
        ctx.strokeStyle=colors[3];
        ctx.beginPath();
        ctx.arc(x,y,orb*(.85+.92*t),0,tau);
        ctx.stroke();
        brush(ctx,'dust',3,x,y,orb*6,first);
      }
      brush(ctx,'star',0,x,y,Math.min(v.w,v.h)*.49,first);
      const a = (1-ease(2.25,3.3,t)) * ease(.02,.46,t);
      const burst = ease(1.94,2.25,t) * (1-ease(2.32,3.19,t));
      const r = Math.min(v.w*.59,v.h*.56);
      brush(ctx,'fog',0,x,y,r*.64,.19*a + burst*.68);
      brush(ctx,'star',0,x,y,r*(.47 + burst*.74),a);
      brush(ctx,'star',3,x,y,r*1.4,a*.81,r*.062);
      brush(ctx,'fog',3,x,y,v.w*2.25,burst*.84,r*.52);
      const wave=ease(2.16,2.267,t)*(1-ease(2.29,2.99,t));
      brush(ctx,'dust',3,x,y,r*1.51,.87*wave,r*.55);
      // Colliding stars throw three crests over the settling disc.
      if(t>2.07){
        const surge=ease(2.07,2.26,t)*(1-ease(2.35,2.82,t));
        const width=Math.min(.5*v.w,.728*v.h);
        for(let i=0;i<3;i++){
          const k=ease(2.085+i*.068,2.645+i*.087,t);
          const power=surge*(1-k);
          if(power<.005)continue;
          const radius=width*(.11+.88*Math.sqrt(k));
          const y0=y-r*(.047+i*.044)*Math.sin(Math.PI*k);
          const altitude=r*(.028+.115*Math.sqrt(k));
          ctx.strokeStyle=colors[2-i];
          ctx.beginPath();
          ctx.ellipse(x,y0,radius,altitude,0,0,tau);
          for(const weight of [.072,.027,.008]){
            ctx.globalAlpha=power*(weight>.04?.23:.96);
            ctx.lineWidth=r*weight;
            ctx.stroke();
          }
          brush(ctx,'dust',3,x,y0,radius*2.98,power*1.36,altitude*5.61);
          brush(ctx,'fog',2-i,x,y0,radius*3.06,power,altitude*3.2);
        }
      }
      brush(ctx,'star',2,x,y,v.w*2.57,wave,r*.08);
    }
    for (let i = 0; i < 3; i++) tail(ctx,brush,v,i);
  }

  // A wave runs along the actual helical light string while the tree settles.
  // Only the part in front of the needles catches the light.
  function illuminate(ctx,brush,v) {
    if (v.reduced || v.t<9.67 || v.t>17.6) return;
    const turn=v.yaw-v.motion*.146;
    const unit=Math.min(v.w*.94,v.scale);
    function wave(time,reverse,id) {
      if(time<=0||time>=1.27) return;
      let prev;
      const width=Math.max(.9,unit*.0043);
      ctx.lineCap='round';
      ctx.strokeStyle=colors[id];
      for(let n=0;n<64;n++){
        const progress=time-n*.0041;
        if(progress<=0 || progress>1){prev=null;continue}
        const level=reverse ? 1-progress : progress;
        const pt=v.project(...Winter.garland(level),turn);
        const [x,y,z]=pt;
        const gain=ease(-.05,.032,z)*ease(0,.036,level)*(1-ease(.966,1,level))*(1-n/64);
        if(gain>.009) {
          if(prev) {
            ctx.globalAlpha=gain*.94;
            ctx.lineWidth=width*(1-n/89);
            ctx.beginPath();ctx.moveTo(prev[0],prev[1]);ctx.lineTo(x,y);ctx.stroke();
          }
          brush(ctx,'dust',id,x,y,unit*.035,gain*.65);
          if(n%4===0)brush(ctx,'fog',id,x,y,unit*.143,gain*.32);
          if(!n)brush(ctx,'star',id,x,y,unit*(.19+v.pulse*.07),gain);
        }
        prev=pt;
      }
    }
    wave((v.t-9.67)/1.4,true,0);
    wave((v.t-11.33)/2.11,false,0);
    wave((v.t-13.44)/2.26,true,1);
    wave((v.t-15.55)/1.63,false,0);
  }

  function ground(ctx, brush, v) {
    if (!v.show) return;
    const amp = v.show * (1 - .52*v.end)*(1-.76*ease(3.8,5.45,v.clock)*(1-ease(9.78,10.71,v.clock)));
    const spread = ease(2.16,2.65,v.clock);
    if (!spread) return;
    const energy = .89 + v.ringBloom * .94 + v.wide*.45;
    for (let i = 2; i >= 0; i--) {
      const r = [ .604, 1.02, 1.47 ][i] * spread;
      const a = .32 + 2.15*i + v.motion * (1.94 - i*.39);
      const count = Math.round(57+49*v.detail);
      let last;
      ctx.strokeStyle = colors[i];
      for (let j=0; j<=count; j++) {
        const u = j/count, angle = a - u * tau;
        const k = r * (1+.05 * Math.sin(3*angle + v.motion*.18));
        const [x,y,z] = v.project(k * Math.cos(angle), -.026, k * Math.sin(angle),0,true);
        const span = v.textReach;
        const dim = 1 - v.reveal*.93*(1-ease(span,span+.22,Math.abs(x/v.w-.5)))*ease(v.textTop,v.textTop+.093,y/v.h);
        const amt = (1-u) * (.29+.71*ease(-r,r,z)) * amp * energy * dim * Winter.ringVisibility(v,x,z);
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
  Object.assign(Winter, { trails, ground, illuminate, comet:path });
})();

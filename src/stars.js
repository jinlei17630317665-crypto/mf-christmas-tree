'use strict';
(() => {
  const { tau, clamp, random, mix, ease, radius, garland, colors } = Winter;

  function makeSprays() {
    const random=Winter.random(40123), sprays=[];
    const scatter=()=>random()+random()-1;
    for(let row=0;row<13;row++) {
      const y=1-Math.pow(1-row/13,1.34);
      const radius=Winter.radius(y), n=Math.ceil(10+23*radius);
      for(let j=0;j<n;j++) {
        const start=Winter.tau*((j+.18*random())/n+row*.485);
        const r=radius*(.93+.125*random());
        const height=y+.027+.025*scatter();
        const drop=.025+(.22+.125*random())*r;
        const curve=.28+scatter()*.25;
        const color=random();
        for(let q=0;q<5;q++) {
          const angle=start+scatter()*.134;
          const vertical=height+.015*scatter();
          const size=r*(1-.14*random());
          const bend=.061*r+.025*random();
          const pos=(f,delta,h)=>{
            const a=angle+f*curve+delta;
            return [Math.cos(a)*f*size,vertical+h,Math.sin(a)*f*size];
          };
          const xyz=[
            pos(.12,0,drop*.93),pos(.43,-.09,drop*.53),
            pos(.84,.05,-.021),pos(1,.11,bend)
          ];
          sprays.push({y:vertical,xyz,ice:q===0&&color>.16,strength:.31+random()*.52});
        }
      }
    }
    return sprays;
  }
  function paintSprays(ctx,v,sprays) {
    if (!v.show || v.grow<.01) return;
    const scale=Math.min(v.scale/400,1.7);
    const s=Math.sin(v.yaw), c=Math.cos(v.yaw);
    const amp=v.show*(.54+.23*v.garland);
    const coords=new Float32Array(8);
    for(const item of sprays) {
      if (item.y>v.grow+.018) continue;
      const tip=item.xyz[3], z=c*tip[2]-s*tip[0];
      if (z<-.034) continue;
      const alpha=amp*item.strength*ease(item.y-.02,item.y+.135,v.grow)*ease(-.034,.007,z);
      if(alpha<.01) continue;
      let index=0;
      for (const p of item.xyz) {
        const d=c*p[2]-s*p[0];
        const k=v.scale/(1-d*.15);
        coords[index++]=v.x+v.span*(c*p[0]+s*p[2])/(1-d*.15);
        coords[index++]=v.y+k*(v.pitch*d-p[1]);
      }
      const [x0,y0,x1,y1,x2,y2,x3,y3]=coords;
      if (y0>v.h+v.scale*.24||y3<0) continue;
      ctx.globalAlpha=alpha;
      ctx.beginPath();
      ctx.moveTo(x0,y0);
      ctx.bezierCurveTo(x1,y1,x2,y2,x3,y3);
      ctx.strokeStyle=item.ice?'#ffcadc':'#e43478';
      ctx.lineWidth=(item.ice ? .71 : .55)*scale;
      ctx.stroke();
    }
  }

  function stars(sky, canvas) {
    const sprays=makeSprays();
    const ctx = canvas.getContext('2d');
    const brush = Winter.brushes();
    const rng = random(61595);
    const snow = Array.from({length:850},(_,i) => ({
      x:rng(), y:rng(), z:Math.pow(rng(),2), rate:.52+rng(), id:[3,3,2,3,0,3,1][i%7]
    }));
    const glints = Array.from({length:132},(_,i) => {
      const y = .033 + Math.pow(rng(),1.3)*.947;
      const a = tau*rng(), r = radius(y) * (.46 + rng()*.62);
      const p = i%3 === 0 ? garland(y) : [r*Math.cos(a),y,r*Math.sin(a)];
      return { p, phase:rng()*tau, rate:1.27+rng()*1.74,
        id:[0,1,0,3,1,3,0,1][i%8], s:rng(), onLights:i%3===0 };
    });
    const flares = Array.from({length:46},(_,i) => ({
      x:rng(), y:rng(), size:rng(), phase:rng()*tau, id:[0,3,1,2][i%4]
    }));
    function resize(w,h,px) {
      canvas.width = Math.round(w*px);
      canvas.height = Math.round(h*px);
      ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
      Winter.backdrop(sky,w,h,px,brush);
    }

    function dust(v) {
      const time = v.motion;
      const blast = v.cover || v.reduced ? 0 : ease(9.5,10.2,v.t) * (1-ease(10.2,12.8,v.t));
      const density = Math.min(1, v.w*v.h/900000);
      const count = Math.floor((.47+.53*density)*(106 + v.snow*286 + blast*438));
      for (let i=0; i<count; i++) {
        const { x,y,z,rate,id } = snow[i];
        const dy = time * (.011+.021*z) * rate;
        const u = x + .024 * Math.sin(y*73+time*.42) + dy*.24;
        const cx = ((u+1)%1)*(v.w+28)-14;
        const cy = ((y+dy)%1)*(v.h+40)-20;
        const light = .67+.31*Math.cos(time*rate*1.4 + x*66);
        const bokeh = i%14 === 3;
        const size = (bokeh ? 7+17*z : 1.73+4.9*z) * (1+blast*.48);
        const fade = mix(1,.37,ease(.58,.86,cy/v.h));
        brush(ctx, bokeh?'blur':'dust',id,cx,cy,size, light*fade*(bokeh ? .19 : .97));
      }
      for (const s of flares) {
        const f = Math.pow(.5+.5*Math.cos(s.phase+time*(.61+s.size)),7);
        const x = s.x*v.w, y = s.y*v.h;
        brush(ctx,'star',s.id,x,y,(8+29*s.size)*(.45+f),f*.75);
      }
    }
    function jewels(v) {
      const s = v.scale, t = v.motion;
      if (v.show <= .005 || v.grow < .012) return;
      const growth = ease(.01,.15,v.grow);
      const flash = v.pulse*.32;
      const b = v.show * growth * (.87 + v.garland*.13);
      const turn = v.yaw - t*.109;
      brush(ctx,'fog',4,v.x,v.y - s*.366*v.grow,s*.92,b*.16,s*1.11*v.grow);
      for (const g of glints) {
        if (g.p[1] > v.grow+.023) continue;
        const [x,y,z] = v.project(...g.p,g.onLights?turn:v.yaw);
        if (x < -50 || x > v.w+50 || y > v.h+50 || y < -50 || z < -.07) continue;
        const tw = .5 + .5 * Math.sin(g.phase + g.rate*t);
        const k = Math.pow(tw,6);
        const rise = ease(g.p[1]-.026, g.p[1]+.06,v.grow);
        const alpha = rise * b * (.38+.62*ease(-.07,.045,z));
        const size = Math.min(v.scale, v.h*.98, v.w*1.09) * (.067 + .112*g.s);
        brush(ctx,'fog',g.id,x,y,size*1.35,(.06+.29*k)*alpha);
        brush(ctx,'dust',g.id,x,y,size*.29,(.31+.54*tw)*alpha);
        brush(ctx,'star',g.id,x,y,size*(.3+.78*k+flash),alpha*(.2+1.63*k));
      }
    }
    function paint(v, sparks) {
      ctx.clearRect(0,0,v.w,v.h);
      ctx.globalCompositeOperation = 'lighter';
      dust(v);
      Winter.seal(ctx,brush,v);
      Winter.ground(ctx,brush,v);
      paintSprays(ctx,v,sprays);
      jewels(v);
      Winter.trails(ctx,brush,v);
      Winter.crown(ctx,brush,v);
      if (Winter.wishes) Winter.wishes(ctx,brush,v,sparks);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    return {resize,paint};
  }
  Object.assign(Winter, {stars});
})();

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
          sprays.push({y:vertical,xyz,tier:q,ice:q===0&&color>.16,strength:.31+random()*.52});
        }
      }
    }
    return sprays;
  }
  function paintSprays(ctx,v,sprays) {
    if (!v.show || v.grow<.01) return;
    const scale=Math.min(v.scale/400,1.7);
    const s=Math.sin(v.yaw), c=Math.cos(v.yaw);
    const amp=v.show*(.54+.23*v.garland)*(1-.36*v.burst);
    if (amp<.004) return;
    const coords=new Float32Array(8);
    // Group transparent branch strokes by tone to keep the number of
    // canvas submissions bounded as the tree fills the screen.
    const batches=Array.from({length:20},()=>new Path2D());
    for(const item of sprays) {
      if (item.y>v.grow+.018) continue;
      const tip=item.xyz[3], z=c*tip[2]-s*tip[0];
      if (z<-.034) continue;
      const density=item.tier<3?1:ease(.48,.94,v.detail);
      const alpha=density*amp*item.strength*ease(item.y-.02,item.y+.135,v.grow)*ease(-.034,.007,z);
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
      const group=Math.min(9,Math.floor(alpha*10))+(item.ice?10:0);
      const stroke=batches[group];
      stroke.moveTo(x0,y0);
      stroke.bezierCurveTo(x1,y1,x2,y2,x3,y3);
    }
    for(let i=0;i<batches.length;i++){
      ctx.globalAlpha=(i%10+.5)/10;
      ctx.strokeStyle=i>=10?'#ffcadc':'#e43478';
      ctx.lineWidth=(i>=10 ? .71 : .55)*scale;
      ctx.stroke(batches[i]);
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
    const leadPoints=new Float32Array(glints.length*8);
    glints.forEach(({p},i)=>leadPoints.set(p,i*8));
    const routes=Winter.flights(leadPoints);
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
        const light = (.67+.31*Math.cos(time*rate*1.4 + x*66))*(i<164 ? 1 : ease(.47,.9,v.detail));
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
    function onBranch(v, g, k) {
      const angle=g.onLights?v.yaw-v.motion*.146:v.yaw;
      if (!v.burst) return v.project(...g.p,angle);
      const c=Math.cos(angle), s=Math.sin(angle);
      const [x,y,z]=g.p;
      const p=[0,0,0];
      Winter.flying(p,v,x*c+z*s,y,z*c-x*s,routes,k);
      return v.project(p[0],p[1],p[2],0);
    }

    function jewels(v) {
      if (v.show <= .005 || v.grow < .012) return;
      const t=v.motion, spread=v.burst;
      const gain=v.show*ease(.01,.15,v.grow)*(.87+v.garland*.13);
      const unit=Math.min(v.scale, v.h*.98, v.w*1.09);
      const flash=v.pulse*.32;
      brush(ctx,'fog',4,v.x,v.y-v.scale*.366*v.grow,v.scale*.92,gain*.16*(1-spread),v.scale*1.11*v.grow);
      // Analytic silhouettes of the last 120 ms, so scrub, pause and replay
      // never inherit streaks from the preceding frame or an old screen size.
      const previous=[];
      if(spread>0) {
        for(let n=1;n<=8;n++) {
          const past=v.t-n*.015;
          previous.push(Winter.camera(v.w,v.h,past,past,false,false,v.top,v.bottom));
        }
      }
      let k=-4;
      for (const g of glints) {
        k+=4;
        if (g.p[1] > v.grow+.023) continue;
        const [x,y,z]=onBranch(v,g,k);
        if(x < -50 || x>v.w+50 || y>v.h+50 || y< -50 || z<-.07-spread*.22) continue;
        const tw=.5+.5*Math.sin(g.phase+g.rate*t);
        const hot=tw**6;
        const rise=ease(g.p[1]-.026,g.p[1]+.06,v.grow);
        const alpha=rise*gain*ease(-.07-spread*.22,-.028,z)*(.38+.62*ease(-.07,.045,z));
        const size=unit*(.067+.112*g.s)*(1-.32*spread);
        if(spread>.018 && g.s>.42 && routes[k+3]>=0) {
          let x0=x,y0=y;
          ctx.strokeStyle=colors[g.id];
          ctx.lineCap='round';
          for(let n=0;n<previous.length;n++) {
            const [x1,y1]=onBranch(previous[n],g,k);
            const fade=spread*alpha*(1-n/previous.length);
            ctx.globalAlpha=.69*fade;
            ctx.lineWidth=(.35+1.14*fade)*Math.min(1.6,unit/410);
            ctx.beginPath();
            ctx.moveTo(x0,y0);
            ctx.lineTo(x1,y1);
            ctx.stroke();
            brush(ctx,'dust',g.id,x0,y0,size*.43,fade*.42);
            x0=x1; y0=y1;
          }
        }
        brush(ctx,'fog',g.id,x,y,size*1.35,(.06+.29*hot)*alpha);
        brush(ctx,'dust',g.id,x,y,size*.29,(.31+.54*tw)*alpha);
        brush(ctx,'star',g.id,x,y,size*(.3+.78*hot+flash),alpha*(.2+1.63*hot+.24*spread));
      }
    }
    function paint(v, sparks) {
      ctx.clearRect(0,0,v.w,v.h);
      ctx.globalCompositeOperation = 'lighter';
      dust(v);
      Winter.ground(ctx,brush,v);
      paintSprays(ctx,v,sprays);
      jewels(v);
      Winter.trails(ctx,brush,v);
      Winter.illuminate(ctx,brush,v);
      Winter.crown(ctx,brush,v);
      if (Winter.wishes) Winter.wishes(ctx,brush,v,sparks);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    return {resize,paint};
  }
  Object.assign(Winter, {stars});
})();

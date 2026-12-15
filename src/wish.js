'use strict';
(() => {
  const { clamp, ease, random, tau } = Winter;
  // P-01 R-002 R-002.A01
  const tapDuration=1.72;
  const points=Array.from({length:10},(_,i)=>{
    const angle=tau*(i/10-.25), r=i%2 ? .414 : 1;
    return [Math.cos(angle)*r,Math.sin(angle)*r];
  });
  const star=new Path2D();
  points.forEach(([x,y],i)=>i ? star.lineTo(x,y) : star.moveTo(x,y));
  star.closePath();

  // Shade the ten folds once at a higher resolution than the largest tap.
  const faces=['#ffd77c','#fffbd5','#f3a259','#ffdf98','#e77778',
    '#ffc27b','#ffedb9','#ff947c','#fff4bb','#fffdec'];
  const jewelRadius=176;
  function makeJewel() {
    const foil=document.createElement('canvas');
    foil.width=foil.height=384;
    const c=foil.getContext('2d');
    c.setTransform(jewelRadius,0,0,jewelRadius,foil.width/2,foil.height/2);
    c.lineJoin='round';
    c.strokeStyle='#b85f57';
    c.lineWidth=.068;
    c.stroke(star);
    c.fillStyle='#ffd680';
    c.fill(star);
    for (let i=0;i<points.length;i++) {
      const a=points[i], b=points[(i+1)%points.length];
      const shade=c.createLinearGradient(0,0,...(i%2?b:a));
      shade.addColorStop(0,'#fffde9');
      shade.addColorStop(.33,faces[i]);
      shade.addColorStop(.77,i%2?'#fff1c0':'#ffb074');
      shade.addColorStop(1,'#fffce1');
      c.beginPath();
      c.moveTo(0,0);
      c.lineTo(...a);
      c.lineTo(...b);
      c.fillStyle=shade;
      c.fill();
    }
    c.strokeStyle='#fff8da';
    c.lineWidth=.032;
    c.stroke(star);
    return foil;
  }
  const jewel=makeJewel();
  function ornament(ctx,brush,x,y,r,angle,alpha,sweep) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(r,r);
    ctx.globalCompositeOperation='source-over';
    ctx.globalAlpha=alpha;
    const edge=jewel.width/(jewelRadius*2);
    ctx.drawImage(jewel,-edge,-edge,edge*2,edge*2);
    if (sweep>0 && sweep<1) {
      ctx.clip(star);
      const s=3.4*sweep-1.96;
      const gleam=ctx.createLinearGradient(s,0,s+.54,.23);
      gleam.addColorStop(0,'#fffaff00');
      gleam.addColorStop(.5,'#ffffffe8');
      gleam.addColorStop(1,'#fffaff00');
      ctx.fillStyle=gleam;
      ctx.fillRect(-1,-1,2,2);
    }
    ctx.restore();
    const [u,z]=points[8];
    const dx=r*(u*Math.cos(angle)-z*Math.sin(angle));
    const dy=r*(u*Math.sin(angle)+z*Math.cos(angle));
    brush(ctx,'star',3,x+dx*.92,y+dy*.92,r*1.16,alpha*.97);
    brush(ctx,'star',0,x,y,r*.89,alpha*.61);
  }

  // Two waves of dust, one on contact and one when the five tips dissolve.
  const rng=random(251225);
  const flecks=Array.from({length:60},(_,i)=>{
    const release=i>=25;
    const a=tau*(i%5/5-.25)+(rng()-.5)*(release ? .61 : .98);
    return {u:Math.cos(a),z:Math.sin(a),release,
      start:release ? .77+.21*rng():.11*rng(),distance:.46+.93*rng(),
      size:.095+.128*rng(),color:[0,1,3,0,1,0,3][i%7],glint:i%8===0};
  });
  function twinkle(ctx,brush,x,y,size,t,still) {
    if (t<0 || t>=tapDuration) return;
    const alpha=1-(still?ease(1.02,1.56,t):ease(.86,1.32,t));
    const pop=still?1:1-(1-clamp(t/.23))**3;
    const fall=still?0:ease(.8,1.37,t);
    const scale=still?1:.32+.75*pop-.12*ease(.21,.44,t)-.48*fall;
    const tilt=still?0:-.39+.46*pop-.15*ease(.24,.79,t)+.21*fall;
    const cy=y-(still?0:size*(.19*t+.23*fall));
    const r=size*scale;
    if (alpha>0) {
      brush(ctx,'fog',1,x,cy,r*4.3,.36*alpha);
      brush(ctx,'fog',0,x,cy,r*3.1,.62*alpha);
      ornament(ctx,brush,x,cy,r,tilt,alpha,still?0:ease(.25,.88,t));
    }
    if (still) return;
    for (const f of flecks) {
      const k=clamp((t-f.start)/(f.release ? .74:.91));
      if (k<=0 || k>=1) continue;
      const dist=size*((f.release ? .53:.41)+f.distance*(1-(1-k)**3));
      const px=x+f.u*dist;
      const py=y+f.z*dist+size*(.32*k*k-(f.release ? .28:.1));
      const light=ease(0,.14,k)*(1-ease(.24,1,k));
      brush(ctx,f.glint?'star':'dust',f.color,px,py,
        size*f.size*(f.glint?4.3:1),light);
    }
  }
  function fireworks(ctx,brush,v,age,offset,height,size,id,seed) {
    if (age<=0 || age>=1.68) return;
    const r=size*Math.min(v.w*.135,v.h*.187), a=ease(0,.13,age)*(1-ease(.33,1.68,age));
    const x=v.w/2+offset*Math.min(v.w,v.h*1.43);
    const y=v.top+(v.h-v.top-v.bottom)*height;
    const rng=random(31259+seed);
    brush(ctx,'star',id,x,y,r*1.44,1-ease(0,.33,age));
    for(let i=0,n=Math.ceil(270*(.27+.73*v.detail));i<n;i++) {
      const angle=i*2.4+seed;
      const dist=r*Math.sqrt(1-rng()**2)*(.64+.53*rng())*(1-(1-clamp(age/1.49))**3);
      const tail=dist*.14*(1-ease(.12,1.1,age));
      const u=Math.sin(angle), z=Math.cos(angle);
      const px=x+dist*u, py=y+dist*z+age*age*r*.31;
      const fade=(.39+rng()*.6)*a*(.76+.24*Math.sin(i+age*17));
      if (i%5===0) {
        ctx.globalAlpha=fade*.78;
        ctx.strokeStyle=Winter.colors[id];
        ctx.lineWidth=.77;
        ctx.beginPath();
        ctx.moveTo(px-tail*u,py-tail*z); ctx.lineTo(px,py);
        ctx.stroke();
      }
      brush(ctx,'dust',i%3===0?3:id,px,py,(2.76+rng()*4.01)*size,fade);
      brush(ctx,'dust',id,px-tail*u,py-tail*z,2.3,.44*fade*ease(.5,.94,v.detail));
    }
  }
  // Off-axis, staggered golden and silver blooms behind the summit.
  const skyBursts=[
    [10.66,-.321,.252,.82,0], [11.375,.342,.303,.89,3],
    [12.41,-.357,.317,1,3], [13.435,.263,.177,.66,0],
    [14.452,-.249,.164,.68,1], [15.168,.37,.282,.85,3],
    [16.49,-.333,.315,.95,0], [16.95,.302,.214,.76,3]
  ];
  function tapRadius(w,h) {
    return Math.min(46,Math.max(25,Math.min(.088*w,.084*h)),.36*Math.min(w,h));
  }
  function wishes(ctx,brush,v,sparks) {
    if (!v.cover && !v.reduced) {
      for(let i=0;i<skyBursts.length;i++){
        const [start,x,y,size,id]=skyBursts[i];
        fireworks(ctx,brush,v,v.t-start,x,y,size,id,i);
      }
    }
    if (!sparks.length || v.cover) return;
    const h=Math.max(1,v.h-v.top-v.bottom);
    const unit=tapRadius(v.w,h);
    for (const s of sparks) {
      const x=Math.max(unit*1.11,Math.min(v.w-unit*1.11,s.x*v.w));
      const y=Math.max(v.top+unit*1.22,Math.min(v.h-v.bottom-unit*1.09,s.y*v.h));
      twinkle(ctx,brush,x,y,unit,s.age,v.reduced);
    }
  }
  Object.assign(Winter,{wishes,tapDuration,tapRadius});
})();

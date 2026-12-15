'use strict';
(() => {
  const { mix, clamp, ease, random, tau } = Winter;
  // P-01 R-002 R-002.A01
  // Four toes and a pad from the Christmas portrait, inside a heart of rose stars.
  const rng=random(24012);
  const heart=Array.from({length:168}, (_,i)=>{
    const a=i/168*tau;
    const x=Math.pow(Math.sin(a),3);
    const y=(-13*Math.cos(a)+5*Math.cos(2*a)+2*Math.cos(3*a)+Math.cos(4*a))/16-.16;
    return [x,y,rng(),rng(),rng()*tau];
  });
  const toes=[[-.32,-.102,-.48],[-.124,-.265,-.15],[.124,-.265,.15],[.32,-.102,.48]];
  function paw(ctx, brush, x,y, size, alpha) {
    if (alpha<.005) return;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(-.085);
    ctx.scale(size,size);
    ctx.beginPath();
    ctx.moveTo(0,-.07);
    ctx.bezierCurveTo(.14,-.07,.183,.084,.27,.199);
    ctx.bezierCurveTo(.33,.35,.19,.401,.06,.339);
    ctx.bezierCurveTo(-.035,.29,-.165,.426,-.246,.345);
    ctx.bezierCurveTo(-.367,.245,-.16,-.075,0,-.07);
    for (const [x,y,r] of toes) {
      ctx.moveTo(x,y);
      ctx.ellipse(x,y,.087,.128,r,0,tau);
    }
    ctx.fillStyle='#ffe9bd';
    ctx.globalAlpha=alpha;
    ctx.fill();
    ctx.restore();
    brush(ctx,'star',0,x+size*.12,y-size*.34,size*.47,alpha);
  }
  function bloom(ctx,brush,x,y,size,t,still) {
    if (t<0 || t>1.86) return;
    const k=still?1:1-Math.pow(1-clamp(t/.56),3);
    const away=still?0:ease(1.05,1.86,t);
    const alpha=1-ease(1.13,1.83,t);
    const r=size*k;
    const cy=y-(still?0:size*(.13*t + away*.31));
    ctx.save();
    ctx.globalCompositeOperation='source-over';
    const shade=ctx.createRadialGradient(x,cy,0,x,cy,size*1.47);
    shade.addColorStop(0,'#0b0b21ee');
    shade.addColorStop(.56,'#12132cc9');
    shade.addColorStop(1,'#12132c00');
    ctx.globalAlpha=alpha*k;
    ctx.fillStyle=shade;
    ctx.fillRect(x-size*1.5,cy-size*1.5,3*size,3*size);
    ctx.restore();
    brush(ctx,'fog',1,x,cy,size*3.5,.25*alpha);
    brush(ctx,'star',0,x,cy,size*1.83,still?0:1-ease(.02,.33,t));
    for (const [hx,hy,p,q,angle] of heart) {
      const f=((1-k)*.24 + away*.75)*size;
      const px=x+hx*r+Math.cos(angle)*p*f;
      const py=cy+hy*r+Math.sin(angle)*p*f;
      const shimmer=still?1:.72+.28*Math.cos(2*t*q+angle);
      const energy=(.53 + .46*q)*alpha*shimmer;
      brush(ctx,'dust',p<.84?1:0,px,py,(.07+.15*p)*size,energy);
      if (q<.062) brush(ctx,'star',p<.5?0:1,px,py,(.29+.32*p)*size,energy);
    }
    paw(ctx,brush,x,cy-.055*r,r,alpha*ease(.25,.56,t));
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
  function wishes(ctx,brush,v,sparks) {
    if (!v.cover && !v.reduced) {
      for(let i=0;i<skyBursts.length;i++){
        const [start,x,y,size,id]=skyBursts[i];
        fireworks(ctx,brush,v,v.t-start,x,y,size,id,i);
      }
    }
    const unit=Math.max(32,Math.min(66,v.w*.134,v.h*.122));
    for (const s of sparks) {
      const x=Math.max(unit,Math.min(v.w-unit,s.x*v.w));
      const y=Math.max(unit,Math.min(v.h-unit,s.y*v.h));
      bloom(ctx,brush,x,y,unit,s.age,v.reduced);
    }
  }
  Object.assign(Winter,{wishes});
})();

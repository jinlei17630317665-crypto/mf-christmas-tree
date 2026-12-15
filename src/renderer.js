'use strict';
(() => {
  const { mix, ease, clamp } = Winter;
  // P-01 R-001 R-001.S02
  // Rasterise the same 3D coordinates on the CPU if a web view disables WebGL.
  function software(canvas, forest) {
    const ctx = canvas.getContext('2d');
    const paths=forest.slice(0,2).map(points=>Winter.flights(points)), pos=new Float32Array(3);
    let frame;
    return function paint(v, px, quality) {
      const w=canvas.width, h=canvas.height;
      if (!frame || frame.width!==w || frame.height!==h) frame=ctx.createImageData(w,h);
      const pixels=frame.data;
      pixels.fill(0);
      if (v.show) Winter.layers(v).forEach(([turn,light],layer)=>{
        const points=forest[layer], isRing=layer===2;
        const cos=Math.cos(turn), sin=Math.sin(turn);
        const count=Math.floor(points.length/8 * quality * (layer === 1 ? .8 : .43))*8;
        const expansion = isRing ? mix(.03,1,ease(2.16,2.65,v.clock)) : 1;
        const gain=light*255 * Math.pow(points.length/count,.68);
        const step=Math.pow(v.scale/510,.68)*px;
        for (let j=0;j<count;j+=8) {
          let y=points[j+1], bright=gain, ux=points[j], uz=points[j+2], departed=0;
          const seed=points[j+7], growth=v.grow*1.054;
          if (isRing) {
            y += .007*Math.sin(points[j]*expansion*12+v.motion+points[j+2]*expansion*7);
            y += v.ringBloom*(.122+.054*Math.cos(4.6*points[j]*expansion+1.7*points[j+2]*expansion+v.motion*6.7))*(.42+.58*seed);
          } else {
            if (y>growth+.102 || !growth) continue;
            bright *= (1-ease(0,.102,y-growth))*ease(0,.09,growth);
            const assembling=ease(-.16,.09,y-growth);
            y-=assembling*(.079+.022*Math.sin(6.28*seed));
            if (assembling>.001) {
              const a=assembling*(.31+.89*seed), c=Math.cos(a), s=Math.sin(a);
              const x=(ux*c-uz*s)*(1-.28*assembling);
              uz=(ux*s+uz*c)*(1-.28*assembling);
              ux=x;
            }
          }
          let depth=(uz*cos-ux*sin)*expansion;
          let lateral=(ux*cos+uz*sin)*expansion;
          if(!isRing && v.burst>0) {
            departed=Winter.flying(pos,v,lateral,y,depth,paths[layer],j/2);
            lateral=pos[0]; y=pos[1]; depth=pos[2];
          }
          const factor=1/(1-depth*.15);
          const k=v.scale*factor*px;
          const width=isRing ? Winter.ringWidth(v.span,v.limit,Math.sqrt(points[j]**2+points[j+2]**2)*expansion) : v.span;
          const x=v.x*px+lateral*factor*px*width;
          const screenY=v.y*px+(depth*(isRing?v.floorPitch:v.pitch)-y)*k;
          if (x<0 || x>=w || screenY<0 || screenY>=h) continue;
          const side=depth/Math.max(.018,.445*(1-y));
          if (isRing) {
            bright*=.62+.5*ease(-.6,.94,depth);
            bright*=Winter.ringVisibility(v,x/px,depth);
            const span=v.textReach;
            bright*=1-v.reveal*.93*(1-ease(span,span+.22,Math.abs(x/w-.5)))*ease(v.textTop,v.textTop+.093,screenY/h);
          }
          else {
            const facing=layer===0 ? .14+.97*ease(-.23,.84,side) : .074+ease(-.1,.45,side);
            bright*=mix(facing,.49+.36*depth,departed);
          }
          const wave=.5+.5*Math.sin(67*seed+v.motion*(1.2+4.1*seed));
          const tw=wave**6;
          const diameter=step*points[j+3]*factor*(.87+.35*tw)*(1+.078*departed);
          const r=Math.min(5,Math.max(diameter/2,.98));
          bright*=(.74+(isRing ? .66 : 1.15)*tw)*Math.min(1,diameter/(r*2))**2;
          const glow=departed*ease(.59,.77,seed);
          const a=bright*points[j+4]*(1+.36*glow);
          const b=bright*mix(points[j+5],points[j+4]*.88,glow);
          const c=bright*mix(points[j+6],points[j+4]*.43,glow);
          const d=.57*Math.max(a,b,c), inv=1/(r*r);
          for (let yy=Math.max(0,Math.floor(screenY-r)); yy<=screenY+r && yy<h; yy++) {
            const dy=(yy+.5-screenY)**2;
            for (let xx=Math.max(0,Math.floor(x-r)); xx<=x+r && xx<w; xx++) {
              const l=1-((xx+.5-x)**2+dy)*inv;
              if (l<=0) continue;
              const q=l*l, o=4*(yy*w+xx);
              pixels[o]+=a*q; pixels[o+1]+=b*q; pixels[o+2]+=c*q; pixels[o+3]+=d*q;
            }
          }
        }
      });
      // ImageData uses straight alpha. Keep the contribution of dim, isolated stars.
      for (let i=0;i<pixels.length;i+=4) {
        if (!pixels[i+3]) continue;
        const alpha=Math.max(pixels[i],pixels[i+1],pixels[i+2],pixels[i+3]);
        const scale=255/alpha;
        pixels[i]*=scale; pixels[i+1]*=scale; pixels[i+2]*=scale;
        pixels[i+3]=alpha;
      }
      ctx.putImageData(frame,0,0);
    };
  }

  function renderer(root, redraw) {
    const forest=Winter.createForest();
    const sky=root.querySelector('#sky'), fx=root.querySelector('#shine');
    const canvas=root.querySelector('#tree'), cpu=root.querySelector('#fallback');
    const art=Winter.stars(sky,fx);
    let gl, draw, w=0,h=0,px=1, useCPU=false, share=1, top=0,bottom=0;
    let cost=0, samples=0, target=1;
    function resize() {
      w=root.clientWidth; h=root.clientHeight;
      const safe=getComputedStyle(root.querySelector('#scene'));
      top=parseFloat(safe.paddingTop)||0;
      bottom=parseFloat(safe.paddingBottom)||0;
      const requested=Math.max(1.35,window.devicePixelRatio || 1);
      const density=Math.min(requested, 3.2, Math.sqrt(3500000/(w*h)));
      px=useCPU ? Math.min(2,density,Math.sqrt(1750000/(w*h))) : density;
      const surface=useCPU?cpu:canvas;
      surface.width=Math.round(w*px); surface.height=Math.round(h*px);
      art.resize(w,h,density);
      redraw();
    }
    function setRenderer(hardware) {
      useCPU=!hardware;
      if (hardware) {
        try { draw=Winter.gpu(gl,forest); }
        catch { useCPU=true; }
      }
      if (useCPU) draw=software(cpu,forest);
      canvas.hidden=useCPU;
      cpu.hidden=!useCPU;
      target=share=1;
      cost=samples=0;
      resize();
    }
    canvas.addEventListener('webglcontextlost', event=>{
      event.preventDefault();
      setRenderer(false);
    });
    canvas.addEventListener('webglcontextrestored',()=>setRenderer(true));
    try {
      gl=canvas.getContext('webgl',{alpha:true, depth:false, stencil:false, antialias:false, premultipliedAlpha:true});
    } catch { gl=null; }
    setRenderer(!!gl);
    return {
      resize,
      paint(time, motion, mode, reduced, wishes) {
        if (!w || !h) return;
        const view=Winter.camera(w,h,time,motion,mode==='cover',reduced,top,bottom);
        // Keep the needle layer crisp. Under load, thin the secondary
        // glows and snow first. No time cue or primary trajectory is skipped.
        view.detail=share;
        draw(view,px,useCPU ? share : .55+.45*share);
        art.paint(view,wishes);
        return view;
      },
      budget(delta) {
        // Only adjust point density. Canvas and glyphs stay at native resolution.
        if (delta<=0 || delta>500) return;
        // Fade detail in and out a few points at a time. A slow device can
        // recover during a long frame instead of ignoring every late sample.
        share+=clamp(delta/176)*(target-share);
        if(Math.abs(share-target)<.003) share=target;
        cost+=Math.min(95,delta);
        if (++samples<14) return;
        const avg=cost/samples;
        if (avg>33.5) target=Math.max(.47,target*.84);
        if (avg<21) target=Math.min(1,target+.09);
        samples=cost=0;
      }
    };
  }
  Object.assign(Winter,{renderer});
})();

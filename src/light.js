'use strict';
(() => {
  const { mix, ease, clamp } = Winter;

  // Reserve room for all three ellipses. Correct for the near side expanding
  // under perspective, using the same lens as the point shader below.
  function ringWidth(span, limit, radius) {
    const perspective=Math.sqrt(1-.0225*radius*radius);
    return Math.min(span, limit*Math.min(1,.73+.154*radius)*perspective/Math.max(.001,radius));
  }

  // Rear arcs pass behind the skirt of the tree, even with additive blending.
  function ringVisibility(v,x,depth) {
    const behind=(1-ease(-.19,.06,depth))*(1-ease(.32,.466,Math.abs(x-v.x)/v.span));
    return 1-.985*ease(.01,.12,v.grow*1.054)*behind;
  }

  // P-01 R-001 R-001.S01 R-001.A01
  function camera(w, h, t, motion, cover, reduced, top=0, bottom=0) {
    const portrait = w / h <= 1.08;
    const clock = cover ? 0 : reduced && t>0 ? 16.6 : t;
    // Cue times in seconds from the first sample of the trimmed AAC track.
    const beat = (at, tail = .24) => Math.exp(-Math.abs(clock - at) * (clock < at ? 50 : 1 / tail));
    const liftPulse = Math.max(...[2.25, 3.267, 4.284, 5.301, 6.319, 7.336,
      7.817, 8.323, 9.591, 10.227, 10.608, 11.375, 11.881, 12.417, 13.435,
      14.452, 15.7, 16.487].map(a => beat(a)));
    const show = ease(2.07,2.39,clock);
    const grow = ease(3.02,8.59,clock);
    const settle = ease(9.56,10.83,clock);
    const end = cover ? 0 : reduced ? +(t>=18.11) : ease(18.11,20.08,t);
    const move = reduced ? end : ease(18.11,19.45,t);
    const usable = Math.max(1,h-top-bottom);
    const compact = clamp((505-usable)/175);
    const rise = ease(2.25,8.6,clock);
    const landing = top + usable*.627;
    const base = top + usable*(.675-.075*compact);
    const full = Math.min(w*1.31,usable*(.524-.072*compact));
    // Keep the foot in frame while the camera follows the two lead stars,
    // then pull back and tilt down over the orbits after the summit flash.
    const near = ease(2.25,4.52,clock)*(1-ease(4.72,8.45,clock));
    const wide = settle*(1-ease(13.08,15.29,clock));
    const zoom = full*(.96+.22*rise+(portrait ? .365 : .90)*near-.18*settle-.102*wide);
    const scale = Math.min(zoom,usable*.641/(1.071*grow+.035));
    const span = Math.min(w*(.773+.106*rise+.058*near-.062*settle-.081*wide),scale*1.02);
    const y = mix(landing,base+usable*.054,ease(2.25,4.75,clock))-usable*(.054*settle+.042*wide);
    const dim = 1 - ease(16.7,20.9,clock)*.08;
    const ringBloom = ease(2.16,2.4,clock)*(1-ease(2.63,3.84,clock));
    const burst = ease(9.575,9.965,clock)*(1-ease(10.09,10.88,clock));
    const plume = ease(9.53,9.61,clock)*(1-ease(9.71,10.72,clock));
    const spin = (clock-10.03)*.126;
    const tilt = -.147+.405*ease(9.59,10.88,clock);
    const cloud = {
      leave:(clock-9.575)/.305, home:(clock-10.05)/.505,
      cx:Math.min(w*.468,usable*.866)/span,
      cy:usable*.274/scale, pivot:(y-top-.317*usable)/scale,
      spin, ct:Math.cos(tilt), st:Math.sin(tilt)
    };
    const view = {
      w, h, t, motion, cover, portrait, end, reduced, top, bottom, detail:1,
      textReach:Math.min(.36,.245*h/w), textTop:.75-.08*compact,
      x:w*(.5+(portrait ? 0 : .235*move)),
      y, scale, span, landing, cloud, burst, plume, wide,
      pitch:.095-.042*near+.065*settle,
      floorPitch:.071-(portrait ? .023 : .038)*near+.026*settle+.083*wide,
      yaw:motion*.312+1.18*rise+1.04*settle-.67,
      clock, show, grow, settle, dim, ringBloom, pulse:cover||reduced ? 0 : liftPulse,
      snow:ease(9.55,9.9,clock),
      flare:ease(8.41,9.56,clock)*(1-ease(9.61,10.09,clock)),
      crown:ease(8.40,8.93,clock),
      garland:ease(9.53,10.03,clock),
      reveal:cover ? 1 : reduced ? +(t>0)*(1-end) : ease(15.23,15.76,clock)*(1-ease(18.12,18.66,clock))
    };
    if (end) {
      const short=clamp((740-usable)/195);
      const small=portrait ? Math.min(w*.63,usable*(.306-.028*short)) : Math.min(w*.53,usable*.618);
      view.scale = mix(full,small,move);
      view.span = mix(span,portrait ? Math.min(small,w*.515) : Math.min(small,w*.442),move);
      view.y = mix(base,top+usable*(portrait ? .409-.032*short : .799),move);
      view.floorPitch = mix(view.floorPitch,portrait ? .104 : .102,move);
    }
    view.limit=.962*Math.min(view.x,w-view.x);
    view.project = (x, y, z, angle = view.yaw, ground=false) => {
      const c = Math.cos(angle), s = Math.sin(angle);
      const depth = z * c - x * s;
      const lens = 1 / (1 - depth * .15);
      const width = ground ? ringWidth(view.span,view.limit,Math.hypot(x,z)) : view.span;
      const pitch = ground ? view.floorPitch : view.pitch;
      return [view.x + (x*c+z*s)*width*lens, view.y + (pitch*depth-y)*view.scale*lens,depth,view.scale*lens];
    };
    return view;
  }

  // The same parametric motion is evaluated on the CPU when WebGL is unavailable.
  // Coordinates are in camera space before perspective division.
  function flying(out, v, x, y, z, stream, k) {
    const c=v.cloud, bias=stream[k+3], level=clamp(y);
    if(bias<0) {out[0]=x;out[1]=y;out[2]=z;return 0;}
    const take=clamp(c.leave - .29*(1-level) - .21*bias);
    const back=ease(0,1,c.home - .41*level - .211*bias);
    const amount=take*(2-take)*(1-back);
    const turn=c.spin*(1.43-.83*bias), ct=Math.cos(turn), st=Math.sin(turn);
    const a=stream[k]*ct-stream[k+1]*st;
    const b=stream[k]*st+stream[k+1]*ct;
    const tangent=1.01*amount*(1-amount)*(1-2*back);
    out[0]=mix(x,(a*c.ct+stream[k+2]*c.st)*c.cx,amount)-(y-.44)*tangent;
    out[1]=mix(y,b*c.cy+c.pivot,amount)+x*tangent;
    out[2]=mix(z,(stream[k+2]*c.ct-a*c.st)*.76,amount);
    return amount;
  }

  const vertex = `
    precision highp float;
    attribute vec4 place;
    attribute vec4 tint;
    attribute vec4 route;
    uniform vec4 flightTime;
    uniform vec3 cloud;
    uniform vec2 tilt;
    uniform vec2 viewport;
    uniform vec2 center;
    uniform vec3 caption;
    uniform vec2 turn;
    uniform float scale, span, limit, pitch, time, growth, pixel, energy, kind, flash, expansion;
    varying lowp vec3 ink;
    void main() {
      float seed = tint.w;
      vec3 p = place.xyz;
      float alpha = energy;
      float width = span;
      if (kind > 1.5) {
        p.xz *= expansion;
        float r = length(p.xz);
        width = min(span,limit * min(1.,.73+.154*r) * sqrt(1.-.0225*r*r) / max(.001,r));
        p.y += .007 * sin(p.x * 12. + time + p.z * 7.);
        p.y += flash * (.122+.054*cos(4.6*p.x+1.7*p.z+time*6.7)) * (.42+.58*seed);
      } else {
        float above = p.y - growth;
        if (above > .118) {
          gl_Position = vec4(-3.,-3.,0.,1.);
          gl_PointSize = 1.;
          ink = vec3(0.);
          return;
        }
        float assembling = smoothstep(-.16,.09,above);
        p.y -= assembling * (.079 + .022 * sin(6.28 * seed));
        if (assembling>.001) {
          float flight = assembling*(.31+.89*seed);
          p.xz = mat2(cos(flight),sin(flight),-sin(flight),cos(flight))*p.xz*(1.-.28*assembling);
        }
        alpha *= (1. - smoothstep(.0, .102, above)) * smoothstep(.0,.09,growth);
      }
      float depth = dot(p.zx, vec2(turn.x,-turn.y));
      float x = dot(p.xz, turn);
      float departed = 0.;
      if (kind<1.5 && flightTime.w>0. && route.w>=0.) {
        float bias = route.w;
        float level = clamp(p.y,0.,1.);
        float take = clamp(flightTime.x-.29*(1.-level)-.21*bias,0.,1.);
        float back = smoothstep(0.,1.,flightTime.y-.41*level-.211*bias);
        departed = take*(2.-take)*(1.-back);
        float turnZ = flightTime.z*(1.43-.83*bias);
        vec2 d = mat2(cos(turnZ),sin(turnZ),-sin(turnZ),cos(turnZ))*route.xy;
        float tangent = 1.01*departed*(1.-departed)*(1.-2.*back);
        vec2 bend = vec2(.44-p.y,x)*tangent;
        x = mix(x,(d.x*tilt.x+route.z*tilt.y)*cloud.x,departed)+bend.x;
        p.y = mix(p.y,d.y*cloud.y+cloud.z,departed)+bend.y;
        depth = mix(depth,(route.z*tilt.x-d.x*tilt.y)*.76,departed);
      }
      float k = 1. / (1. - depth * .15);
      vec2 screen = center + vec2(x*width, (pitch*depth-p.y)*scale)*k;
      gl_Position = vec4(screen / viewport * vec2(2.,-2.) + vec2(-1.,1.), 0., 1.);
      if (kind < 1.5) {
        float side = depth / max(.018, .445 * (1. - p.y));
        float facing = kind < .5 ? (.14 + .97 * smoothstep(-.23, .84, side)) :
            (.074 + smoothstep(-.1, .45, side));
        alpha *= mix(facing, .49+.36*depth, departed);
      } else {
        alpha *= .62 + .5 * smoothstep(-.6,.94,depth);
        float behind = (1.-smoothstep(-.19,.06,depth)) * (1.-smoothstep(.32,.466,abs(screen.x-center.x)/span));
        alpha *= 1.-.985*smoothstep(.01,.12,growth)*behind;
        float margin = 1. - smoothstep(caption.y, caption.y+.22, abs(screen.x / viewport.x - .5));
        alpha *= 1. - caption.x * .93 * margin * smoothstep(caption.z,caption.z+.093,screen.y / viewport.y);
      }
      float pulse = .5 + .5 * sin(67. * seed + time * (1.2 + 4.1 * seed));
      float twinkle = pulse * pulse;
      twinkle = twinkle * twinkle * twinkle;
      float flashiness = kind > 1.5 ? .66 : 1.15;
      float intensity = .74 + flashiness * twinkle;
      float size = place.w * (.87 + .35 * twinkle) * k * (1.+departed*.078);
      float projected = size * pow(scale / 510.,.68);
      float minimum = min(1.22, 1.46 / pixel);
      float css = max(minimum, projected);
      gl_PointSize = css * pixel;
      float correction = min(1., projected / css);
      vec3 rgb = tint.rgb;
      if(departed>0.) {
        float halo = smoothstep(.59,.77,seed);
        rgb = mix(rgb,rgb.r*vec3(1.36,.88,.43),departed*halo);
      }
      ink = rgb * (alpha * intensity * correction * correction);
    }`;
  const fragment = `
    precision mediump float;
    varying lowp vec3 ink;
    void main() {
      vec2 delta = gl_PointCoord - .5;
      float d = dot(delta, delta);
      float coverage = max(0., 1. - 3.98 * d);
      vec3 rgb = ink * coverage * coverage;
      gl_FragColor = vec4(rgb, .57 * max(max(rgb.r,rgb.g),rgb.b));
    }`;

  function layers(v) {
    const light = v.show * v.dim;
    const illuminated=.52+.63*v.garland+.35*v.burst+.29*v.wide;
    const clearing=1-.76*ease(3.8,5.45,v.clock)*(1-ease(9.78,10.71,v.clock));
    const floorLight = mix(.92,1.59,ease(.55,1.58,v.limit/v.span));
    return [
      [v.yaw, light * illuminated * 1.5 * (1 + .15 * v.pulse)],
      [v.yaw - v.motion * .146, light * (.41 + .59 * v.garland)],
      [v.motion*.38,light*clearing*(floorLight+.74*v.wide+4.31*v.ringBloom+v.pulse*.22)]
    ];
  }

  function gpu(gl, forest) {
    const makeShader = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    const program = gl.createProgram();
    gl.attachShader(program, makeShader(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, makeShader(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const names = 'viewport center caption turn scale span limit pitch time growth pixel energy kind flash expansion flightTime cloud tilt'.split(' ');
    const u = {};
    for (const n of names) u[n] = gl.getUniformLocation(program, n);
    const pos = gl.getAttribLocation(program, 'place'), tint = gl.getAttribLocation(program, 'tint');
    const route=gl.getAttribLocation(program,'route');
    gl.enableVertexAttribArray(pos);
    gl.enableVertexAttribArray(tint);
    const upload = data => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return buffer;
    };
    const buffers=forest.map(upload);
    const paths=forest.slice(0,2).map(points=>upload(Winter.flights(points)));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.clearColor(0,0,0,0);
    return function paint(v, px, quality) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!v.show) return;
      gl.uniform2f(u.viewport, v.w, v.h);
      gl.uniform2f(u.center, v.x, v.y);
      gl.uniform1f(u.scale, v.scale);
      gl.uniform1f(u.span, v.span);
      gl.uniform1f(u.limit, v.limit);
      gl.uniform1f(u.time, v.motion);
      const c=v.cloud;
      gl.uniform4f(u.flightTime,c.leave,c.home,c.spin,v.burst);
      gl.uniform3f(u.cloud,c.cx,c.cy,c.pivot);
      gl.uniform2f(u.tilt,c.ct,c.st);
      gl.uniform3f(u.caption, v.reveal, v.textReach, v.textTop);
      gl.uniform1f(u.growth, v.grow * 1.054);
      gl.uniform1f(u.pixel, px);
      gl.uniform1f(u.flash, v.ringBloom);
      gl.uniform1f(u.expansion, mix(.03, 1, ease(2.16,2.65,v.clock)));
      layers(v).forEach(([angle, brightness], i) => {
        gl.uniform1f(u.pitch, i===2 ? v.floorPitch : v.pitch);
        if (i<2) {
          gl.enableVertexAttribArray(route);
          gl.bindBuffer(gl.ARRAY_BUFFER,paths[i]);
          gl.vertexAttribPointer(route,4,gl.FLOAT,false,16,0);
        } else gl.disableVertexAttribArray(route);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[i]);
        gl.vertexAttribPointer(pos, 4, gl.FLOAT, false, 32, 0);
        gl.vertexAttribPointer(tint, 4, gl.FLOAT, false, 32, 16);
        gl.uniform2f(u.turn, Math.cos(angle), Math.sin(angle));
        gl.uniform1f(u.kind, i);
        const share = i === 1 ? Math.sqrt(quality) : quality;
        gl.uniform1f(u.energy, brightness * Math.pow(1 / share, .72));
        gl.drawArrays(gl.POINTS, 0, Math.floor(forest[i].length / 8 * share));
      });
    };
  }
  Object.assign(Winter, { camera, gpu, layers, flying, ringWidth, ringVisibility });
})();

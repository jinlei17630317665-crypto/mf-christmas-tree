'use strict';
(() => {
  const { mix, ease, clamp } = Winter;

  // P-01 R-001 R-001.S01 R-001.A01
  function camera(w, h, t, motion, cover, reduced) {
    const portrait = w / h <= 1.08;
    const clock = cover || reduced ? 15 : t;
    // Cue times in seconds from the first sample of the trimmed AAC track.
    const beat = (at, tail = .24) => Math.exp(-Math.abs(clock - at) * (clock < at ? 50 : 1 / tail));
    const liftPulse = Math.max(...[2.25, 3.267, 4.284, 5.301, 6.319, 7.336,
      7.817, 8.323, 9.591, 10.227, 10.608, 11.375, 11.881, 12.417, 13.435,
      14.452, 15.7, 16.487].map(a => beat(a)));
    const show = ease(2.05, 2.56, clock);
    const grow = ease(3.05, 9.05, clock);
    const settle = ease(8.95, 11.88, clock);
    const end = cover ? 0 : reduced ? +(t >= 18.11) : ease(18.11, 20.08, t);
    const intro = cover ? 1 : 1 - ease(0, .42, t);
    const compact = clamp((448 - h)/131);
    const wide = Math.min(w * 1.069, h * (cover ? .501 - .085*compact : .56 - .047*compact));
    const normalY = h * (cover ? .653 - .098*compact : .721 - .059*compact);
    const scale = mix(Math.min(h, w * 1.14) * (1.14 + .44 * grow), wide, settle);
    const dim = 1 - ease(16.7, 20.9, clock) * .08;
    const ringBloom = ease(2.15, 2.59, clock) * (1 - ease(2.72, 4.63, clock));
    const view = {
      w, h, t, motion, cover, portrait, end, reduced,
      textReach: Math.min(.36,.245*h/w), textTop: .695 - .115*compact,
      x: w * (.5 + (portrait ? 0 : .235 * end)),
      y: mix(h * (.635 - .29 * Math.sqrt(grow)) + grow * scale, normalY, settle),
      scale,
      pitch: mix(.105, .277, settle),
      yaw: motion * .088 + (1 - settle) * -.62 * (1 - grow),
      clock, show, grow, settle, dim, ringBloom, intro, pulse: cover || reduced ? 0 : liftPulse,
      snow: ease(9.52, 10.72, clock),
      flare: ease(8.56, 9.591, clock) * (1 - ease(9.62, 10.93, clock)),
      crown: ease(8.35, 9.56, clock),
      garland: ease(8.78, 10.75, clock),
      reveal: cover || reduced ? 1 - end : ease(13.28, 14.38, clock) * (1 - ease(18.12, 18.66, clock))
    };
    if (!cover && !reduced && intro > 0) {
      view.scale = Math.min(w * 1.069, h * (.501 - .085*compact)) * (1 + .22 * (1 - intro));
      view.y = h * (.653 - .098*compact - (1 - intro) * .048);
      view.yaw = motion * .088;
      view.pitch = .277;
      view.grow = view.settle = view.garland = 1;
      view.snow = intro;
      view.crown = view.show = intro;
    }
    if (end) {
      view.scale = mix(wide, portrait ? Math.min(w * .58, h * .318) : Math.min(w * .54, h * .635), end);
      view.y = mix(normalY, h * (portrait ? .416 : .826), end);
      view.pitch = mix(.277, .213, end);
    }
    view.project = (x, y, z, angle = view.yaw) => {
      const c = Math.cos(angle), s = Math.sin(angle);
      const depth = z * c - x * s;
      const k = view.scale / (1 - depth * .15);
      return [view.x + (x * c + z * s) * k, view.y + (view.pitch * depth - y) * k, depth, k];
    };
    return view;
  }

  const vertex = `
    precision highp float;
    attribute vec4 place;
    attribute vec4 tint;
    uniform vec2 viewport;
    uniform vec2 center;
    uniform vec3 caption;
    uniform vec2 turn;
    uniform float scale, pitch, time, growth, pixel, energy, kind, flash, expansion;
    varying lowp vec3 ink;
    void main() {
      float seed = tint.w;
      vec3 p = place.xyz;
      float alpha = energy;
      if (kind > 1.5) {
        p.xz *= expansion;
        p.y += .007 * sin(p.x * 12. + time + p.z * 7.);
        p.y += flash * (.05 + .05 * cos(14. * p.x + 4. * p.z + time)) * seed;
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
        p.xz *= 1.0 + .38 * assembling;
        alpha *= (1. - smoothstep(.0, .102, above)) * smoothstep(.0,.09,growth);
      }
      float depth = dot(p.zx, vec2(turn.x,-turn.y));
      float x = dot(p.xz, turn);
      float k = 1. / (1. - depth * .15);
      vec2 screen = center + vec2(x, pitch * depth - p.y) * (k * scale);
      gl_Position = vec4(screen / viewport * vec2(2.,-2.) + vec2(-1.,1.), 0., 1.);
      if (kind < 1.5) {
        float side = depth / max(.018, .445 * (1. - p.y));
        alpha *= kind < .5 ? (.14 + .97 * smoothstep(-.23, .84, side)) :
            (.074 + smoothstep(-.1, .45, side));
      } else {
        alpha *= .62 + .5 * smoothstep(-.6,.94,depth);
        float margin = 1. - smoothstep(caption.y, caption.y+.22, abs(screen.x / viewport.x - .5));
        alpha *= 1. - caption.x * .93 * margin * smoothstep(caption.z,caption.z+.093,screen.y / viewport.y);
      }
      float pulse = .5 + .5 * sin(67. * seed + time * (1.2 + 4.1 * seed));
      float twinkle = pulse * pulse;
      twinkle = twinkle * twinkle * twinkle;
      float flashiness = kind > 1.5 ? .66 : 1.15;
      float intensity = .74 + flashiness * twinkle;
      float size = place.w * (.87 + .35 * twinkle) * k;
      float projected = size * pow(scale / 510.,.68);
      float minimum = min(1.22, 1.46 / pixel);
      float css = max(minimum, projected);
      gl_PointSize = css * pixel;
      float correction = min(1., projected / css);
      ink = tint.rgb * (alpha * intensity * correction * correction);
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
    const illuminated = .57 + .43 * v.garland;
    return [
      [v.yaw, light * illuminated * 1.5 * (1 + .15 * v.pulse)],
      [v.yaw - v.motion * .109, light * (.41 + .59 * v.garland)],
      [v.motion * .086, light * (1.78 + 3.25 * v.ringBloom + v.pulse * .38)]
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
    const names = 'viewport center caption turn scale pitch time growth pixel energy kind flash expansion'.split(' ');
    const u = {};
    for (const n of names) u[n] = gl.getUniformLocation(program, n);
    const pos = gl.getAttribLocation(program, 'place'), tint = gl.getAttribLocation(program, 'tint');
    gl.enableVertexAttribArray(pos);
    gl.enableVertexAttribArray(tint);
    const buffers = forest.map(data => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return buffer;
    });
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
      gl.uniform1f(u.pitch, v.pitch);
      gl.uniform1f(u.time, v.motion);
      gl.uniform3f(u.caption, v.reveal, v.textReach, v.textTop);
      gl.uniform1f(u.growth, v.grow * 1.054);
      gl.uniform1f(u.pixel, px);
      gl.uniform1f(u.flash, v.ringBloom);
      gl.uniform1f(u.expansion, mix(.03, 1, ease(2.11, 3.02, v.clock)) * (1-v.intro) + v.intro);
      layers(v).forEach(([angle, brightness], i) => {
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
  Object.assign(Winter, { camera, gpu, layers });
})();

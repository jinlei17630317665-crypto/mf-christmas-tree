'use strict';
(() => {
  const el = id => document.getElementById(id);
  const card=el('card'), music=el('music'), start=el('start'), sound=el('sound');
  const controls=el('playback'), greeting=el('greeting'), photo=el('keepsake');
  const album=el('album'), again=el('again'), replay=el('replay');
  const mount=photo.querySelector('.photo'), bow=photo.querySelector('.bow');
  const buffering=el('buffering');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const animate=el('animate');
  let fullMotion=false;
  const still=()=>reduced.matches && !fullMotion;
  const duration=18.11, endFrame=20.08;
  let mode='cover', muted=false, audioFailed=false, autoResume=false;
  let elapsed=0, motion=0, last=0, quietSince=0, session=0;
  let pending=0, noticeTimer=0, albumOpen=true, photoLayout='';
  let sparks=[];
  const renderer=Winter.renderer(card,schedule);

  function schedule() {
    if (!pending && !document.hidden) pending=requestAnimationFrame(frame);
  }
  function accessible(button,name) {
    button.title=name;
    button.setAttribute('aria-label',name);
  }
  function announce(text) {
    clearTimeout(noticeTimer);
    el('notice').textContent=text;
    if (text) noticeTimer=setTimeout(()=>announce(''),3400);
  }

  function sync() {
    const paused=mode==='paused', ended=mode==='ended';
    card.dataset.mode=mode;
    if (mode!=='playing' || audioFailed) buffering.hidden=true;
    start.hidden=mode!=='cover';
    animate.hidden=mode!=='cover'||!reduced.matches;
    if (!start.hidden) start.querySelector('span').textContent=reduced.matches?'静态开启':'开启贺卡';
    controls.hidden=mode==='cover'||ended;
    sound.hidden=ended;
    again.hidden=!ended||albumOpen;
    album.hidden=!ended;
    accessible(controls,paused?'继续播放':'暂停');
    accessible(album,albumOpen?'收起合照':'查看合照');
    accessible(sound,audioFailed?'重试音乐':muted?'开启声音':'静音');
    sound.setAttribute('aria-pressed',String(muted||audioFailed));
    el('silent').toggleAttribute('hidden',!muted&&!audioFailed);
    el('waves').toggleAttribute('hidden',muted||audioFailed);
    el('play-icon').toggleAttribute('hidden',!paused);
    el('pause-icon').toggleAttribute('hidden',paused);
    el('wish').textContent=mode==='cover'?'MF，圣诞快乐':'愿你圣诞快乐，星河长明';
    schedule();
  }

  function captions(v) {
    const title=v.reveal;
    greeting.hidden=title<=.001;
    if (!greeting.hidden) {
      greeting.style.opacity=String(title);
      const lift=still() ? 0 : (1-title)*13;
      greeting.style.transform=v.cover?'':'translateY('+lift+'px)';
      greeting.style.clipPath=title===1?'none':'inset(0 0 '+(100-title*100)+'% 0)';
    }
    // Move the tree out of the way before the portrait fades in, in both directions.
    const show=v.reduced ? v.end : Winter.ease(19.45,20.08,v.t);
    photo.hidden=show<=.002;
    if (photo.hidden) {
      photoLayout='';
      return;
    }
    photo.style.opacity=String(show);
    const layout=[v.w,v.h,v.y,v.scale].join('/');
    if (layout===photoLayout) return;
    photoLayout=layout;
    mount.style.maxWidth='';
    if (v.portrait) {
      const ground=v.project(0,-.04,1.62,0,true)[1];
      const overlap=ground+10-bow.getBoundingClientRect().top;
      // Shrink the frame proportionally, never crop the picture.
      if (overlap>0) mount.style.maxWidth=Math.max(80,mount.offsetWidth-overlap*1.2)+'px';
    }
  }

  // P-01 R-002 R-002.S01
  // A small copy travels in the page. Never replace it with a pending request.
  let photoState='idle';
  function preparePhoto(retry=false) {
    if (photoState!=='idle' && !(retry && photoState==='failed')) return;
    const preview=mount.querySelector('img');
    if (!preview.dataset.full) return;
    photoState='loading';
    const full=preview.cloneNode(false);
    full.removeAttribute('data-full');
    full.fetchPriority='low';
    full.onload=async()=>{
      try {
        if (full.decode) await full.decode();
        if (!full.naturalWidth) throw new Error('Image unavailable');
        preview.replaceWith(full);
        photoState='ready';
        photoLayout='';
        schedule();
      } catch { photoState='failed'; }
    };
    full.onerror=()=>{photoState='failed';};
    full.src=preview.dataset.full;
  }
  window.addEventListener('online',()=>{
    if (photoState==='failed') preparePhoto(true);
  });
  function checkBuffer() {
    if (photoState!=='idle') return;
    const ready=music.buffered;
    const end=ready.length ? ready.end(ready.length-1) : 0;
    // Give the first few seconds of audio priority on a constrained link.
    if (end>=duration-.12 || end-music.currentTime>=7 || music.currentTime>=13) preparePhoto();
  }
  music.addEventListener('progress',checkBuffer);
  music.addEventListener('timeupdate',checkBuffer);

  // P-01 R-003 R-003.A01
  const primary=music.getAttribute('src'), alternate=music.dataset.alternate;
  let spare=null, usingSpare=false, broken=false, needsTap=false;
  let recoverySession=-1;
  let restarting=false, retriedStart=false, ignorePauseUntil=0;
  const enableAudio=el('enable-audio'), watchMuted=el('watch-muted'), status=el('music-state');

  function waiting(visible,actions=false) {
    buffering.hidden=!visible;
    if (!visible) return;
    buffering.classList.toggle('opening',elapsed===0);
    buffering.classList.toggle('action',actions);
    status.hidden=needsTap;
    enableAudio.hidden=!needsTap;
    watchMuted.hidden=!actions;
  }
  function askToPlay() {
    // A browser may require a fresh user gesture. Hold the actual frame.
    pause();
    autoResume=false;
    needsTap=true;
    waiting(true,true);
  }
  function withoutAudio(manual=false) {
    if (mode!=='playing'||audioFailed) return;
    session++;
    needsTap=restarting=false;
    audioFailed=true;
    music.pause();
    preparePhoto();
    if (manual) music.muted=true;
    else announce('音乐暂时无法播放，轻触声音图标重试');
    sync();
  }

  // Some mobile connections stall on byte ranges. Fetch the other encoding
  // as one ordinary response and reuse the same player, controls and clock.
  function downloadSpare() {
    if (!spare) {
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),14000);
      spare=fetch(alternate,{signal:controller.signal})
        .then(async res=>{
          if (!res.ok) return null;
          const data=await res.blob();
          if (!data.size || data.type.startsWith('text/')) return null;
          return data;
        })
        .catch(()=>null)
        .finally(()=>clearTimeout(timer));
    }
    return spare;
  }
  function recover(failed) {
    if (mode!=='playing'||audioFailed) return;
    if (failed) broken=true;
    if (usingSpare || !alternate) {
      if (failed) withoutAudio();
      return;
    }
    const token=session;
    if (!failed && recoverySession===token) return;
    recoverySession=token;
    const at=elapsed;
    downloadSpare().then(data=>{
      // A pause, replay or a recovered primary stream wins over a late reply.
      if (token!==session || mode!=='playing' || audioFailed) return;
      if (!broken && (elapsed>at || (music.currentTime>at && (!restarting || backAtStart())))) return;
      if (!data) {
        if (broken) withoutAudio();
        return;
      }
      usingSpare=true;
      music.src=URL.createObjectURL(data);
      if (elapsed>0) music.currentTime=elapsed;
      playTrack();
    });
  }

  function backAtStart() {
    const time=music.currentTime;
    return !music.seeking && !music.ended && time>0 && time<duration-1;
  }
  function playTrack() {
    const token=++session;
    broken=needsTap=false;
    waiting(false);
    quietSince=performance.now();
    music.muted=muted;
    const rejected=error=>{
      if (token!==session || mode!=='playing') return;
      if (error.name==='NotAllowedError') askToPlay();
      else recover(true);
    };
    try {
      // This call stays in the user's tap, including resume and replay.
      const result=music.play();
      if (result) result.catch(rejected);
    } catch (e) { rejected(e); }
  }
  function checkWait(wait) {
    if (wait>660 && (buffering.hidden || (wait>2600 && watchMuted.hidden))) waiting(true,wait>2600);
    // A finished player can still report a full buffer while play() is pending.
    // Give it one local retry, without downloading anything or dropping a tap.
    if (restarting && wait>800 && !retriedStart && !broken && music.paused && !music.seeking && music.readyState>=2) {
      retriedStart=true;
      playTrack();
      return;
    }
    if (wait>(restarting?1700:music.readyState===0?2800:5100)) recover(false);
    if (wait>20000 && mode==='playing' && !audioFailed) askToPlay();
  }
  function resetAudio() {
    if (usingSpare) {
      const url=music.src;
      music.src=primary;
      URL.revokeObjectURL(url);
    }
    usingSpare=false;
    spare=null;
    music.load();
    if (elapsed>0) music.currentTime=elapsed;
  }
  sound.addEventListener('click',()=>{
    if (audioFailed) {
      announce('');
      audioFailed=muted=false;
      resetAudio();
      if (mode==='playing') playTrack();
    } else {
      muted=!muted;
      music.muted=muted;
    }
    sync();
    if (needsTap) waiting(true,true);
  });
  enableAudio.addEventListener('click',()=>{ if (needsTap) resume(); });
  watchMuted.addEventListener('click',()=>{
    if (needsTap) { mode='playing'; last=0; }
    muted=true;
    withoutAudio(true);
  });

  // P-01 R-001 R-001.A01
  // P-01 R-003 R-003.A03
  function open() {
    if (mode!=='cover' && mode!=='ended') return;
    const replaying=mode==='ended';
    const watchSilently=replaying && audioFailed && muted;
    const keyboard=document.activeElement===animate || document.activeElement===start || document.activeElement===replay || document.activeElement===again;
    session++;
    announce('');
    elapsed=0;
    restarting=replaying && !watchSilently;
    retriedStart=autoResume=needsTap=false;
    if (!watchSilently && (music.error || audioFailed)) resetAudio();
    audioFailed=watchSilently;
    albumOpen=true;
    photo.hidden=greeting.hidden=true;
    photoLayout='';
    motion=0;
    last=0;
    sparks=[];
    mode='playing';
    el('scene').setAttribute('aria-label','蓝、粉、金三颗流星点亮粉红色的圣诞树，树尖的星光组成 MF。轻触星空，指尖会亮起一颗金色五角星。');
    if (!watchSilently) {
      // Reuse the buffered element. If it cannot seek yet, play() on a
      // finished track can perform the rewind itself in the same gesture.
      if (music.currentTime>0 || music.ended) {
        try { music.currentTime=0; } catch { /* Native replay below. */ }
      }
      playTrack();
    }
    sync();
    if (keyboard) controls.focus({preventScroll:true});
  }
  animate.addEventListener('click',()=>{ fullMotion=true; open(); });
  start.addEventListener('click',open);
  for (const button of [replay,again]) {
    // Some touch hosts deliver touchend but omit the subsequent click.
    // Keep the click path for mouse, keyboard and assistive activation.
    function replayFromButton(event) {
      if (mode!=='ended') return;
      // The small replay and pause icons occupy the same place. Only shield
      // that position from the second tap, never a keyboard pause.
      if (button===again && (event.type==='touchend' || event.detail>0)) {
        ignorePauseUntil=performance.now()+360;
      }
      open();
    }
    button.addEventListener('click',replayFromButton);
    let finger=null;
    button.addEventListener('touchstart',e=>{
      finger=e.touches.length===1 ? e.touches[0] : null;
    },{passive:true});
    button.addEventListener('touchcancel',()=>{finger=null;});
    button.addEventListener('touchend',e=>{
      const startTouch=finger, endTouch=e.changedTouches[0];
      finger=null;
      if (!startTouch || !endTouch || e.touches.length || mode!=='ended' ||
          startTouch.identifier!==endTouch.identifier ||
          Math.hypot(endTouch.clientX-startTouch.clientX,endTouch.clientY-startTouch.clientY)>14) return;
      if (e.cancelable) e.preventDefault();
      replayFromButton(e);
    },{passive:false});
  }

  // P-01 R-003 R-003.A02
  function pause() {
    if (mode!=='playing') return;
    session++;
    mode='paused';
    if (!audioFailed && !restarting && music.currentTime>0) elapsed=music.currentTime;
    music.pause();
    sparks=[];
    sync();
  }
  function resume() {
    if (mode!=='paused') return;
    last=0;
    mode='playing';
    if (!audioFailed) playTrack();
    sync();
  }
  controls.addEventListener('click',e=>{
    if (mode==='playing' && e.detail>0 && performance.now()<ignorePauseUntil) return;
    autoResume=false;
    if (mode==='paused') resume(); else pause();
  });
  function end() {
    if (mode!=='playing') return;
    session++;
    mode='ended';
    preparePhoto(true);
    elapsed=duration;
    music.pause();
    announce('');
    sync();
  }
  music.addEventListener('ended',()=>{
    // A queued event from the previous run must not end the new run.
    if (!restarting && !audioFailed && music.ended) end();
  });
  music.addEventListener('error',()=>{ if (music.error) recover(true); });
  // Respect operating-system interruptions and Bluetooth transport controls.
  music.addEventListener('pause',()=>{
    if (mode==='playing' && !audioFailed && !restarting && !broken && !music.error && music.paused && !music.ended && !document.hidden) pause();
  });
  album.addEventListener('click',()=>{
    albumOpen=!albumOpen;
    if (still()) elapsed=albumOpen?endFrame:duration-.01;
    sync();
  });

  // P-01 R-002 R-002.A01
  // Measure only on a tap. Keep the star clear of foreground text, photos and controls.
  function tapPosition(event,box) {
    const safe=getComputedStyle(el('scene'));
    const radius=Winter.tapRadius(box.width,box.height)*1.28;
    const left=box.left+radius, right=box.right-radius;
    const top=box.top+radius+parseFloat(safe.paddingTop);
    const bottom=box.bottom-radius-parseFloat(safe.paddingBottom);
    const x=Math.max(left,Math.min(right,event.clientX));
    const y=Math.max(top,Math.min(bottom,event.clientY));
    const regions=[];
    for (const node of card.querySelectorAll('button, h1, h2, p, .photo, .bow')) {
      for (const rect of node.getClientRects()) {
        if (rect.width && rect.height) regions.push({
          left:rect.left-radius,right:rect.right+radius,
          top:rect.top-radius,bottom:rect.bottom+radius
        });
      }
    }
    const free=(a,b)=>!regions.some(r=>a>r.left&&a<r.right&&b>r.top&&b<r.bottom);
    let px=x, py=y;
    if (!free(x,y)) {
      // The closest clear spot lies on a padded edge or at their intersection.
      const xs=[x], ys=[y];
      for (const r of regions) {
        xs.push(r.left,r.right);
        ys.push(r.top,r.bottom);
      }
      let nearest=Infinity;
      for (const a of xs) for (const b of ys) {
        if (a<left || a>right || b<top || b>bottom) continue;
        const distance=(x-a)**2+(y-b)**2;
        if (distance<nearest && free(a,b)) {
          px=a; py=b; nearest=distance;
        }
      }
    }
    return {x:(px-box.left)/box.width,y:(py-box.top)/box.height};
  }
  card.addEventListener('pointerdown',event=>{
    if (event.target.closest('button')||event.button!==0||mode==='cover'||mode==='paused') return;
    const box=card.getBoundingClientRect();
    const {x,y}=tapPosition(event,box);
    // Re-light a single star when the same spot is tapped repeatedly.
    sparks=sparks.filter(s=>Math.hypot((s.x-x)*box.width,(s.y-y)*box.height)>18);
    sparks.push({x,y,born:performance.now(),age:0});
    if (sparks.length>5) sparks.shift();
    schedule();
  });
  window.addEventListener('keydown', event=>{
    if (event.ctrlKey||event.metaKey||event.altKey||event.repeat) return;
    if (event.key===' '&&!event.target.closest('button')) {
      event.preventDefault();
      if (mode==='cover'||mode==='ended') open();
      else controls.click();
    }
    if (event.key.toLowerCase()==='m'&&!sound.hidden) sound.click();
    if (event.key==='Escape'&&mode==='ended'&&albumOpen) album.click();
  });
  function sleep() {
    if (mode==='playing') { autoResume=true; pause(); }
    if (pending) cancelAnimationFrame(pending);
    pending=0;
    last=0;
    sparks=[];
  }
  function wake() {
    if (document.hidden) return;
    if (autoResume) { autoResume=false; resume(); }
    schedule();
  }
  document.addEventListener('visibilitychange',()=>document.hidden?sleep():wake());
  window.addEventListener('pagehide',sleep);
  window.addEventListener('pageshow',wake);
  checkBuffer();
  window.addEventListener('resize',renderer.resize);
  if (window.ResizeObserver) new ResizeObserver(renderer.resize).observe(card);
  if (reduced.addEventListener) reduced.addEventListener('change',()=>{fullMotion=false;sync()});

  function frame(now) {
    pending=0;
    if (document.hidden) return;
    const ms=last?Math.max(0,now-last):0;
    const dt=Math.min(.15,ms/1000);
    const running=mode==='playing';
    if (!running && mode!=='paused' && ms>0 && ms<30 && !still()) {
      schedule();
      return;
    }
    last=now;
    if (running) {
      if (!audioFailed) {
        // The media clock drives cues even when a device drops a frame.
        const time=music.currentTime;
        // Seeking is asynchronous. Do not import the previous end time into
        // a new, monotonically advancing timeline before the rewind lands.
        if (restarting && backAtStart()) restarting=false;
        if (!restarting && time>elapsed) {
          elapsed=time;
          quietSince=now;
          if (!buffering.hidden) buffering.hidden=true;
        } else if (restarting || !music.ended) {
          checkWait(now-quietSince);
        }
      } else elapsed+=ms/1000;
      if (elapsed>=duration && (audioFailed||music.ended)) end();
      if (!still()) motion=elapsed;
      if (!still() && elapsed>3) renderer.budget(ms);
    } else if (mode!=='paused') {
      if (!still()) motion+=dt;
      if (mode==='ended') {
        const target=albumOpen?endFrame:duration-.01;
        elapsed=still()?target:albumOpen?Math.min(target,elapsed+dt):Math.max(target,elapsed-dt*2);
      }
    }
    sparks=sparks.filter(s=>{
      s.age=Math.max(0,(now-s.born)*.001);
      return s.age<Winter.tapDuration;
    });
    const v=renderer.paint(elapsed,motion,mode,still(),sparks);
    if (v) captions(v);
    if (running || sparks.length || (!still() && mode!=='paused')) schedule();
  }
  start.disabled=false;
  sync();
})();

(()=>{
 const svg=(body)=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${body}</svg>`;
 const play=svg('<path fill="currentColor" stroke="none" d="M8 4l12 8-12 8z"/>'),pause=svg('<path d="M8 5v14M16 5v14" stroke-width="4"/>'),sound=svg('<path d="M3 9h4l5-4v14l-5-4H3zM16 8c3 2 3 6 0 8M19 4c6 4 6 12 0 16"/>'),mute=svg('<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6l-6 6"/>'),full=svg('<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>');
 const time=t=>Number.isFinite(t)?`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`:'0:00';
 function init(){
  if(!document.getElementById('vf-thumbnail-styles')){const css=document.createElement('link');css.id='vf-thumbnail-styles';css.rel='stylesheet';css.href='/splash/video-covers-20261028/player.css';document.head.append(css);}

  document.querySelectorAll('video').forEach(video=>{
   if(video.closest('x-dc')&&!video.hasAttribute('data-dc-tpl'))return;
   if(video.closest('.cp-player'))return;
   const wrap=document.createElement('div');wrap.className='cp-player cp-thumbnail';wrap.setAttribute('role','group');wrap.setAttribute('aria-label',video.getAttribute('aria-label')+' player');
   const designed=video.hasAttribute('data-designed-cover');const customCase=!designed&&/^04 /.test(video.getAttribute('aria-label')||'');if(video.hasAttribute('data-baked-cover'))wrap.classList.add('cp-baked-plate');
   const screen=document.createElement('div');screen.className='cp-screen';video.before(wrap);wrap.append(screen);screen.append(video);
   const big=document.createElement('button');big.type='button';big.className='cp-big-play';big.setAttribute('aria-label','Play video');big.innerHTML=play;screen.append(big);
   if(customCase){const plate=document.createElement('div');plate.className='cp-start-plate';const over=document.createElement('span');over.className='cp-plate-eyebrow';over.textContent='CHAINPASS CASE STUDY';const title=document.createElement('span');title.className='cp-plate-title';title.textContent='Every V.A.I. Compliant with your platform.';plate.append(over,title);screen.append(plate);}
   const poster=document.createElement('img');poster.className='cp-poster-cover';poster.src=video.poster;poster.alt='';poster.setAttribute('aria-hidden','true');screen.insertBefore(poster,big);
   video.addEventListener('play',()=>wrap.classList.remove('cp-thumbnail'));
   video.addEventListener('ended',()=>wrap.classList.add('cp-thumbnail'));

   const bar=document.createElement('div');bar.className='cp-control-bar';bar.innerHTML=`<input class="cp-seek" type="range" min="0" max="100" step="0.1" value="0" aria-label="Video progress"><div class="cp-control-row"><button type="button" class="cp-toggle" aria-label="Play">${play}</button><span class="cp-time" aria-live="off">0:00 / 0:00</span><span class="cp-control-spacer"></span><button type="button" class="cp-mute" aria-label="Mute">${sound}</button><input class="cp-volume" type="range" min="0" max="1" step="0.05" value="1" aria-label="Volume"><select class="cp-speed" aria-label="Playback speed"><option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select><button type="button" class="cp-fullscreen" aria-label="Enter fullscreen">${full}</button></div>`;wrap.append(bar);
   const toggle=bar.querySelector('.cp-toggle'),seek=bar.querySelector('.cp-seek'),clock=bar.querySelector('.cp-time'),volume=bar.querySelector('.cp-volume'),muter=bar.querySelector('.cp-mute'),speed=bar.querySelector('.cp-speed'),fullscreen=bar.querySelector('.cp-fullscreen');
   function update(){
    const paused=video.paused||video.ended;big.hidden=!paused;big.setAttribute('aria-label',(video.ended||(Number.isFinite(video.duration)&&video.currentTime>=video.duration-.05))?'Replay video':'Play video');toggle.innerHTML=paused?play:pause;toggle.setAttribute('aria-label',paused?'Play':'Pause');clock.textContent=`${time(video.currentTime)} / ${time(video.duration)}`;
    const ratio=video.duration?video.currentTime/video.duration*100:0;seek.value=ratio;seek.style.setProperty('--progress',ratio+'%');seek.setAttribute('aria-valuetext',`${time(video.currentTime)} of ${time(video.duration)}`);muter.innerHTML=video.muted||video.volume===0?mute:sound;muter.setAttribute('aria-label',video.muted?'Unmute':'Mute');
   }
   function togglePlay(){if(video.paused||video.ended){if(video.ended||(Number.isFinite(video.duration)&&video.currentTime>=video.duration-.05))video.currentTime=0;video.play().catch(()=>{video.controls=true;wrap.classList.add('cp-native-fallback')})}else video.pause();}
   big.addEventListener('click',togglePlay);toggle.addEventListener('click',togglePlay);video.addEventListener('click',togglePlay);
   ['play','pause','ended','timeupdate','loadedmetadata','durationchange','volumechange'].forEach(e=>video.addEventListener(e,update));
   seek.addEventListener('input',()=>{if(Number.isFinite(video.duration))video.currentTime=Number(seek.value)/100*video.duration;update()});
   volume.addEventListener('input',()=>{video.volume=Number(volume.value);video.muted=video.volume===0;update()});muter.addEventListener('click',()=>{video.muted=!video.muted;update()});speed.addEventListener('change',()=>video.playbackRate=Number(speed.value));
   fullscreen.addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();else if(wrap.requestFullscreen)wrap.requestFullscreen().catch(()=>{});else if(video.webkitEnterFullscreen)video.webkitEnterFullscreen()});
   document.addEventListener('fullscreenchange',()=>fullscreen.setAttribute('aria-label',document.fullscreenElement===wrap?'Exit fullscreen':'Enter fullscreen'));
   // Native media controls remain available if this enhancement cannot initialize.
   video.controls=false;video.preload='metadata';update();
  });
 }
 init();setInterval(init,500);new MutationObserver(init).observe(document.documentElement,{childList:true,subtree:true});
})();

(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const modes = ['owls','larks','blitz'];
  const settings = {
    owls: {
      tip:'Напишите 6 ответов. Постарайтесь совпасть с другими!',
      end:'За каждый ответ, который есть ещё у кого-то, — 1 очко.',
      icon:'owl', label:'Совы'
    },
    larks: {
      tip:'Напишите 6 ответов, до которых никто другой не додумается!',
      end:'За каждый ответ, который есть только у вас, — 1 очко.',
      icon:'lark', label:'Жаворонки'
    },
    blitz: {
      tip:'По одному ответу на каждую тему. Старайтесь совпасть!',
      end:'За каждое совпадение в той же строке — 1 очко.',
      icon:'bolt', label:'Блиц'
    }
  };
  const key = 'sovpadeniya.host.v1';
  const MIN = 15, MAX = 300;
  const tabs = Array.from(document.querySelectorAll('[data-deck]'));
  const dialogs = [$('rules'), $('confirm')];
  let interval, audio, lock, lastSecond, pending, lastRender = '';
  let wakePending = false;
  const inRound = () => game.phase === 'running' || game.phase === 'paused';
  const isModal = () => dialogs.some(el => el.open);
  const nextMode = mode => modes[(modes.indexOf(mode)+1)%modes.length];

  function shuffled(count, first, last) {
    const ids = Array.from({length:count},(_,i)=>i);
    for(let i=ids.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1));
      [ids[i],ids[j]]=[ids[j],ids[i]];
    }
    if(first) {
      const j = ids.indexOf(0);
      [ids[0],ids[j]]=[ids[j],ids[0]];
    } else if(ids[0]===last) {
      [ids[0],ids[1]]=[ids[1],ids[0]];
    }
    return ids;
  }
  function newPile(mode, first=false, prev=null) {
    const sets = mode==='blitz'?6:1;
    const columns = Array.from({length:sets},(_,i)=>shuffled(DECKS[mode].length,first,prev?.columns[i].at(-1)));
    return {cursor:0,columns,played:false};
  }
  function fresh() {
    return {
      mode:'owls',phase:'ready',seconds:60,left:60000,total:60000,deadline:0,sound:true,
      piles:Object.fromEntries(modes.map(m=>[m,newPile(m,true)]))
    };
  }
  function load() {
    try {
      const g = JSON.parse(localStorage.getItem(key));
      if (!g || !modes.includes(g.mode) || !['ready','running','over','paused'].includes(g.phase)) return fresh();
      if (![g.left,g.total,g.seconds,g.deadline].every(Number.isFinite) || g.seconds<MIN || g.seconds>MAX || g.total<=0) return fresh();
      for (const m of modes) {
        const {columns,cursor} = g.piles[m], length=DECKS[m].length;
        if(!Number.isInteger(cursor)||cursor<0||cursor>=length||columns.length!==(m==='blitz'?6:1)) return fresh();
        for(const a of columns) {
          if(a.length!==length||new Set(a).size!==length||a.some(n=>!Number.isInteger(n)||n<0||n>=length))return fresh();
        }
      }
      if(g.phase==='running' && g.deadline<=Date.now()) g.phase='over';
      if(g.phase==='over') g.left=0;
      return g;
    } catch {return fresh()}
  }
  function save() {
    try {localStorage.setItem(key,JSON.stringify(game))} catch { /* private mode */ }
  }
  const game = load();
  const pile = () => game.piles[game.mode];
  function draw() {
    const current=pile();
    if(current.cursor+1===DECKS[game.mode].length)game.piles[game.mode]=newPile(game.mode,false,current);
    else current.cursor++;
    pile().played=false;
  }
  function setCard(mode, forceDraw) {
    const changed = game.mode!==mode;
    game.mode=mode;
    if(forceDraw || (changed && pile().played)) draw();
    reset();
    $('card').classList.remove('dealing');
    void $('card').offsetWidth;
    $('card').classList.add('dealing');
  }
  function reset(){
    game.phase='ready';
    game.deadline=0;
    game.left=game.total=game.seconds*1000;
    pile().played=false;
    sync();
  }
  function openDialog(dialog, action=null) {
    let resume=game.phase==='running';
    if(resume) pause();
    resume=resume && game.phase==='paused';
    dialog.returnValue='';
    pending={resume,action};
    dialog.showModal();
    dialog.scrollTop=0;
  }
  for(const d of dialogs){
    d.addEventListener('close',()=>{
      const next=pending;
      pending=null;
      if(d.returnValue==='accept' && next?.action) next.action();
      else if(next?.resume && game.phase==='paused') start();
    });
    d.querySelectorAll('.dismiss').forEach(b=>b.onclick=()=>d.close());
    d.addEventListener('click',e=>{
      if(e.target!==d)return;
      const rect=d.getBoundingClientRect();
      if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)d.close();
    });
  }
  $('accept').onclick=()=>$('confirm').close('accept');
  function confirmChange(action,reason) {
    if(!inRound()) {action();return}
    const title={mode:'Сменить режим?',deal:'Сменить карточку?',reset:'Сбросить таймер?'};
    $('confirmHeading').textContent=title[reason];
    $('accept').textContent=reason==='reset'?'Сбросить':'Сменить';
    openDialog($('confirm'),action);
  }
  function choose(mode) {
    if(game.mode!==mode) confirmChange(()=>setCard(mode,false),'mode');
  }

  function enableAudio(){
    if(!game.sound)return;
    try {
      if(!audio) audio=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
    } catch {/* Some embedded browsers have no Web Audio. */}
  }
  function tone(hz,delay,duration,volume=.095){
    if(!game.sound || !audio || audio.state==='closed')return;
    const t=audio.currentTime+delay, osc=audio.createOscillator(), amp=audio.createGain();
    osc.type='sine';osc.frequency.value=hz;
    amp.gain.setValueAtTime(.0001,t);
    amp.gain.exponentialRampToValueAtTime(volume,t+.008);
    amp.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(amp);amp.connect(audio.destination);osc.start(t);osc.stop(t+duration+.01);
  }
  async function wake() {
    if (game.phase!=='running'||document.hidden) {
      if(lock) {lock.release().catch(()=>{});lock=null}
      return;
    }
    if (!navigator.wakeLock || lock || wakePending)return;
    wakePending=true;
    try {
      const ticket = await navigator.wakeLock.request('screen');
      if(game.phase!=='running'||document.hidden)await ticket.release();
      else {
        lock=ticket;
        ticket.addEventListener('release',()=>{if(lock===ticket)lock=null},{once:true});
      }
    } catch { /* Automatic locking remains under browser control. */ }
    finally {wakePending=false}
  }
  function start() {
    enableAudio();
    if(game.phase==='ready'){
      tone(523,0,.14,.065);tone(784,.09,.22,.07);
    }
    game.phase='running';
    game.deadline=Date.now()+game.left;
    lastSecond=Math.ceil(game.left/1000);
    sync();
  }
  function pause() {
    tick();
    if(game.phase!=='running')return;
    game.phase='paused';
    sync();
  }
  function end(manual=false) {
    if(!inRound())return;
    game.phase='over';game.left=0;game.deadline=0;
    pile().played=true;
    if(!manual){
      tone(660,0,.52,.18);tone(880,.16,.49,.18);tone(1320,.33,1.08,.14);
    }
    sync();
  }
  function adjust(delta) {
    if(game.phase==='ready'){
      game.seconds=Math.min(MAX,Math.max(MIN,game.seconds+delta));
      game.left=game.total=game.seconds*1000;
    }else if(delta<0){
      confirmChange(reset,'reset');return;
    }else{
      if(game.phase==='running')tick();
      if(game.phase==='over') {
        game.phase='paused';pile().played=false;game.left=0;game.total=0;
      }
      const add=Math.min(delta*1000,MAX*1000-game.left);
      game.left+=add;
      game.total+=add;
      game.deadline+=add;
      lastSecond=Math.ceil(game.left/1000);
    }
    sync();
  }
  function tick() {
    if(game.phase!=='running')return;
    // Use elapsed wall time even if a background tab throttled the interval.
    game.left=Math.max(0,Math.min(game.total,game.deadline-Date.now()));
    if(!game.left){end();return}
    const sec=Math.ceil(game.left/1000);
    if(sec!==lastSecond && sec<=3)tone(740,0,.13,.11);
    lastSecond=sec;
    showClock();
  }
  function showClock() {
    const t=Math.ceil(game.left/1000);
    const value=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
    if($('time').textContent!==value)$('time').textContent=value;
    $('fill').style.transform='scaleX('+Math.min(1,game.left/game.total)+')';
    document.body.classList.toggle('urgent',t<=10&&game.phase==='running');
    $('more').disabled=t>MAX-15;
  }
  function label(button, icon, name) {
    button.setAttribute('aria-label',name);
    button.title=name;
    button.querySelector('use').setAttribute('href','#'+icon);
  }
  function renderSound() {
    $('sound').setAttribute('aria-pressed',String(game.sound));
    label($('sound'),game.sound?'loud':'quiet',game.sound?'Выключить звук':'Включить звук');
  }
  function renderScreen(){
    $('screen').hidden=!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
    const active=!!(document.fullscreenElement||document.webkitFullscreenElement);
    label($('screen'),active?'shrink':'expand',active?'Выйти из полноэкранного режима':'На весь экран');
  }
  function fit() {
    const text=game.mode==='blitz'?$('six'):$('question');
    const space=text.parentElement;
    text.style.fontSize='';
    let px=parseFloat(getComputedStyle(text).fontSize);
    while(px>14 && (text.offsetHeight>space.clientHeight-10||text.scrollWidth>space.clientWidth+1)) {
      text.style.fontSize=(--px)+'px';
    }
  }
  function renderCard(){
    const {cursor,columns}=pile(), mode=game.mode;
    const set=DECKS[mode], rapid=mode==='blitz';
    const newRender=[mode,cursor,columns[0][cursor]].join('/');
    if(lastRender===newRender)return;
    lastRender=newRender;
    if(document.body.dataset.mode!==mode)document.body.dataset.mode=mode;
    tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.deck===mode)));
    $('counter').textContent=(rapid?'Блиц':'Тема')+' '+(cursor+1)+' / '+set.length;
    $('deal').querySelector('span').textContent=rapid?'Другая карточка':'Другая тема';
    $('question').hidden=rapid;
    $('six').hidden=!rapid;
    if(rapid){
      $('six').replaceChildren(...columns.map((col,i)=>{
        const item=document.createElement('li');
        item.textContent=set[col[cursor]][i];
        return item;
      }));
    }else $('question').textContent=set[columns[0][cursor]]
      .replace(/(^| )(в|с|к|на|под|у|из|о|от|для|за|до|по|не|или|и|а|без|при|над) /giu,'$1$2\u00a0');
    fit();
  }
  function sync() {
    clearInterval(interval);
    document.body.dataset.state=game.phase;
    renderCard();
    const phase=game.phase, running=phase==='running', over=phase==='over', ready=phase==='ready';
    const config=settings[game.mode], next=settings[nextMode(game.mode)];
    if(over) {
      const alert=document.createElement('b');
      alert.textContent='Время!';
      $('tip').replaceChildren(alert,' '+config.end);
    } else $('tip').textContent=config.tip;
    $('progress').hidden=$('finish').hidden=!inRound();
    $('less').disabled=ready && game.seconds<=MIN;
    label($('less'),ready?'minus':'again',ready?'Убавить 15 секунд':'Сбросить таймер');
    const button=$('action');
    button.querySelector('use').setAttribute('href','#'+(running?'pause':over?next.icon:'play'));
    button.querySelector('span').textContent=ready?'Старт':running?'Пауза':over?'Новый раунд':'Продолжить';
    button.title=over?'Дальше — '+next.label:button.textContent;
    $('announce').textContent=over?$('tip').textContent:running?'Таймер запущен':ready?'':'Пауза';
    if(running) {
      game.left=Math.max(0,Math.min(game.total,game.deadline-Date.now()));
      interval=setInterval(tick,90);
    }
    save();wake();showClock();
  }

  tabs.forEach(b=>b.onclick=()=>choose(b.dataset.deck));
  $('deal').onclick=()=>confirmChange(()=>setCard(game.mode,true),'deal');
  $('action').onclick=()=>{
    if(game.phase==='running')pause();
    else if(game.phase==='over')choose(nextMode(game.mode));
    else start();
  };
  $('finish').onclick=()=>{end(true);$('action').focus({preventScroll:true})};
  $('help').onclick=()=>openDialog($('rules'));
  $('less').onclick=()=>adjust(-15);
  $('more').onclick=()=>adjust(15);
  $('sound').onclick=()=>{
    game.sound=!game.sound;
    renderSound();enableAudio();tone(784,0,.22,.085);save();
  };
  $('screen').onclick=async()=>{
    const root=document.documentElement;
    try{
      if(document.fullscreenElement||document.webkitFullscreenElement)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
      else await (root.requestFullscreen||root.webkitRequestFullscreen).call(root);
    } catch { $('screen').hidden=true }
  };
  document.addEventListener('fullscreenchange',renderScreen);
  document.addEventListener('webkitfullscreenchange',renderScreen);
  document.addEventListener('visibilitychange',()=>{tick();wake()});
  document.addEventListener('pointerdown',enableAudio,{once:true});
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||isModal())return;
    if(e.code==='Space' && e.target.tagName==='BUTTON' && e.target.matches(':focus-visible'))return;
    const target=({Space:'action',KeyN:'deal',KeyF:'screen',KeyM:'sound',Equal:'more',NumpadAdd:'more',Minus:'less',NumpadSubtract:'less'})[e.code];
    if(target) {e.preventDefault();if(!$(target).hidden)$(target).click()}
    if(/^Digit[123]$/.test(e.code)) choose(modes[Number(e.code[5])-1]);
  });
  renderSound();renderScreen();sync();
  document.fonts.ready.then(fit);
  new ResizeObserver(fit).observe($('question').parentElement);
  window.addEventListener('pageshow',tick);
})();

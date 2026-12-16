// Every sound of the game. One swing into a crowd is heard as one blow that
// gains weight with the number struck, instead of one thin hit per enemy.
import { VoiceLimiter, smoothLoopSeam, findMarker, spriteOffset, SlowMo, loadSettings, saveSettings }
  from '../3d-next/audio.js?v=20261214b';

const {min,max,hypot,sin,cos,random,exp,round}=Math;
export const rules={
  swing_light:{max:3,gap:.05,prio:1,pitch:1.3,steal:true},swing_heavy:{max:2,gap:.08,prio:2,pitch:.8,steal:true},
  cut:{max:4,gap:.02,prio:2,pitch:1.6,steal:true},chop:{max:3,gap:.05,prio:3,pitch:1,steal:true},
  thump:{max:4,gap:.03,prio:2,pitch:1.4,steal:true},boom:{max:2,gap:.1,prio:3,pitch:.6,steal:true},
  taiko:{max:3,gap:.05,prio:3,pitch:.3,steal:true},drum:{max:3,gap:.05,prio:2,pitch:.6,steal:true},
  clash:{max:3,gap:.05,prio:2,pitch:1.2,steal:true},armour:{max:2,gap:.07,prio:1,pitch:1.6},
  fall:{max:3,gap:.07,prio:1,pitch:1.5},grunt:{max:3,gap:.09,prio:1,pitch:1.6},death:{max:3,gap:.08,prio:1,pitch:1.8},
  bow:{max:2,gap:.05,prio:2,pitch:1,steal:true},arrow:{max:3,gap:.04,prio:1,pitch:1.4},
  step:{max:2,gap:.14,prio:0,pitch:1.4},snarl:{max:2,gap:.4,prio:2,pitch:1.2},monster:{max:1,gap:.9,prio:3,pitch:.8},
  blast:{max:3,gap:.12,prio:2,pitch:1.4,steal:true},thunder:{max:1,gap:.6,prio:3,pitch:.7,steal:true},
  fire:{max:2,gap:.2,prio:2,pitch:1},stone:{max:2,gap:.1,prio:2,pitch:1.2},wood:{max:2,gap:.1,prio:2,pitch:1.2},
  clap:{max:2,gap:.08,prio:3,pitch:.2},gong:{max:1,gap:.5,prio:3,pitch:.2,steal:true},cymbal:{max:2,gap:.15,prio:2,pitch:.4},
  bell:{max:3,gap:.08,prio:3,pitch:0},horn:{max:1,gap:2,prio:3,pitch:.2},charge:{max:1,gap:1.6,prio:3,pitch:.6},
  cheer:{max:1,gap:2,prio:3,pitch:.3},neigh:{max:1,gap:1,prio:2,pitch:.7},
  pluck:{max:4,gap:.04,prio:3,pitch:0},paper:{max:2,gap:.08,prio:2,pitch:.8},stamp:{max:1,gap:.1,prio:3,pitch:.3}
};
const L=(id,gain=1,delay=0,rate=1)=>({id,gain,delay,rate});
// Named moments outside a battle's own events.
export const moments={
  ui_click:[L('pluck',.5)],ui_open:[L('paper',.6),L('pluck',.35,.04)],ui_confirm:[L('stamp',.9),L('pluck',.5,.05)],
  hit_finisher:[L('chop',1),L('boom',.8),L('clash',.45,.02)],officer_down:[L('gong',.7),L('taiko',1),L('taiko',.9,.2)],
  musou_finish:[L('boom',1),L('gong',.7,.05)],boss_slam:[L('boom',1),L('stone',.6,.04)],
  officer_appear:[L('taiko',.9),L('taiko',1,.16),L('cymbal',.5,.16)],summon:[L('snarl',.5),L('drum',.6)],
  swing_heavy:[L('swing_heavy',1)],boss_intro:[L('horn',.9),L('gong',.8,.1),L('taiko',1,.1)],
  pickup_crystal:[L('bell',.7)],plunge:[L('taiko',1)],verdict:[L('gong',.7),L('drum',.8)],
  rank:[L('stamp',1),L('taiko',1),L('gong',.6,.02)],tally:[L('clap',.45)],victory:[L('cheer',.8),L('gong',.6)]
};
const near=(scene,x,y)=>{
  const h=scene.hero;
  if(!h||!Number.isFinite(x))return {gain:1,pan:0};
  const dx=x-h.x,dy=y-h.y,d=hypot(dx,dy)/60;
  // Screen right, from the bearing of the camera.
  const side=Number.isFinite(scene.eye)?(dx*cos(scene.eye+Math.PI/2)+dy*sin(scene.eye+Math.PI/2))/60:dx/60;
  return {gain:1/(1+(d/13)**2),pan:max(-.62,min(.62,-side/13))};
};

// A frame's worth of events becomes a handful of layered cues.
export function arrange(events,scene={},roles=new Map(),rand=random){
  const cues=[];let duck=null,hits=0,kills=0,strong=false,arrows=0,burning=0,x=0,y=0,props=0;
  const add=(id,gain=1,delay=0,rate=1,at)=>cues.push({id,gain:gain*(at?at.gain:1),delay,rate,pan:at?at.pan:0});
  const metres=e=>near(scene,640+e.x*60,500+e.z*60),px=e=>near(scene,e.x,e.y);
  const bow=scene.hero?.character==='jade'||scene.bow;
  for(const e of events){
    const role=e.role??roles.get(e.enemyId),boss=role==='boss',elite=role==='elite'||role==='officer';
    switch(e.type){
      case 'spawn':roles.set(e.enemyId,e.role);break;
      case 'slash':
        if(bow)break;
        if(e.kind==='heavy'||e.branch)add('swing_heavy',.85,0,e.branch?.92:1);
        else if(e.kind!=='special')add('swing_light',.55,0,1+.03*((e.combo||1)-1));
        if(e.charge===2)add('taiko',.8);
        break;
      case 'airSlash':add('swing_light',.55,0,1.12);break;
      case 'plunge':add('swing_heavy',.8,0,1.12);break;
      case 'swing':
        if(e.extra)add('swing_light',.5,0,1.1+.04*(e.index%8));
        else if(e.kind==='special'){
          const id=scene.hero?.character;
          add('swing_heavy',.7,0,.9+.06*(e.index%6));
          add(id==='azure'?'stone':id==='amber'?'fire':id==='jade'?'bow':'bell',.5,.02,.9+.07*(e.index%8));
        }
        break;
      case 'arrow':arrows++;break;
      case 'arrowImpact':add('arrow',.6,0,1,px(e));break;
      case 'hit':
        if(role==='breakable'){props++;break}
        hits++;strong||=e.source!=='attack';x+=e.x;y+=e.y;
        if(e.armored||elite||boss)add('armour',.45,0,boss?.8:1,px(e));
        break;
      case 'kill':
        roles.delete(e.enemyId);
        if(role==='breakable')break;
        kills++;
        if(boss||elite){
          const at=px(e);
          add('boom',.95,0,1,at);add(boss?'monster':'snarl',.9,.05,boss?.78:.84,at);add('gong',boss?.9:.5,.03);
          if(boss){add('taiko',1,.02);duck={level:.3,hold:1.5,release:1.8}}
        }
        break;
      case 'guard':add('clash',.7,0,1,px(e));break;
      case 'guardBreak':add('clash',.95,0,.8,px(e));add('boom',.75,.01);add('stone',.6,.02,1.1);break;
      case 'hurt':add('thump',.95,0,.82);add('armour',.6);break;
      case 'dodge':add('swing_light',.42,0,.74);add('step',.5,.04);break;
      case 'jump':add('step',.45);break;
      case 'land':
        if(e.plunge){add('boom',1);add('stone',.6,.02)}else add('step',.8,0,.85);
        break;
      case 'enemyAttack':{
        const at=px(e);
        if(boss){add('monster',.65,0,1.1,at);add('swing_heavy',.8,.12,.78,at)}
        else if(elite)add('snarl',.6,0,1,at);
        else if(rand()<.22)add('grunt',.38,0,1,at);
        break;
      }
      // Wooden clappers announce a blow that can be broken or dodged.
      case 'telegraph':if(boss||elite){const at=px(e);add('clap',.75,0,1,at);add('clap',.85,.11,1.06,at)}break;
      case 'groundTelegraph':add('drum',.5,0,.8);break;
      case 'blast':{
        const at=metres(e),big=(e.radius||2)>=4.5;
        add(big&&scene.storm?'thunder':'blast',big?.9:.6,0,big?.86:1.1,at);
        if(big)add('boom',.6,.02,1,at);
        break;
      }
      case 'special':
        add('taiko',1);add('clap',.7,.03);add('swing_heavy',.9,.5,.8);
        add({violet:'bell',azure:'monster',amber:'fire',jade:'bow'}[scene.hero?.character]||'fire',.7,.12,.9);
        duck={level:.35,hold:1,release:.8};
        break;
      case 'finale':
        // A breath of near silence makes the blow after it sound twice the size.
        if(e.phase==='hold'){add('drum',.5,0,.6);add('bell',.55,.05,.7);duck={level:.06,hold:.75,release:.2}}
        break;
      case 'musouFinish':{
        const id=scene.hero?.character;
        add('boom',1);add('boom',.9,.09,.7);add('taiko',1);add('taiko',.8,.17,.8);add('gong',.9,.02,.8);add('thunder',.8,.03,.85);
        add(id==='amber'?'fire':id==='jade'?'arrow':id==='azure'?'monster':'bell',.9,.06,id==='azure'?.8:.7);
        add(id==='azure'?'stone':'cymbal',.7,.04,.8);
        duck={level:.2,hold:.35,release:1.6};
        break;
      }
      case 'bossIntro':
        add('horn',.9);add('gong',.8,.2);add('monster',.95,.7,.9);add('taiko',1,.2);
        duck={level:.4,hold:1.4,release:1.2};
        break;
      case 'wave':case 'segment':add('horn',.6);add('charge',.75,.3);break;
      case 'aid':add('bell',.6);break;
      // Forms: each has its own voice, so a player can tell which one answered.
      case 'form':{
        const at=metres(e);
        switch(e.form){
          case 'echo':add('swing_heavy',.7,0,1.15,at);add('bell',.4,0,1.5,at);break;
          case 'moonReady':add('bell',.7,0,1.35);break;
          case 'moon':add('taiko',.9);add('bell',.6,.03,.9);duck||={level:.7,hold:.2,release:.5};break;
          case 'rebound':add('gong',.6,0,1.2);add('boom',.8);add('clash',.7);break;
          case 'rift':add('stone',.6,0,1,at);add('boom',.45,0,1.1,at);break;
          case 'bind':if(e.hits){add('bell',.7,0,.8);add('gong',.5,.03,1.3)}break;
          case 'bastionSet':add('gong',.4,0,1.4);break;
          case 'bastion':if(e.hits)add('thump',.6,0,.8,at);break;
          case 'wildfire':case 'ember':burning++;if(burning<3){add('fire',.6,.05*burning,1.1,at);add('boom',.35,.05*burning,1.2,at)}break;
          case 'flock':add('arrow',.6,0,.9,at);add('thump',.5,.03,1,at);break;
          case 'decoySet':add('wood',.5,0,1.2,at);break;
          case 'decoy':add('boom',.7,0,1.1,at);add('wood',.6,.02,.9,at);break;
        }
        break;
      }
      case 'chime':add('bell',.95);break;
      case 'drumbeat':add(e.soft?'drum':'taiko',e.soft?.55:1);break;
      case 'level':add('pluck',.8,0,1);add('pluck',.8,.1,1.335);add('pluck',.9,.2,2);add('bell',.5,.3);break;
      case 'dead':case 'breached':add('gong',.9,0,.7);add('drum',.8,.1,.7);duck={level:.2,hold:.8,release:.8};break;
    }
  }
  if(arrows){add('bow',.7);if(arrows>2)add('bow',.5,.035,1.1)}
  if(props)add('wood',.7);
  if(hits){
    const at=near(scene,x/hits,y/hits),weight=min(1,.58+.07*hits);
    at.gain=max(.6,at.gain);
    const edge=bow?'arrow':strong?'chop':'cut';
    add(edge,weight,0,1,at);add('thump',weight*(strong?1:.72),.006,strong?.84:1,at);
    if(hits>2)add('cut',.6,.028,1.07,at);
    if(hits>5){add('cut',.55,.061,.9,at);add('thump',.7,.05,.92,at)}
    if(strong&&hits>3)add('boom',min(.95,.4+.06*hits),.004,1,at);
    if(kills){
      const cries=kills>9?3:kills>3?2:rand()<.62?1:0;
      for(let i=0;i<cries;i++)add(i?'grunt':'death',.5-.08*i,.03+.09*i,1,{gain:1,pan:at.pan+(i-1)*.22});
      const bodies=min(3,Math.ceil(kills/3));
      for(let i=0;i<bodies;i++)add('fall',.62,.5+.13*i+rand()*.08,1,{gain:1,pan:at.pan+(i-.5)*.3});
    }
    // A drum answers the sweeping blows the screen counts out loud.
    if(kills>4){add('taiko',kills>9?1:.7,.03);if(kills>9)add('cymbal',.5,.03);duck||={level:.78,hold:.12,release:.4}}
  }
  return {cues,duck};
}

export function createSound({base='./foley/',kit,storage,score,rand=random}={}){
  const settings=loadSettings(storage),roles=new Map(),slow=new SlowMo(),limit=new VoiceLimiter(rules,34);
  const Context=globalThis.AudioContext||globalThis.webkitAudioContext,doc=globalThis.document;
  const MENU=new Set(['ui_click','ui_open','ui_confirm','tally','rank']);
  const STINGS=new Set(['victory','defeat']),buffers=new Map(),pending=new Map(),turn=new Map(),beds=new Map();
  let ctx,n,sprite,origin=0,loading,queue=[],scene={},paused=false,unlocked=false;
  let current=null,wanted=null,request=0,duckEnd=0,duckBack=1,calm=0,place='street',walk=0;
  const now=()=>ctx?ctx.currentTime:0;
  const gain=v=>{const g=ctx.createGain();g.gain.value=v;return g};
  const ease=(p,v,t)=>{p.cancelScheduledValues(now());p.setTargetAtTime(v,now(),t)};
  function room(seconds,dark){
    const rate=ctx.sampleRate,len=round(rate*seconds),b=ctx.createBuffer(2,len,rate);
    for(let c=0;c<2;c++){
      const d=b.getChannelData(c);let low=0;
      for(let i=0;i<len;i++){
        const k=i/len;
        low+=(1-dark*(.35+.6*k))*((random()*2-1)-low);
        d[i]=low*exp(-5.4*k)*(i<rate*.012?i/(rate*.012):1);
      }
    }
    return b;
  }
  function build(){
    const master=gain(settings.muted?0:1),glue=ctx.createDynamicsCompressor();
    glue.threshold.value=-9;glue.knee.value=7;glue.ratio.value=5;glue.attack.value=.004;glue.release.value=.16;
    master.connect(glue).connect(ctx.destination);
    const music=gain(settings.music),duck=gain(1),veil=ctx.createBiquadFilter();
    veil.type='lowpass';veil.frequency.value=20000;veil.Q.value=.3;
    const lift=gain(1.6);
    duck.connect(veil).connect(music).connect(lift).connect(master);
    const sfx=gain(settings.sfx),send=gain(.2),echo=ctx.createConvolver(),bed=gain(1);
    const ui=gain(settings.sfx);ui.connect(master);
    // Steel is kept from stinging and blows get their body; the score keeps its room.
    const body=ctx.createBiquadFilter(),edge=ctx.createBiquadFilter(),level=gain(.66);
    body.type='peaking';body.frequency.value=230;body.Q.value=.8;body.gain.value=2.5;
    edge.type='highshelf';edge.frequency.value=4200;edge.gain.value=-4.5;
    sfx.connect(body).connect(edge).connect(level).connect(master);send.connect(echo).connect(sfx);bed.connect(sfx);
    echo.buffer=room(.62,.55);
    n={master,glue,music,duck,veil,sfx,send,echo,bed,ui};
  }
  const decode=b=>new Promise((yes,no)=>{const p=ctx.decodeAudioData(b,yes,no);p?.then?.(yes,no)});
  const fetchBuffer=url=>fetch(url).then(r=>{if(!r.ok)throw new Error(url+' '+r.status);return r.arrayBuffer()}).then(decode);
  function loadSprite(){
    return loading||=fetchBuffer(base+kit.file+'?v='+kit.hash).then(b=>{
      origin=spriteOffset(kit,findMarker(b.getChannelData(0),b.sampleRate));sprite=b;
    }).catch(err=>{console.warn('[sound]',err);loading=null});
  }
  function loadTrack(name){
    const entry=score[name];
    if(!entry||!ctx)return Promise.resolve(null);
    if(buffers.has(entry.file))return Promise.resolve(buffers.get(entry.file));
    if(pending.has(entry.file))return pending.get(entry.file);
    const job=fetchBuffer(entry.file+'?v='+entry.hash).then(b=>{
      if(entry.loop)smoothLoopSeam(Array.from({length:b.numberOfChannels},(_,c)=>b.getChannelData(c)),b.sampleRate,entry.loopStart,entry.loopEnd);
      buffers.set(entry.file,b);return b;
    }).catch(err=>{console.warn('[sound]',err);return null}).finally(()=>pending.delete(entry.file));
    pending.set(entry.file,job);
    return job;
  }
  function fade(voice,seconds){
    const t=now(),g=voice.gain.gain;
    g.cancelScheduledValues(t);g.setValueAtTime(max(.0001,g.value),t);
    g.exponentialRampToValueAtTime(.0001,t+seconds);
    try{voice.source.stop(t+seconds+.05)}catch{}
  }
  function stopMusic(seconds=.8){
    request++;wanted=null;
    if(current&&ctx)fade(current,seconds);
    current=null;
  }
  // Neighbouring places may share a piece. It carries on instead of restarting.
  function playMusic(name,{fadeIn=1}={}){
    const entry=score[name];
    if(!entry)return;
    if(wanted&&score[wanted].file===entry.file&&!STINGS.has(name)){wanted=name;if(current)current.name=name;return}
    wanted=name;
    if(!ctx||settings.muted)return;
    const id=++request;
    loadTrack(name).then(buffer=>{
      if(!buffer||id!==request||settings.muted)return;
      if(current)fade(current,STINGS.has(name)?.25:max(.35,fadeIn));
      const source=ctx.createBufferSource(),g=gain(.0001),t=now();
      source.buffer=buffer;source.connect(g).connect(n.duck);
      g.gain.exponentialRampToValueAtTime(entry.gain??1,t+max(.03,STINGS.has(name)?.03:fadeIn));
      if(entry.loop){source.loop=true;source.loopStart=entry.loopStart;source.loopEnd=entry.loopEnd;source.start(t,entry.loopStart)}
      else source.start(t);
      const voice={name,source,gain:g};
      source.onended=()=>{if(current===voice)current=null};
      current=voice;
      const keep=new Set([name,'victory','defeat',score[name].boss].filter(Boolean).map(k=>score[k]?.file));
      for(const file of [...buffers.keys()])if(!keep.has(file)&&!beds.has(file))buffers.delete(file);
      if(entry.boss)setTimeout(()=>{if(wanted===name)loadTrack(entry.boss)},5000);
    });
  }
  function duck({level,hold=0,release=1}){
    if(!ctx)return;
    ease(n.duck.gain,level,.03);duckEnd=now()+hold;duckBack=release;
  }
  // Menu sounds have a path of their own, so they are heard while the field is paused.
  function voice(c,menu=false){
    const takes=kit.sounds[c.id];
    if(!takes||!sprite||settings.muted||paused&&!menu)return false;
    const rule=rules[c.id]||{};
    const i=((turn.get(c.id)??Math.floor(rand()*takes.length))+1+(takes.length>3?Math.floor(rand()*2):0))%takes.length;
    turn.set(c.id,i);
    const [start,length]=takes[i],s=slow.value;
    const rate=c.rate*2**((rand()*2-1)*(rule.pitch||0)/12)*(s<.95?.74+.26*s:1),when=now()+(c.delay||0);
    const handle={},ok=limit.request(c.id,when,length/rate,handle);
    if(!ok.ok)return false;
    ok.steal?.stop?.();
    const source=ctx.createBufferSource(),g=gain(c.gain*(kit.level?.[c.id]??1)*(1+(rand()-.5)*.24));
    source.buffer=sprite;source.playbackRate.value=rate;source.connect(g);
    let out=g;
    if(c.pan&&ctx.createStereoPanner){out=ctx.createStereoPanner();out.pan.value=max(-1,min(1,c.pan));g.connect(out)}
    out.connect(menu?n.ui:n.sfx);if(!menu)out.connect(n.send);
    source.start(when,origin+start,length);
    handle.stop=()=>{try{g.gain.setTargetAtTime(0,now(),.014);source.stop(now()+.08)}catch{}};
    source.onended=()=>{limit.release(handle);source.disconnect();g.disconnect();out.disconnect()};
    return true;
  }
  // Long beds fade in with what surrounds the hero: the press of soldiers, hooves, wind, water.
  function bed(name,level){
    const entry=kit.beds?.[name];
    if(!entry||!ctx)return;
    let b=beds.get(name);
    if(!b){
      if(level<.02||settings.muted)return;
      beds.set(name,b={gain:gain(0),level:0});b.gain.connect(n.bed);
      fetchBuffer(base+entry.file+'?v='+entry.hash).then(buffer=>{
        smoothLoopSeam(Array.from({length:buffer.numberOfChannels},(_,c)=>buffer.getChannelData(c)),buffer.sampleRate,entry.loopStart,entry.loopEnd,.18);
        const s=ctx.createBufferSource();s.buffer=buffer;s.loop=true;s.loopStart=entry.loopStart;s.loopEnd=entry.loopEnd;
        s.connect(b.gain);s.start(now(),entry.loopStart+random()*(entry.loopEnd-entry.loopStart)*.8);
      }).catch(()=>{});
    }
    if(Math.abs(level-b.level)<.015&&(level||!b.level))return;
    b.level=level;ease(b.gain.gain,level*(entry.gain??1),.38);
  }
  const around={market:{market:.5},zhuque:{wind:.45},pingkang:{night:.5},qujiang:{water:.5,birds:.35},daming:{wind:.5,fire:.3},hanyuan:{wind:.6},
    siege:{night:.35,fire:.5},thousand:{wind:.4},luoyang:{water:.32,wind:.28},taiyuan:{wind:.5,fire:.35},liangzhou:{wind:.8},dunhuang:{wind:.6,water:.22},ambush:{wind:.4,birds:.3},road:{wind:.28,birds:.5}};
  function surroundings(dt){
    const level=scene.quiet?0:1,here=around[scene.place]||{};
    for(const name of ['market','wind','water','night','birds','fire'])bed(name,(here[name]||0)*level);
    bed('battle',level*min(.85,max(0,(scene.crowd||0)-3)*.045));
    const pace=scene.speed||0;
    bed('gallop',scene.mounted&&pace>2?min(.9,.35+pace*.05):0);
    if(!scene.mounted&&!scene.air&&pace>1.5){
      walk+=dt*pace;
      if(walk>2.15){walk=0;voice(L('step',.3))}
    }
  }
  const api={
    playMusic,stopMusic,preload:loadTrack,
    unlock(){
      unlocked=true;
      try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
      if(!ctx&&Context){ctx=new Context();build()}
      if(!ctx)return Promise.resolve(false);
      if(settings.muted)return Promise.resolve(false);
      loadSprite();
      if(wanted&&!current){const w=wanted;wanted=null;playMusic(w)}
      return Promise.resolve(ctx.state==='running'||ctx.resume()).then(()=>loading).then(()=>true,()=>false);
    },
    onEvent(e){if(queue.length<1600)queue.push(e)},
    play(id,{gain=1,rate=1,delay=0,menu=false}={}){
      let played=false;
      for(const l of moments[id]||[L(id)])played=voice({...l,gain:l.gain*gain,rate:l.rate*rate,delay:l.delay+delay},menu||MENU.has(id))||played;
      return played;
    },
    ui:()=>api.play('ui_click'),
    update(real,scale=1,hero,around){
      if(!ctx)return;
      scene={...around,hero};
      slow.update(max(0,real||0),scale);
      const t=now();
      if(duckEnd&&t>=duckEnd){duckEnd=0;n.duck.gain.setTargetAtTime(1,t,duckBack/3)}
      if(queue.length){
        const {cues,duck:d}=arrange(queue,scene,roles,rand);
        queue=[];
        for(const c of cues)voice(c);
        if(d)duck(d);
      }
      // Between fights the piece plays behind a veil, and opens up as the lines meet.
      const goal=scene.calm?1:0;
      calm+=(goal-calm)*(1-exp(-real*(goal?.55:3.6)));
      const cutoff=paused?900:20000*(1300/20000)**(calm*.8);
      if(Math.abs(cutoff/n.veil.frequency.value-1)>.03)n.veil.frequency.setTargetAtTime(cutoff,t,.08);
      const next=scene.hall?'hall':'street';
      if(next!==place){place=next;n.echo.buffer=room(next==='hall'?1.7:.62,next==='hall'?.7:.55);n.send.gain.value=next==='hall'?.3:.2}
      surroundings(real);
    },
    setPaused(value){
      paused=!!value;
      if(!ctx)return;
      ease(n.sfx.gain,settings.sfx*(paused?.0:1),.05);
      ease(n.veil.frequency,paused?900:20000,.09);ease(n.duck.gain,paused?.6:1,.12);
      if(paused)queue=[];
    },
    setMuted(value){
      settings.muted=!!value;saveSettings(storage,settings);
      if(!ctx)return;
      ease(n.master.gain,settings.muted?0:1,.03);
      if(settings.muted){const w=wanted;if(current)fade(current,.1);current=null;request++;wanted=w;setTimeout(()=>{if(settings.muted)ctx.suspend?.()},220)}
      else{ctx.resume?.();loadSprite();if(wanted){const w=wanted;wanted=null;playMusic(w)}}
    },
    toggleMuted(){api.setMuted(!settings.muted);return settings.muted},
    setVolume({music,sfx}={}){
      if(Number.isFinite(music))settings.music=max(0,min(1,music));
      if(Number.isFinite(sfx))settings.sfx=max(0,min(1,sfx));
      saveSettings(storage,settings);
      if(!ctx)return;
      ease(n.music.gain,settings.music,.05);ease(n.ui.gain,settings.sfx,.05);if(!paused)ease(n.sfx.gain,settings.sfx,.05);
    },
    reset(){
      roles.clear();limit.clear();queue=[];slow.value=1;slow.below=0;calm=0;scene={};duckEnd=0;
      if(ctx){ease(n.duck.gain,1,.1);for(const name of beds.keys())bed(name,0)}
    },
    hush(){for(const name of beds.keys())bed(name,0)},
    state:()=>({muted:settings.muted,music:settings.music,sfx:settings.sfx,unlocked,track:current?.name??null,wanted,sfxReady:!!sprite,
      voices:limit.active.length,beds:[...beds].filter(([,b])=>b.level).map(([k])=>k)}),
    get context(){return ctx},get out(){return n?.glue}
  };
  if(doc){
    const wake=()=>{if(ctx&&unlocked&&!settings.muted&&!doc.hidden&&ctx.state!=='running')ctx.resume()?.catch?.(()=>{})};
    doc.addEventListener('visibilitychange',()=>{if(ctx&&doc.hidden)ctx.suspend();else wake()});
    for(const type of ['pointerdown','touchend','keydown'])doc.addEventListener(type,wake,{passive:true});
  }
  return api;
}

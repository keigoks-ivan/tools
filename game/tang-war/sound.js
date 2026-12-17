// Every sound of the game: the score, the war drums that follow its beat, blows, voices, buttons.
// Grown out of ../changan-demons/sound.js. Nothing here knows the rules of the fight.
import { VoiceLimiter, smoothLoopSeam, findMarker, spriteOffset, SlowMo, loadSettings, saveSettings }
  from '../3d-next/audio.js?v=20261214b';

const {min,max,random,exp,round,floor,ceil}=Math;
// How many of each may sound at once, how close together, and how far the pitch wanders (semitones).
export const rules={
  swing:{max:3,gap:.05,prio:1,pitch:1.2,steal:true},shing:{max:2,gap:.07,prio:1,pitch:1.6,steal:true},whoom:{max:2,gap:.08,prio:2,pitch:.8,steal:true},
  cut:{max:2,gap:.06,prio:2,pitch:1.6,steal:true},chop:{max:2,gap:.09,prio:3,pitch:1,steal:true},
  thump:{max:2,gap:.05,prio:2,pitch:1.4,steal:true},boom:{max:2,gap:.14,prio:3,pitch:.6,steal:true},slam:{max:1,gap:.4,prio:4,pitch:.4,steal:true},
  taiko:{max:4,gap:.04,prio:3,pitch:.3,steal:true},drum:{max:3,gap:.05,prio:2,pitch:.6,steal:true},rim:{max:3,gap:.04,prio:2,pitch:.3},
  clash:{max:3,gap:.05,prio:2,pitch:1.2,steal:true},parry:{max:2,gap:.08,prio:4,pitch:.4,steal:true},armour:{max:2,gap:.07,prio:1,pitch:1.6},
  fall:{max:3,gap:.07,prio:1,pitch:1.5},grunt:{max:3,gap:.09,prio:1,pitch:1.6},death:{max:3,gap:.09,prio:1,pitch:1.8},
  bow:{max:3,gap:.05,prio:2,pitch:1,steal:true},arrow:{max:2,gap:.07,prio:1,pitch:1.4},
  step:{max:2,gap:.14,prio:0,pitch:1.4},blast:{max:3,gap:.12,prio:2,pitch:1.4,steal:true},thunder:{max:1,gap:.6,prio:3,pitch:.7,steal:true},
  fire:{max:2,gap:.2,prio:2,pitch:1},stone:{max:2,gap:.1,prio:2,pitch:1.2},wood:{max:2,gap:.1,prio:2,pitch:1.2},
  clap:{max:2,gap:.08,prio:3,pitch:.2},gong:{max:2,gap:.35,prio:3,pitch:.2,steal:true},bo:{max:2,gap:.1,prio:3,pitch:.3},cymbal:{max:2,gap:.15,prio:3,pitch:.3},rise:{max:1,gap:.8,prio:3,pitch:0},
  bell:{max:3,gap:.08,prio:3,pitch:0},horn:{max:2,gap:.4,prio:3,pitch:.2},charge:{max:1,gap:1.6,prio:3,pitch:.6},roar:{max:1,gap:1.2,prio:3,pitch:.5},hey:{max:2,gap:.25,prio:3,pitch:.4},
  cheer:{max:1,gap:2,prio:3,pitch:.3},neigh:{max:1,gap:1,prio:2,pitch:.7},
  tick:{max:2,gap:.05,prio:4,pitch:0},press:{max:2,gap:.2,prio:4,pitch:0},open:{max:1,gap:.2,prio:4,pitch:.2},back:{max:1,gap:.15,prio:4,pitch:0},
  deny:{max:1,gap:.25,prio:4,pitch:0},seal:{max:1,gap:.3,prio:4,pitch:0},lock:{max:1,gap:.1,prio:4,pitch:0},ready:{max:1,gap:14,prio:4,pitch:0},
  pluck:{max:4,gap:.04,prio:4,pitch:0},heal:{max:1,gap:.3,prio:3,pitch:0},jade:{max:2,gap:.1,prio:3,pitch:0},sharpen:{max:1,gap:.5,prio:4,pitch:0}
};
for(const who of ['chuan','yue','hong','luo','man']){
  rules['v_'+who]={max:1,gap:1.6,prio:3,pitch:.5};rules[`v_${who}_big`]={max:1,gap:1.2,prio:4,pitch:.4};rules[`v_${who}_hurt`]={max:1,gap:.8,prio:3,pitch:.5};
}
const menu=new Set(['tick','press','open','back','deny','seal','ready','pluck','sharpen']);
// Small blows are kept out of the cellar, so the drums and the great ones own it.
const light=new Set(['swing','shing','cut','thump','arrow','bow','clash','armour','death','grunt','step','fall','parry','chop','whoom']);
// The war drums, in half beats over one bar. The hotter the fight, the more hands join in.
const beats=[[],[],[.8,0,0,0,0,0,0,0],[1,0,0,0,.75,0,0,0]];
const fill=[.6,0,.65,.5,.75,.7,.85,1];
// What the air of each place is made of.
const around={canyon:{wind:.6},marsh:{water:.4,night:.25},river:{water:.55,wind:.25},snow:{wind:.85},steppe:{wind:.6},storm:{wind:.95,fire:.2},night:{night:.55,fire:.3},dawn:{night:.3,fire:.35,wind:.3},
  plain:{wind:.45},temple:{birds:.35,wind:.3},hills:{wind:.35,birds:.35},fort:{wind:.45,fire:.35},road:{wind:.28,birds:.4},changan:{wind:.35,fire:.3},luoyang:{water:.32,wind:.28},taiyuan:{wind:.5,fire:.35},liangzhou:{wind:.8},xiangji:{wind:.5}};

export function createSound({base='./foley/',kit,storage,score,small=false,rand=random}={}){
  const settings=loadSettings(storage),slow=new SlowMo(),limit=new VoiceLimiter(rules,26);
  const Context=globalThis.AudioContext||globalThis.webkitAudioContext,doc=globalThis.document;
  const buffers=new Map(),pending=new Map(),turn=new Map(),beds=new Map();
  let ctx,n,sprite,origin=0,loading,scene={},paused=false,unlocked=false;
  let current=null,wanted=null,request=0,duckEnd=0,duckBack=1,walk=0,heat=0,drumAt=-1,keep=new Set();
  const now=()=>ctx?ctx.currentTime:0;
  const gain=v=>{const g=ctx.createGain();g.gain.value=v;return g};
  const ease=(p,v,t)=>{p.cancelScheduledValues(now());p.setTargetAtTime(v,now(),t)};
  function room(seconds,dark){
    const rate=ctx.sampleRate,len=round(rate*seconds),b=ctx.createBuffer(2,len,rate);
    for(let c=0;c<2;c++){
      const d=b.getChannelData(c);let low=0;
      for(let i=0;i<len;i++){const k=i/len;low+=(1-dark*(.35+.6*k))*((random()*2-1)-low);d[i]=low*exp(-5.4*k)*(i<rate*.012?i/(rate*.012):1)}
    }
    return b;
  }
  function build(){
    const master=gain(settings.muted?0:1),glue=ctx.createDynamicsCompressor();
    glue.threshold.value=-12;glue.knee.value=10;glue.ratio.value=2.6;glue.attack.value=.012;glue.release.value=.2;
    // The last one only catches peaks.
    const wall=ctx.createDynamicsCompressor();wall.threshold.value=-3;wall.knee.value=0;wall.ratio.value=20;wall.attack.value=.001;wall.release.value=.06;
    const trim=gain(.68);master.connect(glue).connect(trim).connect(wall).connect(ctx.destination);
    const music=gain(settings.music),duck=gain(1),veil=ctx.createBiquadFilter(),lift=gain(2),lead=ctx.createBiquadFilter(),drums=gain(1);
    lead.type='peaking';lead.frequency.value=2200;lead.Q.value=.5;lead.gain.value=2.5;veil.type='lowpass';veil.frequency.value=20000;veil.Q.value=.3;
    duck.connect(lead).connect(veil).connect(music).connect(lift).connect(master);drums.connect(veil);
    const sfx=gain(settings.sfx),send=gain(.16),echo=ctx.createConvolver(),bed=gain(1),ui=gain(settings.sfx);
    const front=gain(1.25);ui.connect(front).connect(master);
    const body=ctx.createBiquadFilter(),edge=ctx.createBiquadFilter(),level=gain(.46),small=gain(1),thin=ctx.createBiquadFilter(),snap=ctx.createBiquadFilter();
    thin.type='highpass';thin.frequency.value=125;thin.Q.value=.6;snap.type='peaking';snap.frequency.value=3000;snap.Q.value=.7;snap.gain.value=3;small.connect(thin).connect(snap).connect(sfx);
    body.type='peaking';body.frequency.value=260;body.Q.value=.9;body.gain.value=-2;
    edge.type='highshelf';edge.frequency.value=4600;edge.gain.value=-1.5;
    sfx.connect(body).connect(edge).connect(level).connect(master);send.connect(echo).connect(sfx);bed.connect(sfx);
    echo.buffer=room(.7,.6);
    n={master,glue,music,duck,veil,drums,sfx,small,send,echo,bed,ui};
  }
  const decode=b=>new Promise((yes,no)=>{const p=ctx.decodeAudioData(b,yes,no);p?.then?.(yes,no)});
  const fetchBuffer=url=>fetch(url).then(r=>{if(!r.ok)throw new Error(url+' '+r.status);return r.arrayBuffer()}).then(decode);
  const loadSprite=()=>loading||=fetchBuffer(base+kit.file+'?v='+kit.hash).then(b=>{
    origin=spriteOffset(kit,findMarker(b.getChannelData(0),b.sampleRate));sprite=b;
  }).catch(err=>{console.warn('[sound]',err);loading=null});
  function loadTrack(name){
    const entry=score[name];
    if(!entry||!ctx)return Promise.resolve(null);
    if(buffers.has(name))return Promise.resolve(buffers.get(name));
    if(pending.has(name))return pending.get(name);
    const job=fetchBuffer(entry.file+'?v='+entry.hash).then(b=>{
      if(entry.loop)smoothLoopSeam(Array.from({length:b.numberOfChannels},(_,c)=>b.getChannelData(c)),b.sampleRate,entry.loopStart,entry.loopEnd);
      buffers.set(name,b);return b;
    }).catch(err=>{console.warn('[sound]',err);return null}).finally(()=>pending.delete(name));
    pending.set(name,job);
    return job;
  }
  function fade(voice,seconds,at=now()){
    const g=voice.gain.gain;
    g.cancelScheduledValues(at);g.setTargetAtTime(0,at,seconds/3);
    try{voice.source.stop(at+seconds*1.6)}catch{}
  }
  function stopMusic(seconds=.8){request++;wanted=null;if(current&&ctx)fade(current,seconds);current=null}
  const pace=v=>60/v.beat.bpm;
  // The next first beat of a bar in the piece now playing.
  function nextBar(v,from){const p=pace(v),o=v.zero+(v.beat.down||0)*p,bar=p*v.beat.bar;return o+ceil((from-o)/bar)*bar}
  // A new piece comes in on the first beat of a bar, under a roll of the drums.
  function playMusic(name,{fadeIn=1,cue=false}={}){
    const entry=score[name];
    if(!entry||wanted===name&&(current||pending.has(name)))return;
    wanted=name;
    if(!ctx||settings.muted)return;
    const id=++request;
    loadTrack(name).then(buffer=>{
      if(!buffer||id!==request||settings.muted)return;
      const sting=!entry.loop,old=current,t=now()+.02;
      const turn=cue&&old?.beat&&entry.beat,when=turn?nextBar(old,t+.55):t,kin=turn&&entry.sync&&entry.sync===score[old.name].sync;
      if(old)fade(old,sting?.25:kin?.5:turn?.22:max(.35,fadeIn),when);
      const source=ctx.createBufferSource(),g=gain(0);
      source.buffer=buffer;source.connect(g).connect(n.duck);
      const loud=entry.gain??1;
      if(kin){g.gain.setValueAtTime(0,when);g.gain.linearRampToValueAtTime(loud,when+.3)}
      else if(turn||sting)g.gain.setValueAtTime(loud,when);else{g.gain.setValueAtTime(.0001,when);g.gain.linearRampToValueAtTime(loud,when+max(.03,fadeIn))}
      const span=entry.loopEnd-entry.loopStart,skip=kin?(when-old.zero+old.beat.first)%span:entry.hook?entry.hook-(turn?.012:0):turn?entry.beat.first+(entry.beat.down||0)*60/entry.beat.bpm-.012:0;
      if(entry.loop){source.loop=true;source.loopStart=entry.loopStart;source.loopEnd=entry.loopEnd;source.start(when,entry.loopStart+skip)}
      else source.start(when);
      const voice={name,source,gain:g,beat:entry.beat,seam:entry.seam,zero:when-skip+(entry.beat?.first||0)};
      if(kin){drum('taiko',when,.5,.85);drum('bo',when,.3)}
      else if(turn){const h=pace(old)/(old.beat.bpm>150?1:2);for(let i=4;i>0;i--)drum('taiko',when-h*i,.34+.08*(4-i),.94);drum('taiko',when,.62,.85);drum('bo',when,.48);drum('gong',when,.32)}
      source.onended=()=>{if(current===voice)current=null};
      current=voice;drumAt=-1;
      for(const k of [...buffers.keys()])if(k!==name&&!keep.has(k))buffers.delete(k);
    });
  }
  // What the fight is going to need next, so a change of music never waits for the network.
  function expect(names){keep=new Set(names.filter(Boolean).slice(0,small?2:4));if(ctx&&!settings.muted)for(const k of keep)loadTrack(k)}
  function duck(level,hold=0,release=1){if(!ctx)return;ease(n.duck.gain,level,.03);duckEnd=now()+hold;duckBack=release}
  function take(id){const takes=kit.sounds[id],i=((turn.get(id)??floor(rand()*takes.length))+1+(takes.length>3?floor(rand()*2):0))%takes.length;turn.set(id,i);return takes[i]}
  function drum(id,when,level,rate=1){
    if(!sprite||when<now())return;
    const [start,length]=take(id),s=ctx.createBufferSource(),g=gain(level*(.92+rand()*.12));
    s.buffer=sprite;s.playbackRate.value=rate*(.985+rand()*.03);s.connect(g).connect(n.drums);s.start(when,origin+start,length);s.onended=()=>g.disconnect();
  }
  // War drums laid on the beat of whatever is playing.
  function march(){
    const v=current;
    if(!v?.beat||!sprite||paused||slow.value<.6)return;
    // Very fast pieces are felt in pairs of beats.
    const p=pace(v),two=v.beat.bpm>150?2:1,step=p*two/2,o=v.zero+(v.beat.down||0)*p,t=now()+.16,total=v.beat.beats/two*2;
    let k=ceil((now()+.02-o)/step);if(k<=drumAt)k=drumAt+1;
    for(;o+k*step<t;k++){
      drumAt=k;if(k<0)continue;
      const at=o+k*step,i=k%8,left=total-k%total,hot=beats[heat];
      if(v.seam&&heat&&left<=8){drum('taiko',at,fill[8-left]*.36,.92);continue}
      if(v.seam&&heat&&k&&k%total===0){drum('taiko',at,.6,.82);drum('bo',at,.4)}
      const level=hot[i];
      if(level)drum('taiko',at,level*(heat===3?.26:.2),i%4===0?.86:1.04);
      
      if(heat===3&&k%16===0)drum('hey',at,.3);
      if(heat===3&&k%32===0)drum('bo',at,.3);
    }
  }
  function voice(id,{gain:level=1,rate=1,delay=0,pan=0}={}){
    if(!kit.sounds[id]||!sprite||settings.muted)return false;
    const own=menu.has(id);if(paused&&!own)return false;
    const rule=rules[id]||{},[start,length]=take(id),s=slow.value;
    const speed=rate*2**((rand()*2-1)*(rule.pitch||0)/12)*(s<.95&&!own?.74+.26*s:1),when=now()+delay;
    const handle={},ok=limit.request(id,when,length/speed,handle);
    if(!ok.ok)return false;
    ok.steal?.stop?.();
    const source=ctx.createBufferSource(),g=gain(level*(own?1:1+(rand()-.5)*.2));
    source.buffer=sprite;source.playbackRate.value=speed;source.connect(g);
    let out=g;
    if(pan&&ctx.createStereoPanner){out=ctx.createStereoPanner();out.pan.value=max(-.8,min(.8,pan));g.connect(out)}
    out.connect(own?n.ui:light.has(id)?n.small:n.sfx);if(!own)out.connect(n.send);
    source.start(when,origin+start,length);
    handle.stop=()=>{try{g.gain.setTargetAtTime(0,now(),.014);source.stop(now()+.08)}catch{}};
    source.onended=()=>{limit.release(handle);source.disconnect();g.disconnect();out.disconnect()};
    return true;
  }
  // Long beds fade in with what surrounds the hero: soldiers, hooves, wind, water.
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
  function surroundings(dt){
    const level=scene.quiet?0:1,here=around[scene.place]||{wind:.4},pace=scene.speed||0;
    for(const name of ['wind','water','night','birds','fire'])bed(name,(here[name]||0)*level);
    bed('battle',level*min(.85,max(0,(scene.crowd||0)-3)*.045));
    bed('gallop',scene.mounted&&pace>2?min(.9,.35+pace*.05):0);
    if(!scene.mounted&&!scene.air&&pace>1.5){walk+=dt*pace;if(walk>2.15){walk=0;voice('step',{gain:.3})}}
  }
  // Spoken lines: one file a battle, one voice at a time, and the band plays under it.
  let talk=null,book=null,bookName='';
  function hush(){if(talk){const {s,g}=talk;talk=null;try{g.gain.setTargetAtTime(0,now(),.03);s.stop(now()+.15)}catch{}part(1)}}
  // The clash steps back while somebody talks.
  const part=k=>{if(ctx)ease(n.sfx.gain,settings.sfx*k,k<1?.05:.25)};
  function lines(entry){if(!entry||!ctx||bookName===entry.file)return;bookName=entry.file;book=null;fetchBuffer(entry.file+'?v='+entry.hash).then(b=>{if(bookName===entry.file)book=b}).catch(()=>{bookName=''})}
  function speak([start,length],{gain:level=1,delay=0,under=.5}={}){
    if(!book||settings.muted||paused)return false;hush();
    const s=ctx.createBufferSource(),g=gain(level*settings.sfx*1.5),air=gain(.10);s.buffer=book;s.connect(g);g.connect(n.master);g.connect(air).connect(n.echo);
    s.start(now()+delay,start,length);duck(under,delay+length-.1,.7);part(.62);const me=talk={s,g};s.onended=()=>{g.disconnect();air.disconnect();if(talk===me){talk=null;part(1)}};return true;
  }
  const api={
    speak,hush,lines,get talking(){return !!talk},
    playMusic,stopMusic,expect,duck,
    unlock(){
      unlocked=true;
      try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
      if(!ctx&&Context){ctx=new Context();build()}
      if(!ctx||settings.muted)return Promise.resolve(false);
      loadSprite();
      if(wanted&&!current){const w=wanted;wanted=null;playMusic(w)}
      return Promise.resolve(ctx.state==='running'||ctx.resume()).then(()=>loading).then(()=>true,()=>false);
    },
    play:(id,o)=>voice(id,o),
    ui:()=>voice('press'),
    // 0 quiet, 1 a long chain, 2 a very long one, 3 she has lost her temper.
    set heat(v){heat=max(0,min(3,v|0))},get heat(){return heat},
    update(real,scale=1,around={}){
      if(!ctx)return;
      scene=around;slow.update(max(0,real||0),scale);
      const t=now();
      if(duckEnd&&t>=duckEnd){duckEnd=0;n.duck.gain.setTargetAtTime(1,t,duckBack/3)}
      march();surroundings(real);
    },
    setPaused(value){
      paused=!!value;
      if(!ctx)return;
      ease(n.sfx.gain,settings.sfx*(paused?0:1),.05);ease(n.veil.frequency,paused?800:20000,.09);ease(n.duck.gain,paused?.6:1,.12);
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
      limit.clear();slow.value=1;slow.below=0;scene={};duckEnd=0;heat=0;
      if(ctx){ease(n.duck.gain,1,.1);for(const name of beds.keys())bed(name,0)}
    },
    state:()=>({muted:settings.muted,music:settings.music,sfx:settings.sfx,unlocked,track:current?.name??null,wanted,heat,sfxReady:!!sprite,
      voices:limit.active.length,loaded:[...buffers.keys()],beds:[...beds].filter(([,b])=>b.level).map(([k])=>k)}),
    get context(){return ctx},get out(){return n?.glue}
  };
  if(doc){
    const wake=()=>{if(ctx&&unlocked&&!settings.muted&&!doc.hidden&&ctx.state!=='running')ctx.resume()?.catch?.(()=>{})};
    doc.addEventListener('visibilitychange',()=>{if(ctx&&doc.hidden)ctx.suspend();else wake()});
    for(const type of ['pointerdown','touchend','keydown'])doc.addEventListener(type,()=>{if(!unlocked)api.unlock();wake()},{passive:true});
  }
  return api;
}

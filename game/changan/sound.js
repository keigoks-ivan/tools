import { scoreBar } from './score.js';

// Original score and effects. All time is AudioContext time so the same cue
// sheet works for an offline film render and for the interactive opening.
export function soundtrack(ctx) {
  const rate=ctx.sampleRate;
  let seed=742;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const signal=()=>2*random()-1;
  function buffer(seconds,channels=1) {
    return ctx.createBuffer(channels,Math.ceil(rate*seconds),rate);
  }
  const air=buffer(3.73), noise=air.getChannelData(0);
  for(let i=0;i<noise.length;i++)noise[i]=signal();

  // Independent reflected fields, with the highs dying out first.
  const room=buffer(2.65,2);
  for(let channel=0;channel<2;channel++) {
    const a=room.getChannelData(channel);
    let low=0;
    for(let i=Math.floor(rate*(.032+.007*channel));i<a.length;i++) {
      const t=i/rate, n=signal();
      low+=.19*(n-low);
      a[i]=(.76*low+.24*n*Math.exp(-t*4))*Math.exp(-t*2.56);
    }
    for(const [t,g] of [[.027,.8],[.051,.53],[.089,.41],[.121,.37]])a[Math.floor((t+channel*.009)*rate)]=g;
  }
  const master=ctx.createGain(), safety=ctx.createDynamicsCompressor();
  safety.threshold.value=-7; safety.knee.value=5; safety.ratio.value=4;
  safety.attack.value=.003;safety.release.value=.14;
  master.connect(safety);safety.connect(ctx.destination);
  const music=ctx.createGain(),effects=ctx.createGain();
  const focus=ctx.createGain();
  let sfxLevel=1;
  music.connect(focus);focus.connect(master);effects.connect(master);
  function levels(score,sfx){
    sfxLevel=sfx;
    music.gain.setTargetAtTime(score,ctx.currentTime,.018);
    effects.gain.setTargetAtTime(sfx,ctx.currentTime,.018);
  }
  function bus(level,dest=effects) {
    const output=ctx.createGain(), wet=ctx.createConvolver(), mix=ctx.createGain();
    wet.buffer=room;
    mix.gain.value=level;
    wet.connect(mix);mix.connect(output);output.connect(dest);
    return {output,wet,sources:new Set()};
  }
  const game=bus(.16);
  let film=[],score=null,ambience=null;
  const reed=ctx.createPeriodicWave(new Float32Array(6),new Float32Array([0,1,.19,.125,.045,.027]));
  const lowBow=ctx.createPeriodicWave(new Float32Array(10),new Float32Array([0,1,.51,.28,.18,.12,.06,.04,.023,.012]));

  // Short, inharmonic plucked string. Each mode decays through a different
  // length of time. Reuse one sample at neighbouring pitches in the score.
  const pluck=buffer(3.1), pcm=pluck.getChannelData(0);
  for(let k=1;k<=17;k++) {
    const partial=293.665*k*Math.sqrt(1+.000065*k*k);
    const w=Math.PI*2*partial/rate, c=Math.cos(w), s=Math.sin(w);
    const fall=Math.exp(-(1.85+k*.64)/rate);
    let a=.72*Math.sin(k*1.2)/k, b=0;
    for(let i=0;i<pcm.length;i++) {
      pcm[i]+=b;
      const next=(a*c-b*s)*fall;
      b=(b*c+a*s)*fall;a=next;
    }
  }
  for(let i=0;i<pcm.length;i++)pcm[i]+=signal()*.083*Math.exp(-i/(rate*.012));

  function cue(track,start,offset=0) {
    function voice(src,node,t,d,volume,attack,pan,send,hold) {
      const at=start+t, env=ctx.createGain(), out=ctx.createStereoPanner();
      // Keep the original spread at centre and narrow it near either ear.
      out.pan.value=offset+(1-Math.abs(offset))*pan;
      env.gain.setValueAtTime(0,at);
      env.gain.linearRampToValueAtTime(volume,at+attack);
      if(hold>attack)env.gain.setValueAtTime(volume,at+hold);
      const release=Math.max(hold,attack);
      env.gain.exponentialRampToValueAtTime(volume*.061,at+release+.65*(d-release));
      env.gain.exponentialRampToValueAtTime(.00001,at+d);
      node.connect(env);env.connect(out);out.connect(track.output);
      if(send) {
        const gain=ctx.createGain();gain.gain.value=send;
        out.connect(gain);gain.connect(track.wet);
      }
      track.sources.add(src);
      src.onended=()=>track.sources.delete(src);
      if(src.buffer===air)src.start(at,random()*2.81);
      else src.start(at);
      src.stop(at+d+.012);
    }
    function tone(t,f,d,volume,attack=.004,pan=0,send=.4,end=f,wave=null,hold=0) {
      const o=ctx.createOscillator();
      if(wave)o.setPeriodicWave(wave);
      o.frequency.setValueAtTime(f,start+t);
      if(end!==f)o.frequency.exponentialRampToValueAtTime(end,start+t+Math.min(d*.48,.41));
      voice(o,o,t,d,volume,attack,pan,send,hold);
      return o;
    }
    function wind(t,f,to,d,gain,attack,pan=0,send=.3,q=1,hold=0) {
      const s=ctx.createBufferSource(), band=ctx.createBiquadFilter();
      s.buffer=air;s.loop=true;s.connect(band);
      band.type='bandpass';band.Q.value=q;
      band.frequency.setValueAtTime(f,start+t);
      band.frequency.exponentialRampToValueAtTime(to,start+t+d*.85);
      voice(s,band,t,d,gain,attack,pan,send,hold);
    }
    function droplets(t,level){
      const src=ctx.createBufferSource();
      src.buffer=bubbles();src.playbackRate.value=.95+.1*random();
      voice(src,src,t,1,level,.002,0,.35,.87);
    }
    function string(t,f,volume,pan=0) {
      const s=ctx.createBufferSource();
      s.buffer=pluck;s.playbackRate.value=f/293.665;
      voice(s,s,t,2.88*293.665/f,volume,.003,pan,.96,.078);
    }
    function bell(t,f,volume,d,pan=0) {
      for(const [pitch,level,length] of [[1,1,1],[1.009,.4,.81],[2.73,.23,.59],[4.29,.12,.37],[5.4,.071,.21]]) {
        tone(t,f*pitch,d*length,volume*level,.006,pan,.97);
      }
    }
    function drum(t,level) {
      tone(t,103,2.3,.48*level,.009,0,.81,52);
      tone(t,152,1.62,.23*level,.005,.12,.85,91);
      tone(t,211,.95,.12*level,.003,-.16,.81,157);
      wind(t,1290,174,.91,.85*level,.006,0,1,.71);
      wind(t,4567,997,.18,.32*level,.003,.05,.5);
    }
    function flute(t,f,d,gain,pan) {
      const o=tone(t,.986*f,d,gain,.105,pan,1.28,f,reed,.71*d);
      const cents=new Float32Array(54);
      for(let i=0;i<cents.length;i++){
        const v=i/(cents.length-1);
        cents[i]=6*v*Math.sin(31*v*d)-18*(1-v)**8+1.34*signal();
      }
      o.detune.setValueCurveAtTime(cents,start+t,d);
      wind(t,f*4,f*3,d,.049,.068,pan,1.2,2,d*.59);
    }
    function pad(t,f,d,volume) {
      // Pitch drift on the two bowed voices, with a softer open fifth.
      for(const side of [-1,1]){
        const o=tone(t,f*(1+.003*side),d,volume,.53,side*.43,.89,f,lowBow,d*.62);
        o.detune.setValueCurveAtTime([0,3*side,-2*side,0,2*side,0],start+t,d);
      }
      tone(t+.21,f*1.5,d-.21,volume*.82,.6,.18,.94,f*1.504,lowBow,d*.53);
    }
    function tap(t,level,pan) {
      tone(t,165,.49,level,.003,pan,.48,85);
      tone(t,293,.23,level*.51,.003,pan,.49,184);
      wind(t,3015,338,.18,level*1.58,.004,pan,.5,.74);
    }
    return {tone,wind,string,bell,drum,flute,pad,tap,droplets};
  }

  function release(track,fade) {
    if(!track)return;
    const now=ctx.currentTime;
    track.output.gain.cancelScheduledValues(now);
    track.output.gain.setTargetAtTime(0,now,fade/6);
    for(const src of track.sources)src.stop(now+fade);
    track.sources.clear();
  }
  function stopIntro() {
    for(const track of film)release(track,.08);
    film=[];
  }
  function intro() {
    stopIntro();silence();
    const t=ctx.currentTime;
    film=[bus(.54,music),bus(.44)];
    const {string,bell,flute,pad}=cue(film[0],t);
    const {tone,wind,drum,tap}=cue(film[1],t);
    for(const track of film){
      track.output.gain.setTargetAtTime(0,t+38.84,.13);
    }

    // The quiet workshop. Two short pulses rattle the phone against the desk.
    wind(0,319,196,12.5,.118,1.09,-.53,.27,.85,10.9);
    wind(0,586,808,12.3,.058,1.3,.41,.15,1.63,10.8);
    tone(0,50.1,12.54,.017,.88,0,.09,49.97,null,11);
    tone(.086,99.9,12.35,.01,1.6,.12,.06,100.3,null,11);
    bell(1.16,440,.056,5.85,-.24);
    for(const [at,d] of [[4.36,.152],[4.57,.192]]){
      tone(at,126,d,.068,.026,.31,.12,154,lowBow,d-.06);
      wind(at,780,516,d,.091,.023,.31,.09,3.4,d-.046);
    }
    string(5.42,220,.084,-.37);
    string(6.58,293.665,.061,.28);
    string(7.24,329.63,.048,.16);

    // Three dry wooden knocks. A fourth, centred in the glass, rings out in
    // inharmonic partials. They resolve to harmonics of D as the light peaks.
    for(const [at,level] of [[9.68,.133],[10.39,.107],[11.10,.146]]){
      tap(at,level,-.42);
      tone(at,361,.152,level*.57,.002,-.43,.12,326);
    }
    tap(12.88,.174,0);
    wind(12.88,5620,927,.26,.257,.002,0,.94);
    for(const [i,f] of [291,613,842,1193,1836,2270].entries()){
      const at=12.88+i*.012;
      const o=tone(at,f,2.66,.108/(1+i*.7),.004,i%2?-.32:.32,1.04);
      o.frequency.exponentialRampToValueAtTime(293.665*(i+1),t+14.96);
    }
    wind(13,172,3870,2.12,.25,1.91,-.33,.83,.83);
    wind(13.28,2610,196,1.83,.34,1.6,.48,.72,.62);
    tone(13.04,48.78,2.12,.14,1.85,0,.92,97.98,lowBow);

    // Open air after the flash. Keep the drum distant and the street empty.
    wind(15,676,143,1.82,.39,.035,0,1,.54);
    tone(15,78,1.83,.159,.037,0,.88,39);
    wind(15.04,634,961,24.47,.081,2.41,-.62,.39,1,22.5);
    wind(15,1282,491,24.54,.079,3.4,.67,.49,1.11,22);
    drum(16.45,.49);
    string(17.57,146.83,.141,-.43);
    string(18.21,220,.112,-.24);
    wind(17.95,156,1550,1.88,.135,1.13,.27,.83);

    // The city opens up. The phone's three notes return an octave higher.
    pad(18.78,73.416,4.16,.051);
    pad(21.96,97.999,4.33,.046);
    for(const [at,f,d,g] of [[19.2,440,1.02,.062],[20.36,587.33,.71,.054],[21.02,659.26,.92,.056],
      [21.96,587.33,.82,.054],[22.78,440,.7,.052],[23.41,391.995,1.63,.048]]){
      flute(at,f,d,g,.18);
    }
    const notes=[[19.2,146.83,1],[19.58,220,.54],[20.27,329.63,.46],[21.42,293.665,.74],
      [21.96,196,.82],[22.41,293.665,.47],[23.05,440,.52],[23.84,329.63,.54],[24.26,293.665,.48]];
    notes.forEach(([at,f,level],i)=>string(at,f,.14*level,i%2?.31:-.39));

    // Leave the close-up almost bare. The awning catches, then the paper lifts.
    wind(25.42,391,1875,1.57,.102,.54,-.47,.56,.78);
    wind(28.71,297,846,3.54,.184,1.02,.44,.74,.8);
    for(const [at,level] of [[29.32,.13],[29.57,.09],[30.06,.15],[31.35,.101]]){
      wind(at,1707,382,.29,level,.027,.52,.52,.73);
    }
    wind(32.02,1320,4080,.42,.13,.14,-.34,.21);
    wind(32.25,3121,836,.53,.125,.11,-.31,.16);
    bell(32.82,440,.032,3.64,-.23);

    // Chapter title. The last four beats lead directly into the street score.
    pad(33.79,110,3.22,.047);
    string(34.2,220,.124,-.43);
    string(34.73,293.665,.088,.16);
    string(35.64,329.63,.091,-.18);
    pad(36.34,73.416,3.36,.05);
    for(const [i,f] of [146.83,220,293.665,391.995].entries()){
      string(36.34+i*.79,f,.115-i*.012,i%2?.23:-.28);
    }
  }

  let scene='',bar=0,nextBar=0,nextWind=0,layer=0,quiet=false,clearAt=0;
  function silence(){
    release(score,.42);release(ambience,.38);
    scene='';score=ambience=null;clearAt=0;
  }
  // Each excursion has a four-bar motif. Leave space around playable strings.
  function journey(id,reading){
    if(id==='hanyuan')id='daming';
    const now=ctx.currentTime;
    if(scene!==id){
      silence();scene=id;bar=0;nextBar=now+.03;
      ambience=bus(.24);score=bus(.39,music);
      quiet=false;
    }
    if(quiet!==reading){
      score.output.gain.setTargetAtTime(reading?(id==='pingkang'?.08:.34):1,now,.17);
      quiet=reading;
    }
    if(now+.2<nextBar)return;
    nextBar=Math.max(now,nextBar);
    const a=cue(ambience,nextBar),v=cue(score,nextBar),k=bar++%4;
    const beat=id==='daming'?1.52:id==='qujiang'?1.27:1.11;
    const root={zhuque:146.83,qujiang:196,daming:110,pingkang:130.81}[id];
    const bass=root*[1,1.125,.75,1][k];
    a.wind(0,300,490,5.9,.113,.77,-.24,.61,1.2,3.25);
    v.pad(0,bass,5.31,.021);
    if(id==='qujiang'){
      a.wind(.07,1375,650,4.21,.076,.63,.36,.35,1.15,2.53);
      a.droplets(.51,.008);
      v.flute(.37,bass*2,1.92,.048,-.28);v.flute(2.51,root*(k%2?2.25:3),1.41,.04,.24);
    }else if(id==='daming'){
      if(!k)v.bell(.05,220,.056,6.2,-.34);
      v.drum(1.09,.056);v.string(2.96,bass*1.5,.085,.31);
    }else if(id==='pingkang'){
      v.string(.19,bass,.104,-.29);v.string(1.08+beat,bass*1.5,.078,.37);
      a.wind(.62,3800,2110,2.86,.04,.33,.45,.17,1.71);
    }else{
      streetAir(a,false);
      for(const [i,f] of [1,1.5,1.875,2.25].entries())v.string(i*beat,bass*f,.103,.11*i-.3);
    }
    nextBar+=4*beat;
  }
  function workroom(){
    update(null,true);
    const now=ctx.currentTime;
    if(!ambience){ambience=bus(.18);nextWind=now;}
    if(now+.18<nextWind)return;
    const v=cue(ambience,Math.max(now,nextWind));
    // Rain on the window and the hum of the lamp, on the effects bus.
    v.wind(0,870,1065,5.9,.17,.91,-.19,.24,.47,3.21);
    v.wind(0,5700,4900,5.7,.069,1.14,.24,.14,.56,3.26);
    v.tone(0,100,5.8,.022,.82,-.35,.2,100,null,3.43);
    for(let i=0;i<16;i++){
      const f=920+random()*2600;
      v.wind(random()*3.65,f,f*.68,.066+random()*.064,.038,.003,signal()*.7,.14,3);
    }
    nextWind=Math.max(now,nextWind)+3.65;
  }
  function streetAir(v,roof) {
    const pan=signal()*.74;
    v.wind(0,336,148,7,.09,1.68,pan,.73,.72,4.55);
    v.wind(.12,1500,790,6.5,roof?.115:.057,1.66,-pan,.52,1.24,3.7);
    // Canopies, distant courtyard bells and short bird calls, no human crowd.
    for(let i=0;i<4;i++)v.wind(1.32+i*.16,2357,740,.32,.052+random()*.062,.04,.62,.6,.62);
    if(layer%4===1){
      v.bell(.51,1174,.017,1.82,-.59);
      v.bell(.95,880,.021,2.44,-.49);
    }
    if(layer%5===0){
      for(const offset of [0,.2,.56])
        v.tone(2.25+offset,2200+random()*310,.154,.009,.026,pan,.82,3400+random()*320);
    }
    layer++;
  }
  // Schedule whole bars against the audio clock. There is only one
  // scheduler: the game loop, including while a menu is open.
  function update(state,paused=false) {
    const now=ctx.currentTime;
    if(film.length)return;
    let wanted='title';
    if(state){
      const near=state.echoes.some(e=>e.alive&&Math.hypot(e.p.x-state.p.x,e.p.z-state.p.z)<(scene==='combat'?18:13));
      if(near&&!paused)clearAt=now+2.1;
      if(state.dead)wanted='down';
      else if(state.ending&&paused)wanted=state.ending;
      else if(!state.ended&&(clearAt>now||(near&&scene==='combat')))wanted='combat';
      else wanted='explore';
      if(!ambience){ambience=bus(.27);nextWind=now;layer=0;}
      if(now+.2>=nextWind){
        nextWind=Math.max(now,nextWind);
        streetAir(cue(ambience,nextWind),state.p.y>1.8);
        nextWind+=4.48;
      }
    }
    const soften=paused&&wanted!=='stay'&&wanted!=='return'&&wanted!=='down';
    if(wanted!==scene){
      release(score,wanted==='combat'?.51:1.06);
      scene=wanted;score=bus(.45,music);bar=0;nextBar=now+.02;
      score.output.gain.setValueAtTime(.03,now);
      score.output.gain.setTargetAtTime(soften?.43:1,now,.085);
    }else if(quiet!==soften)score.output.gain.setTargetAtTime(soften?.43:1,now,.13);
    quiet=soften;
    if(now+.32>=nextBar){
      nextBar=Math.max(now,nextBar);
      nextBar+=scoreBar(cue(score,nextBar),scene,bar++);
      if(scene==='stay'||scene==='return')nextBar=Infinity;
    }
  }

  // Small air bubbles ring for just a few cycles. Bake the bubble cloud
  // once on demand. Larger droplets arrive later in loose clusters.
  let spray;
  function bubbles(){
    if(spray)return spray;
    spray=buffer(.98);
    const pcm=spray.getChannelData(0);
    for(let i=0;i<496;i++){
      const splash=i<420,k=i%3;
      const t=splash?.032+.493*random()**1.7:[.431,.59,.781][k]+.091*random()**2;
      const f=(splash?386:515)*Math.pow(9,random());
      const w=2*Math.PI*f/rate,at=Math.floor(rate*t);
      const n=Math.floor(.096*rate*Math.sqrt(454/f));
      let level=(.13+.87*random())*(splash?1:.71)*(1-.65*t);
      const decay=Math.exp(-5.9/n),shift=random()*.043/n;
      for(let j=0;j<n;j++){
        pcm[at+j]+=level*Math.min(1,j*7*w)*Math.sin(j*w*(1+j*shift));
        level*=decay;
      }
    }
    return spray;
  }
  function ripples(v,t,gain,impact){
    if(impact){
      v.tone(t,164,.154,.081*gain,.005,0,.27,81);
      v.wind(t,3050,1093,.227,.187*gain,.004,0,.28,.9);
      v.wind(t+.011,629,179,.347,.225*gain,.014,.06,.38,.75);
    }
    v.droplets(t,.032*gain);
    v.wind(t+.031,1540,1930,.57,.078*gain,.043,-.07,.32,.78);
    v.wind(t+.117,3810,2180,.734,.078*gain,.096,.083,.29,.71);
  }

  const last=new Map();
  let foot=1,chain=0,focusUntil=0,focusLevel=1;
  function play(name,side=0) {
    const now=ctx.currentTime;
    const gap=name==='step' ? .086 : name==='hit' ? .058 :
      name==='ward'||name==='shatter'||name==='streak' ? .072 : .036;
    const elapsed=now-(last.get(name)??-1);
    if(elapsed<gap)return;
    last.set(name,now);
    const offset=Number.isFinite(side)?Math.max(-1,Math.min(1,side)):0;
    const v=cue(game,now,offset);
    const {tone,wind,string,bell,drum}=v;
    const r=1+.073*signal(),pan=.29*signal();
    // Let close sounds emerge from the music without touching the
    // user's level, the ambience, or any other effect's dynamics.
    function space(gain,hold){
      if(now<focusUntil&&gain>focusLevel)return;
      focusUntil=now+hold;focusLevel=gain;
      focus.gain.cancelScheduledValues(now);
      focus.gain.setTargetAtTime(1-(1-gain)*sfxLevel,now,.023);
      focus.gain.setTargetAtTime(1,now+hold,.21);
    }
    if(typeof name==='string'&&name.startsWith('hush'))space(.62,.89);
    if(/^qin[0-6]$/.test(name)){
      const f=[130.81,146.83,174.61,196,220,261.63,293.66][Number(name.at(-1))];
      string(0,f,.31,offset);tone(.001,f*2,.79,.042,.002,offset,.76,f*2.002);
      wind(.001,2371,824,.082,.087,.003,offset,.45);return;
    }
    switch(name){
      case 'step':
        foot*=-1;
        wind(0,286*r,93,.18,.221,.009,.17*foot);
        wind(.018,2911*r,613,.194,.097,.014,.22*foot);
        tone(.014,117*r,.129,.061,.012,0,0,74);
        break;
      case 'run':
        foot*=-1;
        wind(0,422*r,84,.174,.33,.006,.18*foot,.17);
        tone(.006,133*r,.137,.11,.006,.16*foot,.13,69);
        wind(.012,3167*r,973,.154,.155,.009,.24*foot);
        wind(.062,1129*r,418,.18,.09,.038,-.23*foot);
        break;
      case 'tile':
        foot*=-1;
        tone(0,221*r,.136,.087,.004,.16*foot,.25,136);
        wind(.01,2520,873,.132,.18,.006,.23*foot);
        tone(.022,886*r,.172,.026,.002,.21*foot,.54,855*r);
        break;
      case 'grip':
        wind(0,1647*r,528,.17,.27,.004,-.21);
        tone(.006,251*r,.17,.086,.005,-.22,.46,114);
        wind(.062,3383,363,.19,.19,.009,.13);
        tone(.066,207*r,.13,.057,.005,.13,.4,119);
        break;
      case 'climb':
        wind(0,327*r,1866,.37,.25,.048,-.21);
        wind(.075,1971,240,.36,.2,.089,.3);
        break;
      case 'land':
        wind(0,865,119,.34,.38,.008);
        tone(.002,152*r,.26,.14,.006,0,.33,59);
        wind(.049,4511,1724,.28,.13,.035,pan);
        break;
      case 'jump':
        wind(0,224,1343,.46,.247,.076,.11);
        wind(.025,1713,570,.278,.129,.048,-.23);
        tone(0,88,.26,.069,.009,0,.12,137);
        break;
      case 'drum':
        drum(0,.56);break;
      case 'gong':
        bell(0,261.6,.122,3.8);
        for(const mul of [1.47,2.03,2.97,3.41])tone(.01,261.6*mul,1.72,.053,.011,.04,.55,262.1*mul);
        break;
      case 'poolOpen':
        space(.53,.87);
        string(0,440,.103,-.27);
        string(.075,587.33,.123,-.11);
        string(.146,880,.092,.14);
        ripples(v,.23,.61,false);
        break;
      case 'tileToss':
        space(.73,.86);
        wind(0,2183*r,849,.119,.126,.007,-.09,.16);
        tone(.018,942*r,.133,.031,.002,-.04,.22,891*r);
        tone(.023,1798*r,.127,.012,.002,-.04,.22);
        wind(.023,542*r,2520,.283,.162,.086,.04,.17,.71);
        wind(.119,1320,486,.238,.111,.049,.069,.13);
        break;
      case 'tileSplash':
        ripples(v,0,1,true);
        break;
      case 'flagHit0':
      case 'flagHit1':
      case 'flagHit2':{
        space(.61,.57);
        const f=[392,493.883,587.33][Number(name.at(-1))];
        // Cloth gives first. The slat catches, then bounces on its ties.
        wind(0,1410,321,.29,.252,.018,-.09,.23,.72);
        wind(.124,290,1312,.37,.143,.051,.09,.24);
        wind(.344,610,381,.32,.104,.035,-.06,.19,.82);
        for(const [at,level] of [[.015,1],[.142,.44],[.222,.19]]){
          tone(at,217*r,.177,.053*level,.002,0,.26,172*r);
          wind(at,3641,986,.103,.164*level,.003,.032,.27,.84);
        }
        tone(.029,f,1.14,.089,.003,0,.58);
        tone(.03,f*2.69,.42,.033,.002,0,.51);
        tone(.032,f*4.93,.23,.013,.003,0,.47);
        string(.045,f,.048,.04);
        break;
      }
      case 'cakeWin':
        space(.24,2.23);
        // Answer the three banners with a turn back to the market theme.
        for(const [i,f] of [392,493.883,587.33,880].entries())
          string(i*.135,f,.128-i*.008,i*.159-.24);
        v.flute(.41,783.99,.467,.028,.12);
        v.flute(.817,659.255,.246,.026,.15);
        v.flute(1.019,587.33,.83,.035,.12);
        string(.445,195.998,.124,-.17);
        string(.582,587.33,.067,.23);
        string(.777,293.665,.091,-.27);
        string(1.02,220,.111,-.09);
        string(1.402,493.883,.093,.26);
        string(1.572,293.665,.15,-.26);
        string(1.646,440,.085,.17);
        bell(1.691,587.33,.042,1.45,.03);
        break;
      case 'hushCloth':
        wind(0,397*r,679,.51,.109,.101,-.06,.21,.85,.142);
        wind(.104,1254,666,.529,.089,.125,.073,.22,.72);
        for(const [at,level] of [[.121,.93],[.316,.56],[.709,1],[.775,.49]]){
          wind(at,495*r,223,.22,.183*level,.015,.05,.21,.66);
          wind(at+.014,1563,735,.23,.108*level,.027,-.05,.19,.91);
        }
        wind(.618,1090*r,428,.568,.103,.087,-.06,.2,.72,.145);
        break;
      case 'hushWater':
        ripples(v,0,.68,false);
        break;
      case 'hushBell':
        wind(0,4314,1510,.051,.096,.002,0,.3,1.43);
        bell(.006,987.77,.037,1.49);
        tone(.009,1728.6,.947,.015,.004,0,.49);
        bell(.391,990.1,.018,.98,.037);
        break;
      case 'hushKnock':
        for(const [at,level] of [[0,.86],[.217,.64],[.702,1]]){
          const f=227+7*signal();
          tone(at,f,.237,.051*level,.003,0,.36,f*.977);
          tone(at,f*1.63,.135,.042*level,.002,0,.34);
          tone(at,f*3.61,.116,.018*level,.002,0,.27);
          wind(at,1687*r,927,.081,.197*level,.002,0,.29,.88);
          wind(at+.007,582,354,.162,.149*level,.005,0,.21,1.1);
        }
        break;
      case 'hushPaper':
        wind(.013,1740*r,3001,.47,.092,.135,-.06,.13,.82);
        wind(.325,3051,1864,.547,.059,.157,.031,.12,1.14);
        for(const at of [.087,.246,.283,.386,.51,.796,.833]){
          const length=.047+.049*random();
          wind(at,5442*r,2620,length,.054+.044*random(),.003,.08*signal(),.14,.83);
          wind(at+.004,904*r,624,length,.11,.003,.03,.17,1.4);
        }
        wind(.772,2356*r,630,.284,.064,.049,-.03,.21);
        break;
      case 'warIn':
        space(.43,1.01);
        drum(0,.237);
        drum(.329,.301);
        wind(.039,383,2618,.639,.202,.241,-.37,.52,.74);
        wind(.284,4726,984,.813,.147,.063,.34,.5,.86);
        tone(.361,117.3,.87,.07,.01,0,.43,78);
        tone(.394,927,.782,.031,.043,.26,.56,881);
        v.droplets(.304,.013);
        break;
      case 'ward':
        space(.52,.243);
        tone(0,158*r,.327,.216,.003,0,.18,98);
        tone(.007,239*r,.283,.124,.003,0,.27,224);
        tone(.009,419*r,.279,.068,.004,0,.33,412);
        tone(.011,1034*r,.171,.033,.003,.04,.28);
        wind(0,1936*r,231,.152,.316,.002,.02,.19,.77);
        wind(.013,557,201,.319,.302,.007,-.02,.21,.73);
        break;
      case 'shatter':
        space(.47,.355);
        wind(0,2987*r,531,.179,.312,.004,0,.28,.69);
        tone(.003,286*r,.261,.164,.003,0,.24,135);
        for(const [i,f] of [1141,1857,2074,3527,2506,3158,4368,2673].entries()){
          const at=.003+i*i*.0061,side=.39*signal(),gain=1-i*.097;
          tone(at,f*r,.452-i*.039,.048*gain,.002,side,.43,f*r*.988);
          wind(at,5437*r,2110,.119,.277*gain,.002,side,.31,.78);
        }
        wind(.154,1560,3617,.494,.117,.081,-.13,.31,.87);
        break;
      case 'rush':
        space(.69,.269);
        wind(0,237*r,1849,.298,.248,.072,-.33,.24,.59);
        wind(.092,1956*r,193,.302,.218,.036,.31,.31,.83);
        tone(.044,94*r,.266,.085,.022,0,.21,64);
        wind(.248,816,173,.188,.169,.007,.16,.15,.74);
        break;
      case 'streak':{
        space(.69,.235);
        chain=elapsed<.87?(chain+1)%5:0;
        const f=[293.665,329.628,392,440,587.33][chain];
        const side=chain%2?.18:-.18;
        wind(0,409*r,2136,.242,.224,.041,side,.15,.6);
        wind(.093,1894,738,.216,.189,.032,-side,.21,.65);
        tone(.041,f*.967,.342,.047,.043,-side,.38,f);
        tone(.049,f*2.01,.167,.022,.019,side,.29);
        break;
      }
      case 'closeup':
        // A low impact stretches into ringing metal, then the silhouette
        // scatters. Leave the final quarter-second of the shot clear.
        space(.118,1.18);
        clearAt=Math.min(clearAt,now+1.33);
        wind(0,2264,187,.265,.361,.004,0,.18,.68);
        wind(.015,584,172,.372,.271,.013,0,.26,.76);
        tone(0,163,.814,.293,.004,0,.23,46);
        tone(.007,268,.333,.138,.005,0,.23,97);
        tone(.027,89,.748,.179,.063,0,.18,58);
        wind(.094,164,2385,.566,.152,.331,-.216,.23,.67);
        for(const [i,f] of [587.33,914.7,1582.8,2309.7,3296].entries()){
          const at=.427+i*.0019;
          tone(at,f,.905-i*.088,.079/(1+i*.51),.005,i%2?.19:-.177,.36,f*.997);
        }
        tone(.438,593.7,.753,.032,.013,.05,.31);
        tone(.442,1554,.409,.015,.008,.021,.32);
        wind(.424,5144,2213,.133,.169,.003,.09,.31);
        for(const [i,at] of [.636,.692,.871,.919,1.026,1.128].entries()){
          const side=(i%2?-1:1)*(.13+i*.119);
          wind(at,1560+883*random(),4310,.184,.09-i*.006,.034,side,.16,.87);
          wind(at+.032,3821,1137,.15,.087-i*.007,.005,side,.13,.91);
        }
        break;
      case 'bowl0':
      case 'bowl1':
      case 'bowl2':{
        const i=Number(name.at(-1)),root=[392,493.88,659.26][i],side=(i-1)*.46;
        tone(0,root,1.26,.12,.003,side,.34,root*.997);
        tone(.001,root*2.67,.56,.055,.002,side,.33);
        wind(0,3833,1033,.084,.16,.001,side,.15);
        break;
      }
      case 'bowlwin':
        [392,494,659,988].forEach((f,i)=>bell(i*.144,f,.068,2.4));
        break;
      case 'cloth':
        wind(0,531,1528,.29,.26,.032,-.1);
        tone(.034,161,.32,.15,.006,0,.43,76);
        break;
      case 'glimpse':
        wind(0,1506,390,.54,.33,.033,.04);
        bell(.034,587.33,.077,1.59);
        break;
      case 'witness':
        wind(0,186,949,.88,.19,.096,0);
        [392,587,783].forEach((f,i)=>bell(.093*i,f,.061,2.7));
        break;
      case 'dodge':
        wind(0,491,2276,.24,.22,.073,-.33);
        wind(.084,2128,173,.315,.28,.097,.31);
        break;
      case 'draw':
        wind(.035,628,2330,.224,.211,.044,-.2);
        tone(.109,783*r,.264,.052,.013,.12,.39,1217*r);
        bell(.17,1567,.028,.35,.27);
        break;
      case 'sheathe':
        wind(.025,1610,449,.172,.145,.022,.19);
        tone(.217,297*r,.109,.073,.004,-.12,.26,189);
        break;
      case 'ready':
        bell(0,1174.66,.057,.88,0);
        tone(.015,587.33,.313,.043,.018,0,.36,880);
        break;
      case 'gather':
        tone(0,287,.29,.056,.19,-.21,.82,433);
        wind(0,617,3274,.27,.17,.178,.11);
        break;
      case 'loom':
        for(const t of [.32,1.28,2.36]){
          wind(t,731,182,.23,.19,.005,-.4,.87);
          tone(t,236,.16,.074,.002,-.41,.89,161);
          wind(t+.19,2548,715,.42,.102,.089,.24,.91);
          tone(t+.51,348,.15,.06,.004,.34,.9,217);
        }
        break;
      case 'return':
        wind(0,170,2763,1.3,.205,.91,-.28);
        bell(.95,440,.075,4.51,.24);
        break;
      case 'fall':
        drum(0,.49);
        tone(.045,141,1.46,.137,.013,-.1,.92,41);
        break;
      case 'swish':
        wind(0,181*r,2347,.304,.49,.096,-.44,.31,.81);
        wind(.053,2255*r,422,.36,.336,.079,.44,.41,.79);
        tone(.056,307*r,.221,.068,.035,pan,.34,82);
        break;
      case 'hit':
        wind(0,3047*r,316,.226,.41,.002,pan,.51,.68);
        tone(.001,193*r,.313,.231,.004,0,.55,63);
        tone(.004,887*r,.296,.062,.002,-pan,.84,639*r);
        break;
      case 'cast':
        string(0,586*r,.148,pan);
        wind(0,4462,473,.371,.317,.006,pan,.39);
        tone(.014,934*r,.412,.074,.039,-pan,.43,1692*r);
        break;
      case 'burst':
        drum(0,.75);
        wind(.006,332,4516,.951,.38,.085,.37,.77);
        for(let i=0;i<4;i++)bell(.037*i,293.665*(1+.5*i),.039,2.23,signal()*.65);
        break;
      case 'lamp':
        wind(0,490,2170,.25,.136,.041,-.11,.32);
        string(.073,493.883,.078,-.18);
        bell(.181,659.255,.035,1.56,.18);
        break;
      case 'knock3':
      case 'knock1':
        for(const t of name==='knock3'?[0,.31,.66]:[0]){
          const f=203+10*signal(),side=name==='knock3'?-.25:.12;
          tone(t,f,.154,.087,.004,side,.23,f*.86);
          tone(t,f*2.11,.101,.061,.002,side,.18,f*1.93);
          wind(t,1530,572,.102,.228,.003,side,.29,.71);
        }
        break;
      case 'paper':
        wind(.39,2390,408,.64,.096,.17,-.15,.3);
        wind(.81,3462,1070,.41,.052,.04,.19,.3);
        break;
      case 'drop':
        for(const t of [.53,1.64]){
          tone(t,629,.15,.037,.004,.07,.86,1210);
          wind(t,1312,288,.26,.05,.003,.17,.6);
        }
        break;
      case 'chime':
        bell(.64,1046.5,.051,1.95,-.17);
        bell(1.59,784,.037,1.35,.24);
        break;
      case 'gate':
        drum(.44,.25);
        wind(.12,109,254,2.4,.15,.45,.33,.78);
        break;
      case 'echo':
        string(0,293.665,.123,-.23);
        string(.146,440,.108,.18);
        bell(.286,587.33,.054,2.41,.33);
        break;
      case 'switch':
        wind(0,1230,2500,.241,.114,.034,pan);
        string(.027,880,.101,pan);
        break;
      case 'page':
        wind(0,2410*r,1350,.092,.095,.007,pan);
        tone(0,612*r,.085,.026,.004,0,.06,428);
        break;
      case 'open':
        wind(0,2130,561,.256,.117,.022,-.31);
        string(.009,391.995,.113,.19);
        break;
    }
  }
  function mute(value) {
    const t=ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setTargetAtTime(value?0:1,t,.012);
  }
  return {intro,stopIntro,play,mute,levels,update,workroom,journey,silence};
}

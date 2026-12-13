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
  music.connect(master);effects.connect(master);
  function levels(score,sfx){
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

  function cue(track,start) {
    function voice(src,node,t,d,volume,attack,pan,send,hold) {
      const at=start+t, env=ctx.createGain(), out=ctx.createStereoPanner();
      out.pan.value=pan;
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
    return {tone,wind,string,bell,drum,flute,pad,tap};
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
    film=[bus(.54,music),bus(.54)];
    const {string,bell,drum,flute}=cue(film[0],t);
    const {tone,wind}=cue(film[1],t);
    for(const track of film){
      const gain=track.output.gain;
      gain.setValueAtTime(1,t);
      gain.setValueAtTime(1,t+23.4);
      gain.linearRampToValueAtTime(0,t+25.98);
    }

    // 0–6 s. Low ventilation in the workshop and one isolated ringing note.
    wind(0,319,196,7.62,.126,1.09,-.53,.27,.85,5.6);
    wind(0,586,808,7.18,.061,1.3,.41,.15,1.63,5.72);
    tone(0,60.1,7.88,.017,.88,0,.09,59.97,null,5.6);
    tone(.086,119.9,7.36,.01,1.6,.12,.06,120.3,null,5.3);
    bell(1.16,440,.077,5.85,-.24);
    wind(3.11,96,920,3.16,.21,2.57,.43,.88);
    tone(3.46,73.4,2.65,.106,2.26,0,.71,72.7);

    // The fracture's resonances spread apart, then converge on the cut.
    wind(6,5420,1130,.29,.59,.002,-.18,.89);
    tone(6,286,.24,.205,.002,0,.7,113);
    for(let i=0;i<19;i++){
      const when=6.017+i*i*.00232+random()*.023, pan=signal()*.91;
      const f=989+random()*3477;
      tone(when,f,.2+.86*random(),.054/(1+i*.193),.0015,pan,1.1,f*.987);
      wind(when,6452,2240,.106,.126/(1+i*.21),.002,pan,.53);
    }
    wind(6.26,172,3870,2.29,.38,1.94,-.33,.83,.83);
    wind(6.75,2610,196,1.77,.49,1.56,.48,.72,.62);
    tone(6.32,48.78,2.21,.18,1.82,0,.92,97.98,lowBow);
    for(let i=0;i<4;i++)tone(7+.11*i,146.8*(i+1),1.48-.11*i,.043,1.16-.11*i,signal()*.47,.92,147.6*(i+1));

    // 8.5–12 s. Dust, distant wind and one low market drum.
    wind(8.5,676,143,2.11,.61,.041,0,1,.54);
    tone(8.5,78,2.49,.23,.037,0,.88,39);
    wind(8.54,634,961,16.66,.081,2.41,-.62,.39,1,12);
    wind(8.48,1282,491,16.58,.079,3.4,.67,.49,1.11,11.2);
    drum(9.68,.92);
    string(10.83,146.83,.177,-.43);
    string(11.46,220,.125,-.24);
    wind(10.88,156,1550,2.26,.21,1.23,.27,.83);

    // 12–22 s. Paired, lightly detuned low strings below a five-note motif.
    const strings=cue(film[0],t);
    for(const [at,f,d] of [[11.76,73.416,5.12],[15.96,97.998,5.42],[20.92,73.416,4.67]]) {
      for(const side of [-1,1]) {
        strings.tone(at,f*(1+side*.003),d,.061,1.03,.43*side,.97,f,lowBow,d*.67);
        strings.tone(at+.23,f*1.501*(1-side*.003),d-.31,.043,1.27,-.57*side,.95,f*1.5,lowBow,d*.61);
      }
    }
    const tune=[146.83,196,220,293.665,329.628,391.995,440,587.33,659.255];
    const notes=[[12,3,1],[12.34,4,.43],[12.7,5,.57],[13.29,6,.8],
      [14,2,.63],[14.33,3,.41],[14.61,4,.53],[15.26,5,.79],[15.93,1,.85],
      [16.28,2,.64],[16.47,3,.42],[16.62,5,.47],[16.74,6,.49],[16.84,7,.62],
      [17.16,8,.49],[18,6,.48],[19.32,3,.64],[20.6,4,.49],[21.6,2,.43],[22.26,3,.88]];
    notes.forEach(([at,i,level],j)=>string(at,tune[i],.147*level,j%2 ? .31 : -.39));
    for(const [at,i,d,g] of [[12.12,6,1.34,.061],[13.36,7,1.26,.064],[14.49,8,.69,.056],
      [15.05,7,.84,.064],[15.83,6,1.27,.072],[17.13,5,2.43,.061],[19.47,4,1.23,.056],[20.56,3,2.45,.044]]) {
      flute(at,tune[i],d,g,.18);
    }
    // At the return to the traveller the opening pitch reappears in the distance.
    wind(21.16,1104,254,2.62,.183,.88,-.1,.68,.82);
    bell(22.32,440,.042,3.68,.35);
    string(23.44,146.83,.113,-.11);
  }

  let scene='',bar=0,nextBar=0,nextWind=0,layer=0,quiet=false,clearAt=0;
  function silence(){
    release(score,.42);release(ambience,.38);
    scene='';score=ambience=null;clearAt=0;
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

  const last=new Map();
  let foot=1;
  function play(name) {
    const now=ctx.currentTime;
    const gap=name==='step' ? .086 : name==='hit' ? .058 : .036;
    if(now-(last.get(name)??-1)<gap)return;
    last.set(name,now);
    const {tone,wind,string,bell,drum}=cue(game,now);
    const r=1+.073*signal(),pan=.29*signal();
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
  return {intro,stopIntro,play,mute,levels,update,silence};
}

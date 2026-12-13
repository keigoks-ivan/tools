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
      case 'drum':
        drum(0,.56);break;
      case 'gong':
        bell(0,261.6,.122,3.8);
        for(const mul of [1.47,2.03,2.97,3.41])tone(.01,261.6*mul,1.72,.053,.011,.04,.55,262.1*mul);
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
  return {intro,stopIntro,play,mute,levels,update,silence};
}

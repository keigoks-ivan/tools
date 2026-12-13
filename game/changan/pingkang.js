import * as T from 'three';
import { createArchitecture } from './architecture.js';
import { paint, instances } from './environment.js';

const { PI,sin,cos,abs }=Math;
const phrase=[2,4,5,5,3,2];
// Live gestures belong to the current scene and never enter the save file.
const gestures=new WeakMap();
const numerals='一二三四五六七';
const stringName=n=>numerals[n-1];
const gold='#f7cf89',jade='#91dacb';

// The melody is original. Marks in the blind, the ripples and the highlighted
// strings carry the same information, even when the game is muted.
function pullBlind(el,r,api){
  el.innerHTML=`<div style="display:flex;gap:14px;align-items:center">
    <div style="flex:1;position:relative;overflow:hidden;background:linear-gradient(130deg,#172325,#42413a);height:120px;border:1px solid #9f7345">
      <svg width="100%" height="100%" viewBox="0 0 245 120" aria-hidden="true">
        <path d="M5 116 Q38 53 83 0 M38 62 Q88 29 200 7 M135 27 Q182 26 241 50" stroke="#151d17" fill="none" stroke-width="3"/>
        ${[26,68,105,151,203].map((x,i)=>`<path transform="translate(${x} ${65-i*11})" d="M0 0Q26 -5 38 -23Q14 -18 0 0Q10 14 43 23Q34 9 0 0Q-11 2 -25 37Q-6 21 0 0" fill="#192625"/>`).join('')}
        ${phrase.slice(0,3).map((n,i)=>`<g transform="translate(${53+i*69} 117)"><path d="M0 0V-112" stroke="#cd9668"/>${Array.from({length:n},(_,k)=>`<ellipse cy="-${7+11*k}" rx="7" ry="4" fill="${jade}"/>`).join('')}</g>`).join('')}
      </svg>
      <div data-blind style="position:absolute;inset:0;background:repeating-linear-gradient(#53392b 0 1px,#b98857 2px 4px,#906340 5px 6px);border-bottom:8px solid #603f29"></div>
    </div>
    <button type="button" style="min-height:54px;padding:8px 14px">挽繩</button></div>
    <div style="margin:12px 0 5px;display:flex;align-items:center;gap:10px">
      <input type="range" min="0" max="100" aria-label="捲起竹簾" style="width:100%;cursor:pointer;accent-color:${gold}"/>
    </div><div aria-live="polite" style="color:${gold}"></div>`;
  const cord=el.querySelector('input'),btn=el.querySelector('button'),status=el.querySelector('[aria-live]');
  function pull(to){
    r.cord=Math.max(0,Math.min(100,Math.round(Number(to)||0)));
    cord.value=r.cord;
    el.querySelector('[data-blind]').style.height=(95-.91*r.cord)+'%';
    const open=r.cord>=90;
    btn.textContent=open?'記下繩結':'挽繩';
    status.textContent=open?'三股青絲上依次是二、四、五個結。':'向右拉動，或按「挽繩」升起竹簾。';
  }
  pull(r.cord);
  cord.oninput=()=>pull(cord.value);
  cord.onchange=()=>{api.sound('paper');api.save();};
  btn.onclick=()=>{
    if(r.cord>=90){api.finish();return;}
    api.sound('paper');pull(r.cord+34);api.save();
  };
}

function water(el,r,api){
  const pattern=phrase.slice(3);
  if(!Number.isInteger(r.beat)||r.beat<0||r.beat>=3)r.beat=0;
  el.innerHTML=`<div style="display:flex;gap:8px">
    ${[2,3,5].map(n=>`<button type="button" aria-label="叩${stringName(n)}紋盞" style="padding:5px;flex:1">
      <svg viewBox="0 0 92 92" style="width:100%;max-width:100px;display:block;margin:auto">
        <circle cx="46" cy="46" r="43" stroke="#edc68d" fill="#294849" stroke-width="4"/>
        ${Array.from({length:n},(_,i)=>`<circle cx="46" cy="46" r="${9+7*i}" stroke="#b2e3d7" stroke-width="1.8" fill="none"/>`).join('')}
        <path d="M17 27Q31 5 61 15" stroke="white" stroke-width="3" fill="none" opacity=".65"/>
      </svg>${stringName(n)}紋</button>`).join('')}
    </div><div aria-live="polite" style="color:${gold};margin-top:10px"></div>`;
  const status=el.querySelector('[aria-live]');
  const buttons=[...el.querySelectorAll('button')];
  function show(){
    buttons.forEach((b,i)=>b.style.backgroundColor=i>=3-r.beat?'#376258':'#262b2d');
    status.textContent='由多到少叩盞　'+pattern.map((n,i)=>r.beat>i?stringName(n):'○').join('　');
  }
  show();
  buttons.forEach((btn,i)=>btn.onclick=()=>{
    const n=[2,3,5][i];
    gestures.set(r,{cup:i});
    api.sound('bowl'+i,(i-1)*.5);
    btn.querySelector('svg').animate?.([{opacity:.35,transform:'scale(.84)'},{opacity:1,transform:'scale(1)'}],{duration:540});
    if(n!==pattern[r.beat]){
      status.textContent='水紋又散開了。接著叩'+stringName(pattern[r.beat])+'紋盞。';return;
    }
    r.beat++;show();api.save();
    if(r.beat===3)api.finish();
  });
}

function playQin(el,r,api){
  if(!Number.isInteger(r.played)||r.played<0||r.played>6)r.played=0;
  el.innerHTML=`<div style="display:flex;align-items:center;justify-content:space-between;gap:4px;margin-bottom:8px">
    <span style="font-size:1.08em;letter-spacing:.09em">${phrase.map((n,i)=>(i===3?'　':'')+`<span data-note>${stringName(n)}</span>`).join('')}　·</span>
    <button type="button" style="padding:7px 11px">聽全句</button></div>
    <div style="padding:7px 0;background:linear-gradient(98deg,#381f1a,#6f382b 30%,#2d1613 95%);border:1px solid #91684a;border-radius:12px">
      ${Array.from({length:7},(_,i)=>`<button type="button" aria-label="撥第${numerals[i]}弦" style="position:relative;background:transparent;display:flex;color:#fbe5ba;align-items:center;gap:10px;width:100%;min-height:34px;height:clamp(34px,4.9vh,47px);padding:1px 14px;border:0;text-align:left">
      ${numerals[i]}<span style="flex:1;height:${2.4-.21*i}px;background:linear-gradient(90deg,#b5916f,#ffeccb,#ae8c69);box-shadow:0 2px 3px #110b0b"></span></button>`).join('')}
    </div><div style="margin-top:8px;color:${gold}" aria-live="polite"></div>`;
  const [listen,...strings]=el.querySelectorAll('button');
  const marks=[...el.querySelectorAll('[data-note]')],status=el.querySelector('[aria-live]');
  let replay=0,ending=false;
  function show(){
    marks.forEach((m,i)=>{
      m.style.color=i<r.played?jade:i===r.played?gold:'#c4b9a8';
      m.style.textDecoration=i===r.played?'underline':'none';
    });
    status.textContent='已奏 '+r.played+' ／ 6 聲。照著繩結與水紋，依次撥弦。';
  }
  function pluck(n,pan=0){
    gestures.set(r,{string:n});
    api.sound('qin'+(n-1),pan);
    const btn=strings[n-1];
    btn.animate?.([{backgroundColor:'#ecbd7766'},{backgroundColor:'transparent'}],{duration:420});
    btn.querySelector('span').animate?.([4,-4,2,-1,.5,0].map(y=>({transform:'translateY('+y+'px)'})),{duration:360});
  }
  function after(ms,action){
    const id=replay;
    setTimeout(()=>{if(id===replay&&api.alive())action();},ms);
  }
  function reply(){
    ending=true;
    status.textContent='沈硯收手。廊下，竹簾微微一顫……';
    after(950,()=>{pluck(1,-.7);status.textContent='西廊傳來一聲低低的「一」。';});
    after(2180,api.finish);
  }
  show();
  if(r.played===6)reply();
  listen.onclick=()=>{
    if(ending)return;
    replay++;
    phrase.forEach((n,i)=>after(i*560,()=>pluck(n)));
  };
  strings.forEach((btn,i)=>btn.onclick=()=>{
    if(ending)return;
    replay++;pluck(i+1);
    if(i+1!==phrase[r.played]){
      status.textContent='餘音未散，從第'+stringName(phrase[r.played])+'弦接著奏。';return;
    }
    r.played++;show();api.save();
    if(r.played===6)reply();
  });
}

export const site={
  id:'pingkang',name:'平康坊',title:'簾下第七聲',subtitle:'宅巷 · 竹影入簾',reward:'青絲琴穗',
  intro:'琴師杜蘅和阿娘約好，每回遠行前，總在院裡彈六聲琴。阿娘便在簾後，應她第七聲。沈硯到門前時，院裡的竹子全朝一邊側著耳朵。琴案上，已積了一層薄灰。',
  history:'唐人崔令欽記長安左右教坊分在延政坊和光宅坊。這裡跟著琴聲走進一戶人家，宅門借考安仁坊，竹影取意王維筆下的輞川。平康坊東北隅真出土過七件鎏金銀茶托，其中一件刻著「大中十四年」（860），比眼前的天寶元年晚了118年，故案上只擺水盞。簾旁雙鳥取材八世紀初刺繡，琴參照唐琴設七弦十三徽。杜蘅母女、宅院佈局、器物擺設與曲調皆為創作，未據晚唐《北里志》復原街景。',
  sources:[
    ['崔令欽《教坊記》· 長安左右教坊','https://zh.wikisource.org/zh-hant/教坊記_(四庫全書本)'],
    ['中國國家博物館 · 平康坊出土鎏金銀茶托','https://www.chnmuseum.cn/zp/zpml/kgfjp/202111/t20211116_252276.shtml'],
    ['大都會藝術博物館 · 八世紀初刺繡對鳥紋綢','https://www.metmuseum.org/art/collection/search/39596'],
    ['陝西歷史博物館 · 唐三彩燈','https://www.sxhm.com/collections/detail/9249.html'],
    ['宋敏求《長安志》卷八 · 平康坊','https://zh.wikisource.org/zh-hant/長安志_(四庫全書本)/卷08'],
    ['隋唐考古 · 長安安仁坊北門遺址','https://www.thepaper.cn/newsDetail_forward_24096022'],
    ['大都會藝術博物館 · 八世紀上半葉黃綠斑釉罐','https://www.metmuseum.org/art/collection/search/44349'],
    ['陝西歷史博物館 · 唐陶硯','https://www.sxhm.com/collections/detail/8692.html'],
    ['王維〈竹里館〉','https://zh.wikisource.org/zh-hant/竹里館_(王維)'],
    ['故宮博物院 · 九霄環佩琴','https://www.dpm.org.cn/collection/music/231962.html'],
    ['故宮博物院 · 唐琴九霄環佩','https://www.dpm.org.cn/Uploads/pdf/1554/T00072_00.pdf'],
    ['故宮博物院 · 古琴的形制與演奏','https://www.dpm.org.cn/Uploads/File/2022/10/25/u6357951133e58.pdf#page=8']
  ],
  spawn:{x:-8,z:11.65,yaw:1.09,pitch:.045},bounds:[-12.4,12.4,-10.65,14.85],
  opening:[-1.34,2.16,5.85,.3,1.72,-8.4,61],
  sky:{fog:0xe7ab87,density:.0205,sun:0xffc68d,power:3.81,hemisphere:0xacc2ec,earth:0xe5b186,ambient:1.66,sky:0xffd2b5,angle:[-44,24,21]},
  build,
  points:[
    {x:-2.75,z:8.95,y:1.17,title:'門前尺素',hint:'走到宅門左邊，翻開燈下的短信',radius:2,
      shot:[-2.44,1.52,8.98,-2.76,.84,8.08,48],
      text:'一封信擱在門邊。露出紙外的青絲，和院裡繫竹簾的繩子一樣。',button:'解開青絲',sound:'paper',
      result:'「阿娘，我怕回來時，已忘了怎樣叫門。」下頭畫著三條繩。進院，往左手邊的西廊找。'},
    {x:-7,z:.6,y:1.42,title:'西廊竹簾',hint:'穿過宅門往左，挽起青絲看繩結',radius:2.25,
      shot:[-5.31,1.61,.93,-7.95,1.51,.6,51],
      text:'綢上兩隻鳥踏著蓮花，相對而立。杜蘅把頭三聲，結在母親每天都要挽起的竹簾上。',play:pullBlind,sound:'loom',
      result:'二、四、五。風把對面東廊的水面吹皺了。信角還寫著「餘三聲，聽水，從繁入簡」。'},
    {x:7,z:-2,y:1.03,title:'東廊水盞',hint:'到對面廊下，依水紋從多到少叩盞',radius:2.1,
      shot:[6.72,1.83,-1.84,7.98,.845,-2,50],
      text:'三只盞裡各有幾圈水紋。以指節輕叩盞沿，從紋最多的一只開始。',play:water,sound:'glimpse',
      result:'五、三、二。水聲合著西廊的三個數，恰好湊成六聲。院子北面，堂前的琴還在。'},
    {x:0,z:-8,y:1.02,title:'堂前漆琴',hint:'走到北堂，依繩結和水紋撥六聲琴',radius:2.3,
      shot:[.65,1.82,-7.61,0,.814,-9.12,52],
      text:'七弦外有十三點白徽，是按音的記號。沈硯從二弦起手。杜蘅在信末叮囑，六聲彈完，就讓阿娘來答。',play:playQin,sound:'paper',
      result:'第七聲來自簾後。琴穗落進沈硯掌心。他提筆寫道，「杜蘅，妳叫門的聲音，家裡還認得。」'}
  ]
};

const sides=[-1,1],beam=0x9e573b,post=0xae4a2e,dark=0x552f22,oak=0xe6b677,brass=0xf8c26e,thread=0x63c8bd;
function build(s){
  const {box,solid,rod,mats:m,lamp,rng}=s;
  grounds(s);
  const a=createArchitecture(T,s.root,m);
  for(const sign of sides){
    a.wall(sign*12.82,7.44,22.48);
    solid(sign*12.82,7.44,22.48,.58);
    a.wall(sign*13,11.5,8.1,PI/2);
    a.wall(sign*7.5,15.32,15);
    solid(sign*10.49,-1.88,4.39,18.5);
    solid(sign*1.58,6.75,.21,1.62);
    // Left ajar in an otherwise silent lane.
    for(let i=0;i<8;i++)box(sign*1.58,1.29,6.03+i*.184,.078,2.46,.182,post);
    for(const y of [.26,1.66,2.29]){
      box(sign*1.52,y,6.68,.055,.105,1.44,dark);
      for(let i=0;i<5;i++)s.oval(sign*1.482,y,6.1+.29*i,.022,.033,.033,0x9d834c,s.metal);
    }
    s.loop(sign*1.475,1.22,6.19,.086,.012,brass,'x');
  }
  a.finish();
  solid(0,-12.85,17,4.56);
  const textile=hangings(s);
  const caps=[];
  function hall(cx0,cz0,yaw,bays,span,front,eave,entry=false){
    // Bake the rotations before batching to share one set of draws across
    // all three walks, the north hall and the gate.
    const width=bays*span,C=cos(yaw),S=sin(yaw);
    const at=(x,y,z)=>[cx0+C*x+S*z,y,cz0-S*x+C*z];
    function timber(x,y,z,w,h,d,c=beam,mat=m.wood,slope=0){
      box(...at(x,y,z),w,h,d,c,mat,yaw,slope);
    }
    function spar(x,z,y,h,r,c){
      rod(at(x,y,z),at(x,y+h,z),r,c,m.wood);
    }
    if(!entry){
      timber(0,eave/2,-.57,width,eave,2.62,0xfae0bd,m.plaster);
      timber(0,.096,0,width,.2,2*front+.76,0xd9cbbb,m.stone);
      timber(0,.226,front,width,.078,.78,dark);
      for(let i=0;i<bays;i++){
        const cx=(i+.5)*span-width/2;
        const panel=span-.26;
        timber(cx,1.58,.86,panel+.16,2.84,.19,dark);
        const lantern=[0x9a5540,0xfab273,0x6f6761,0xc88853,0x874731,0xe29964,0x89593c][i];
        timber(cx,1.82,.966,panel,1.76,.044,lantern,textile.lit);
        for(let k=0;k<=17;k++){
          const col=k/17-.5;
          timber(cx+col*panel,1.82,1,k%4?.027:.065,1.81,.056,k%4?beam:dark);
        }
        for(const y of [.32,.9,1.45,2.39,2.72])timber(cx,y,1.018,panel+.1,.063,.08,dark);
        for(let k=0;k<6;k++)timber(cx+(k-2.5)*panel/6,.61,1,panel/6-.017,.49,.073,beam);
        for(const sign of sides)timber(cx+sign*panel*.5,1.53,1.04,.095,2.42,.12,post);
        if(i===1||i===3)s.glow(...at(cx,1.52,1.16),2.5,0xff8832,.215);
        if(i===2&&bays===5){
          // The low pair of leaves and embroidered screen mark the main bay.
          for(const v of sides){
            timber(cx+v*.701,1.53,1.193,1.39,2.31,.067,0x9f4c31);
            for(let k=0;k<6;k++)timber(cx+v*(k+.43)*.225,1.53,1.226,.213,2.31,.043,k%2?0x8b3926:0x9b442c);
            for(const h of [.51,1.94,2.51])timber(cx+v*.705,h,1.268,1.38,.107,.056,dark);
          }
          timber(0,1.747,1.321,1.44,1.488,.051,oak);
          timber(0,1.748,1.365,1.37,1.37,.01,0xfdecc3,textile.silk);
          timber(0,1.028,1.34,1.564,.036,.078,dark);
        }
      }
    }
    for(const sign of sides){
      const v=sign*front;
      for(let k=0;k<=bays;k++){
        const cx=span*k-width/2;
        spar(cx,v,0,eave-.37,.153,post);
        timber(cx,.15,v,.5,.3,.5,0xcdbda5,m.stone);
        timber(cx,.365,v,.38,.13,.38,dark);
        timber(cx,eave-.48,v,.44,.29,.45,dark);
        timber(cx,eave-.36,v,1.16,.124,.21,post);
        timber(cx,eave-.34,v,.23,.199,1.02,beam);
        for(const side of sides)timber(cx+side*.41,eave-.21,v,.24,.176,.31,oak);
      }
      timber(0,eave-.119,v,width+.55,.186,.21,post);
      timber(0,eave-.441,v,width,.09,.15,dark);
      timber(0,eave-.24,v,width,.113,.145,0x44847e);
      timber(0,eave-.305,v,width,.021,.155,oak);
      timber(0,eave-.017,v,width+.56,.052,.24,oak);
      const run=front+.68,rise=run*.383;
      const slope=sign*Math.atan(rise/run);
      const reach=Math.hypot(run,rise);
      const mid=eave+rise/2;
      timber(0,mid+.127,sign*run/2,width+.77,.131,reach+.03,0xfffdf5,m.tile,slope);
      timber(0,mid+.042,sign*run/2,width+.62,.098,reach-.02,dark,m.wood,slope);
      timber(0,eave-.029,sign*(run-.08),width+.74,.14,.166,beam);
      const n=Math.ceil((width+.67)/.258);
      for(let j=0;j<=n;j++){
        const cx=(j/n-.5)*(width+.67);
        caps.push([...at(cx,mid+.188,sign*run/2),.066,reach+.046,.066,j%3?0xfff7f1:0xd5d6d7,yaw,slope+PI/2]);
        timber(cx,eave-.067,sign*(run-.345),.105,.11,.77,dark,m.wood,slope);
        timber(cx,eave-.179,sign*run,.088,.08,.029,0xeacb92,m.plaster,slope);
      }
      for(let j=1;j<run/.276;j++){
        const u=j*.276;
        timber(0,eave+.18+rise*u/run,sign*(run-u),width+.73,.037,.045,0xabb7be,m.tile,slope);
      }
      for(let j=0;j<14;j++){
        const t=(j+.5)/14;
        timber(sign*(width*.5+.17),eave+t*rise,0,.16,rise/14,2*run*(1-t),beam);
      }
    }
    timber(0,eave+(front+.68)*.383+.24,0,width+.92,.261,.32,0xe7e4dd,m.tile);
  }
  hall(0,-12.83,0,5,3.2,2.21,3.75);
  hall(0,7.44,0,1,3.23,.32,3.14,true);
  textile.curtains(0,3.174,-10.33,1.482,2.68,0,0xe9b661,.889);
  for(const sign of sides){
    hall(sign*10.25,-2,-sign*PI/2,7,2.65,1.94,3.06);
    for(const z of [-7.3,3.3])textile.curtains(sign*8.05,2.495,z,1.23,2.18,-sign*PI/2,0x91cbc8,.82);
    for(const z of [-8.62,-3.325,1.975,4.625]){
      box(sign*8.06,.54,z,.22,1.08,.22,beam);
      box(sign*8.06,1.07,z,.4,.093,.39,dark);
      lamp(sign*8.06,1.263,z,1.3);
    }
    for(const x of [sign*1.61,sign*4.8]){
      box(x,.65,-10.24,.23,1.29,.24,beam);
      box(x,1.31,-10.24,.39,.067,.4,oak);
      lamp(x,1.486,-10.24,1.28);
    }
    // Successive low ridgelines, behind the party walls.
    for(let i=0;i<6;i++){
      const y=2.5+rng()*1.8;
      const x=(i-2.5)*12,z=sign*(20+rng()*8);
      box(x,y/2,z,11.9,y,6,0xe6c99e,m.plaster);
      for(const h of sides)box(x,y+.61,z+h*1.67,12.4,.25,3.7,0xc3c4c6,m.tile,0,h*.345);
      box(x,y+1.35,z,12.7,.33,.27,0xe9ded1,m.tile);
    }
  }
  instances(s.root,new T.CylinderGeometry(1,1,1,8),m.tile,caps);
  textile.finish();
  neighbours(s);
  garden(s);
  letter(s);
  blind(s,textile);
  cups(s);
  instrument(s);
  household(s,textile.silk);
  s.finishShadows();
}

function grounds(s){
  const {box,rng,mats:m}=s;
  const soil=m.dust.clone();
  soil.map=soil.bumpMap=soil.map.clone();soil.map.repeat.set(18,18);
  soil.emissiveMap=soil.map;soil.emissive.setHex(0x746855);soil.emissiveIntensity=.21;
  soil.color.setHex(0xe2d9b9);
  box(0,-.123,0,84,.24,84,0xf4e4d9,soil);
  const shade=paint(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#1d1212d8');g.addColorStop(.62,'#28191a77');g.addColorStop(1,'#28191a00');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  const smudges=[],shadow=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false});
  s.shade=(x,y,z,w,d)=>smudges.push([x,y,z,w,d,1]);
  for(const sign of sides){
    s.shade(sign*8.45,.007,-1.9,4.64,29);
    s.shade(sign*6.57,.008,7.42,13.4,3);
    s.shade(sign*13,.009,11.44,2.2,10);
  }
  s.shade(0,.007,-10.65,24,6.16);
  s.shade(0,.007,15.32,32,3);
  // Defer contact shadows until the instruments, furniture and plantings exist.
  s.finishShadows=()=>instances(s.root,new T.PlaneGeometry().rotateX(-PI/2),shadow,
    smudges.map(([x,y,z,w,d])=>[x,y,z,w,1,d]),false,false);
  const slab=(x,z,w,d)=>box(x,.021+rng()*.009,z,w-.014,.059,d-.017,[0xe3d7c6,0xf4ead8,0xd5d0c3][Math.floor(rng()*3)],m.stone,rng()*.016);
  for(let i=0;i<32;i++)for(let j=0;j<3;j++)slab((j-1)*.62,8.49-.546*i,.62,.546);
  for(const sign of sides){
    for(let i=0;i<12;i++)for(let j=0;j<2;j++)slab(sign*(1.222+i*.543),-.4+(j-.5)*.521,.543,.521);
    for(let i=0;i<31;i++)slab(sign*7.78,6.59-i*.54,.68,.54);
    for(let i=0;i<19;i++)slab(sign*4.24+sign*(i-9)*.411,-9.92,.411,.621);
  }
  s.height=(x,z)=>{
    const paved=abs(x)<.92&&z> -8.95&&z<8.76||abs(z+.4)<.519&&abs(x)<7.48||
      abs(x)>7.44&&abs(x)<8.12&&z<6.85&&z> -9.82;
    return paved ? .054 : 0;
  };
}


// Early eighth-century silk pairs confronting birds on lotus blossoms. This
// drawing and its use as a textile border are specific to Du Heng's story.
function hangings(s){
  const {rng,root}=s;
  const embroidered=paint(512,512,(c,W,H)=>{
    c.fillStyle='#19404b';c.fillRect(0,0,W,H);
    c.translate(256,256);
    const gold='#e4bd72',ivory='#fff3cf',red='#b25835',teal='#518b80';
    function motif(path,fill,line=gold,width=4){
      const p=new Path2D(path);
      c.fillStyle=fill;c.fill(p);
      c.strokeStyle=line;c.lineWidth=width;c.stroke(p);
    }
    function dot(x,y,r,tint){
      c.fillStyle=tint;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill();
    }
    c.strokeStyle=gold;c.lineWidth=4;
    for(const r of [205,231]){c.beginPath();c.arc(0,0,r,0,2*PI);c.stroke();}
    for(let i=0;i<72;i++){
      c.rotate(PI/36);dot(0,218,5,ivory);
    }
    for(let i=0;i<4;i++){
      c.save();c.rotate(i*PI/2);c.translate(239,238);
      for(let k=0;k<8;k++){
        c.rotate(PI/4);
        motif('M0 0Q-26 -46 0 -61Q26 -46 0 0',k%2?teal:red,gold,2);
      }
      dot(0,0,14,gold);c.restore();
    }
    for(const sign of sides){
      c.save();c.scale(sign,1);
      motif('M0 146Q-44 179 -85 135Q-151 72 -176 84Q-173 118 -135 119Q-123 123 -120 140Q-74 182 0 169',teal);
      motif('M-83 113Q-127 132 -142 84Q-101 99 -83 113Q-126 73 -116 63Q-83 66 -83 113Q-66 62 -50 67Q-52 96 -83 113Q-31 78 -25 87Q-33 124 -83 113',red,ivory);
      motif('M-88 36V77L-109 83M-67 39V81L-50 84','#23332e',ivory,6);
      motif('M-24 -53L-10 -66L-30 -71Q-49 -102 -76 -80Q-84 -67 -79 -31Q-135 -26 -144 14Q-162 22 -176 51C-145 24 -133 51 -122 31Q-48 75 -39 8C-30 -26 -56 -22 -50 -51Q-40 -61 -24 -53',ivory,gold,3);
      motif('M-65 -13Q-72 31 -131 25Q-181 15 -176 -99Q-149 -44 -130 -46Q-72 -53 -65 -13',teal);
      motif('M-73 -19Q-116 12 -156 -44Q-123 39 -73 -19',red,ivory,3);
      motif('M-44 -78Q-118 -139 -124 -99Q-145 -65 -120 -84Q-102 -118 -83 -81',red);
      dot(-43,-70,6,'#162225');dot(-42,-72,2,ivory);
      motif('M-72 0Q-101 28 -128 5Q-105 30 -72 0',gold,ivory,1.5);
      motif('M0 135Q-4 51 -4 -68C-20 -129 -87 -113 -80 -156Q-37 -148 0 -101Q-30 -147 0 -187',red);
      motif('M-3 -10Q-37 13 -30 58Q-6 51 -3 -10',teal);
      c.restore();
    }
    c.fillStyle='#fff4c81f';for(let j=0;j<512;j+=3)c.fillRect(-256,j-256,512,.84);
    for(let j=0;j<512;j+=4)c.fillRect(j-256,-256,.85,512);
  });
  const silk=new T.MeshStandardMaterial({map:embroidered,roughness:.8,emissiveMap:embroidered,emissive:0x685447});
  const screen=paint(448,320,(c,w,h)=>{
    const light=c.createRadialGradient(220,216,11,237,213,272);
    light.addColorStop(0,'#ffe8a2');light.addColorStop(.27,'#f3ac60');
    light.addColorStop(.79,'#ad5a37');light.addColorStop(1,'#592f26');
    c.fillStyle=light;c.fillRect(0,0,w,h);
    c.filter='blur(3px)';c.fillStyle='#20171984';
    for(const v of sides){
      c.save();c.translate(224,h);c.scale(v,1);
      c.fillRect(143,-82,80,82);
      c.strokeStyle='#311b1664';c.lineWidth=4;
      for(let j=0;j<4;j++){
        const x=171-j*24;
        c.beginPath();c.moveTo(215,0);c.quadraticCurveTo(x,-123,x+18,-137-j*27);c.stroke();
        for(let i=0;i<6;i++){
          c.save();c.translate(x+18,-136-22*j);c.rotate(i*.91);
          c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(26,-18,54,9);c.quadraticCurveTo(12,8,0,0);c.fill();c.restore();
        }
      }
      c.restore();
    }
    c.filter='none';
    for(let i=0;i<4600;i++){
      c.fillStyle=i%2?'#52372524':'#fff8bc33';c.fillRect(rng()*w,rng()*h,2.8,.75);
    }
  });
  const lit=new T.MeshStandardMaterial({map:screen,emissiveMap:screen,emissive:0xffd19f,emissiveIntensity:.87,roughness:.94});
  // One pleated mesh repeated in the covered walks. Knotted at waist height,
  // looser at the hem. Fold depth keeps the lantern light directional.
  const cloth=paint(240,512,(c,w,h)=>{
    c.fillStyle='#e8c98d';c.fillRect(0,0,w,h);
    for(const z of [9,16,22,221,226,232]){
      c.fillStyle=z%2?'#bc6437':'#2f5d60';c.fillRect(z,0,3,h);
    }
    for(let j=0;j<w;j+=4){c.fillStyle='#42251619';c.fillRect(j,0,1,h);}
    for(let j=0;j<h;j+=33)for(const x of [34,206]){
      c.fillStyle='#a35837';c.beginPath();c.moveTo(x,j);c.lineTo(x+6,j+8);c.lineTo(x,j+16);c.lineTo(x-6,j+8);c.closePath();c.fill();
    }
    for(const y of [21,481]){c.fillStyle='#255155';c.fillRect(0,y,240,8);}
  });
  const clothMat=new T.MeshStandardMaterial({map:cloth,side:T.DoubleSide,roughness:.88,emissiveMap:cloth,emissive:0x5f432a});
  const drape=new T.PlaneGeometry(1,1,s.small?21:47,12),pos=drape.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=.5-pos.getY(i),pinch=Math.exp(-25*(y-.6)**2);
    pos.setXYZ(i,x*(1-.78*pinch)+.25*pinch,.5-y-.015*sin(27*x)*y**3,
      (.078-.045*pinch)*sin(27*x+.37*y)+.17*sin(y*PI));
  }
  drape.computeVertexNormals();
  const hem=[];
  for(let i=0;i<pos.count;i++){
    const y=.5-pos.getY(i);
    if(y>.65)hem.push({i,z:pos.getZ(i),w:(y-.65)**2,phase:4*pos.getX(i)-y});
  }
  s.ticks.push(t=>{
    const breeze=.46+.23*cos(2.35*t);
    for(const {i,z,w,phase} of hem)pos.setZ(i,z+w*breeze*sin(1.62*t+phase));
    pos.needsUpdate=true;
  });
  const folds=[];
  function curtains(cx,y,z,halfWidth,tall,rot,hue,spacing=.74){
    for(const v of sides){
      const offset=v*(halfWidth-spacing*.5);
      folds.push([cx+cos(rot)*offset,y-tall*.5,z-sin(rot)*offset,spacing,tall,1,hue,rot+(v<0?PI:0)]);
      s.box(cx+cos(rot)*(offset+.24*spacing*v),y-tall*.6,z-sin(rot)*(offset+.24*spacing*v),
        .25*spacing,.097,.375,0x9d5737,s.mats.cloth,rot);
    }
  }
  return {lit,silk,curtains,finish(){instances(root,drape,clothMat,folds);}};
}

// A side entrance closes the east end of the walk. Stepped roofs seen over
// the wall suggest further compounds, without locating a specific palace.
function neighbours(s){
  const {box,rod,solid,rng,shade,mats:m}=s;
  for(const v of sides){
    const back=v*20;
    for(let i=0;i<4;i++){
      const height=3.32+1.72*rng(),z=i*10-17;
      box(back,height*.5,z,5.2,height,10.1,0xeed5ae,m.plaster);
      for(const h of sides){
        box(back+h*1.63,height+.5,z,3.53,.19,10.67,0xc3c7cc,m.tile,0,0,-h*.343);
        box(back+h*2.64,height-.24,z,.25,.26,10.14,beam);
      }
      box(back,height+1.22,z,.316,.32,10.87,0xe7e3cc,m.tile);
    }
  }
  for(const [x,y,z,w] of [[24,6.22,1,12],[3.52,6.78,-25,9],[-19,6.4,-10,11]]){
    box(x,y/2,z,w,y,6.8,0xc0a883,m.plaster);
    for(const v of sides){
      for(const h of [y-2.41,y]){
        box(x,h+.794,z+v*2.1,w+2.65,.23,4.47,0xcfcac0,m.tile,0,v*.358);
        box(x,h-.13,z+v*4.07,w+2.56,.235,.24,dark);
        box(x,h+1.627,z,w+1.89,.29,.362,0xb0babe,m.tile);
      }
      for(let k=0;k<5;k++){
        box(x+(k-2)*w*.22,y-1.22,z+v*3.466,w*.17,1.37,.16,0x492f2c);
        box(x+(k-2)*w*.22,y-1.22,z+v*3.59,.13,1.34,.15,0x96513a);
      }
      box(x+v*w*.5,y-1.12,z,.16,1.7,6.97,0x4a362e);
      for(let j=0;j<8;j++)box(x+v*(w*.5+.1),y-1.075,z+(j-3.5)*.89,.17,1.99,.145,beam);
      for(let j=0;j<12;j++)box(x+v*w*.5,y+j*.132,z,.18,.14,8.42-j*.66,0x825235);
    }
  }
  const x=12.56,z=11.37;
  shade(x,.012,z,2.5,5.5);
  for(const v of sides){
    box(x,1.26,z+v*1.3,.22,2.52,.19,beam);
    box(x,.172,z+v*1.3,.47,.34,.38,0xc8c2af,m.stone);
    for(let j=0;j<7;j++)box(x,.995,z+v*(j+.5)*.177,.097,1.96,.173,j%2?0xae6940:beam);
    for(const y of [.17,1.47,1.84])box(x-.07,y,z+v*.621,.057,.106,1.17,dark);
    box(x-.16,1.15,z+.214*v,.134,.117,.151,0x975e32,s.metal);
    s.loop(x-.23,1.046,z+.214*v,.093,.014,brass,'x');
    box(x+v*.469,2.595,z,1.067,.182,3.67,0xe2e0da,m.tile,0,0,-v*.41);
    for(let i=0;i<16;i++)rod([x,2.876,z+(i-7.5)*.23],[x+v*.965,2.491,z+(i-7.5)*.23],.069,0xcfd3d5,m.tile);
  }
  box(x,2.193,z,.41,.441,3.19,0x5e3523);
  box(x,2.909,z,.22,.19,3.81,0xe7e4d5,m.tile);

  // Long flat stones mark the worn thresholds. Water jars and firewood stay
  // against the walls, clear of both the straight approach and cross path.
  for(let i=0;i<5;i++)box(11.973,.04,z+(i-2)*.568,.657,.095,.556,0xe0ccb3,m.stone);
  for(const side of sides){
    const xx=side*6.36,zz=side>0?8.22:14.61;
    for(let row=0;row<4;row++)for(let i=0;i<5-row;i++){
      const px=xx+.141*(i-2+row*.5),y=.069+row*.121;
      rod([px,y,zz-.423],[px+.018,y+.009,zz+.34+rng()*.121],.071,i%2?beam:dark);
    }
    solid(xx,zz,.91,.94);shade(xx,.01,zz,1.82,1.4);
  }
  // The hooves and wheels are gone. Faint ruts run across the dusty lane.
  const marks=[];
  for(const side of sides)for(let i=0;i<26;i++){
    const xx=i-13,zz=11.58+side*.736+.088*sin(i*.59);
    marks.push([xx,.005,zz,2.2,1,.097+rng()*.1,0x45332b,-.07*cos(i*.59)]);
  }
  const stain=paint(96,32,(c,w,h)=>{
    const f=c.createRadialGradient(48,16,0,48,16,18);
    f.addColorStop(0,'#fff9da7d');f.addColorStop(1,'#fff1cb00');
    c.translate(48,0);c.scale(2.65,1);c.translate(-48,0);c.fillStyle=f;c.fillRect(0,0,w,h);
  });
  instances(s.root,new T.PlaneGeometry().rotateX(-PI/2),
    new T.MeshBasicMaterial({map:stain,depthWrite:false,transparent:true,opacity:.6}),marks,false,false);
}

// The little shallow lamps and jars are lit and handled as ordinary objects,
// with a larger scale on the lane props to make their silhouettes legible.
function household(s,silk){
  const {rng,box,rod,loop,solid,item,oval,mats:m,shade}=s;
  function turn(path,n=24){return new T.LatheGeometry(path.map(([x,y])=>new T.Vector2(x,y)),n);}
  const glaze=paint(256,256,(c,w,h)=>{
    c.fillStyle='#d99832';c.fillRect(0,0,w,h);
    for(let j=0;j<180;j++){
      const x=rng()*w,y=rng()*h;
      c.fillStyle=['#185542ca','#775625a1','#f9cf8c84','#5f8b3899'][j%4];
      c.beginPath();c.ellipse(x,y,4+14*rng(),6+42*rng(),.27*sin(j),0,PI*2);c.fill();
    }
    const rim=c.createLinearGradient(0,0,0,h);
    rim.addColorStop(0,'#fff2bb');rim.addColorStop(.11,'#506243aa');rim.addColorStop(.33,'#41200f00');
    rim.addColorStop(.8,'#eab76033');rim.addColorStop(1,'#ffedba');
    c.fillStyle=rim;c.fillRect(0,0,w,h);
  });
  const pottery=new T.MeshStandardMaterial({map:glaze,bumpMap:glaze,bumpScale:.0009,roughness:.245,side:T.DoubleSide});
  const jar=turn([[.002,0],[.094,0],[.125,.034],[.159,.148],[.16,.193],[.148,.23],[.123,.261],
    [.076,.283],[.076,.291],[.094,.297],[.095,.31],[.075,.313],[.068,.279],[.12,.253],[.124,.187],[.002,.106]]);
  const jars=[];
  function vessel(x,y,z,k,color){
    jars.push([x,y,z,k,k,k,color,rng()*PI*2]);
    shade(x,y+.004,z,.54*k,.49*k);
  }
  for(const [x,z] of [[-4.198,8.28],[4.09,8.27],[8.41,14.57],[-7.29,-9.75],[7.52,6.22]]){
    const h=s.height(x,z);
    for(const [dx,dz,k,color] of [[0,0,1.81,0xf7f4ec],[.475,.052,1.17,0xecba80],[-.387,.24,.84,0x947c62]]){
      vessel(x+dx,h,z+dz,k,color);
    }
    solid(x,z+.05,1.36,.52);
  }
  vessel(-3.063,.771,7.91,.573,0xf2f3e6);
  vessel(8.141,.771,-1.411,.575,0xf9f1d2);
  vessel(8.55,.21,1.09,1.6,0xb69150);
  instances(s.root,jar,pottery,jars);

  // Clay inkstone beside the letter, tied rolls in the shade of the hall.
  const ink=turn([[.069,0],[.081,.01],[.081,.023],[.074,.028],[.067,.019],[.002,.017]],24);
  const stone=new T.MeshStandardMaterial({color:0x3f3931,roughness:.59});
  item(ink,stone,-2.21,.771,8.196);
  oval(-2.21,.792,8.196,.058,.002,.059,0x150d0c,s.plain);
  box(-2.21,.801,8.181,.016,.013,.098,0x191212,s.plain,.67);
  const roll=(x,y,z,k=1)=>{
    rod([x-.183*k,y,z],[x+.183*k,y,z],.031*k,0xf5d5a2,m.plaster);
    rod([x-.212*k,y,z],[x+.212*k,y,z],.012*k,dark);
    loop(x-.022,y,z,.033*k,.004*k,thread,'x');
  };
  roll(-2.719,.806,7.89);
  for(const x of [-6.37,6.41]){
    box(x,.277,-10.647,1.42,.132,.63,dark);
    for(let i=0;i<3;i++)roll(x-.16,.389,-10.77+.108*i,1.4);
    roll(x-.16,.474,-10.716,1.4);
    vessel(x+.355,.346,-10.594,1.28,0xffe3bd);
    solid(x,-10.419,1.49,.37);
  }

  // Reeds, coarse cord and a short carrying yoke. A folded piece of the
  // embroidered fabric is the visual link from the gate to the blind.
  const reed=paint(128,128,(c,w,h)=>{
    c.fillStyle='#c58c4d';c.fillRect(0,0,w,h);
    for(let i=0;i<16;i++)for(let j=0;j<16;j++){
      c.fillStyle=(i+j)%2?'#a06934':'#ebc586';
      c.fillRect(i*8,j*8,7,7);
      c.fillStyle='#432e28aa';c.fillRect(i*8,j*8,(i+j)%2?1:7,(i+j)%2?7:1);
    }
  });
  reed.wrapS=reed.wrapT=T.RepeatWrapping;reed.repeat.set(5,1.5);
  const straw=new T.MeshStandardMaterial({map:reed,bumpMap:reed,bumpScale:.002,side:T.DoubleSide});
  const basket=turn([[.001,.01],[.189,0],[.254,.269],[.257,.311],[.251,.32],[.24,.306],[.178,.021],[.001,.021]]);
  const woven=[];
  for(const [x,z] of [[-5.046,8.31],[9.41,14.62],[6.83,6.18],[-7.54,5.92]]){
    const y=s.height(x,z);woven.push([x,y,z,1,1,1]);
    box(x,y+.299,z,.314,.11,.28,0x4f6364,m.cloth,.07);
    box(x,y+.357,z,.278,.008,.276,0xffffff,silk,.07);
    rod([x-.341,y+.37,z],[x+.333,y+.365,z],.021,oak);
    shade(x,y+.01,z,.72,.683);
    solid(x,z,.552,.553);
  }
  instances(s.root,basket,straw,woven);

  const dish=turn([[0,0],[.044,0],[.045,.007],[.028,.013],[.022,.042],[.057,.053],[.07,.084],
    [.069,.09],[.062,.09],[.055,.069],[.027,.061],[.002,.061]]);
  const lamps=[];
  for(const [x,z] of [[-3.251,8],[-.889,-9.166],[8.108,-2.59]]){
    lamps.push([x,.77,z,1,1,1]);
    oval(x,.846,z,.058,.003,.058,0x422016,s.plain);
    rod([x,.849,z],[x+.009,.873,z],.004,0x241619);
    const flame=s.group(x+.009,.865,z);
    oval(0,.026,0,.012,.033,.012,0xffefb9,s.light,flame);
    s.glow(0,.03,0,.781,0xffb449,.86,flame);
    s.glow(0,.03,0,.18,0xffdb85,.9,flame);
    shade(x,.774,z,.23,.194);
    s.ticks.push(t=>{
      flame.scale.y=1+.12*sin(t*11+x)+.086*cos(t*6-z);
      flame.rotation.z=.21*sin(t*4.8+z)+.13*cos(t*13.4+x);
    });
  }
  instances(s.root,dish,pottery,lamps);
}

// The lamps pool only on the nearby wood. Bamboo silhouettes and seed husks
// throw real shadows, but only a handful of drifting leaves need updating.
function garden(s){
  const {box,rng,small,mats:m}=s;
  const bamboo=[],rocks=[];
  function stemPiece(a,b,r,color){
    const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z;
    bamboo.push([x+dx/2,y+dy/2,z+dz/2,r,Math.hypot(dx,dy,dz),r,color,
      Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy)]);
  }
  const texture=paint(256,180,c=>{
    c.strokeStyle='#78693b';c.lineWidth=2.3;
    c.beginPath();c.moveTo(8,147);c.quadraticCurveTo(65,68,217,65);c.stroke();
    for(let i=0;i<34;i++){
      const t=rng(),x=12+197*t,y=146-152*t+71*t*t;
      c.save();c.translate(x,y);c.rotate(.38*t-.36+(i%2?1:-1)*(.23+rng()*1.2));
      const w=42+59*rng()*(1-t*.6),h=6+rng()*5;
      c.beginPath();c.moveTo(0,0);c.bezierCurveTo(w*.38,-h,w*.61,-h*.6,w,w*.16);
      c.quadraticCurveTo(w*.6,h,0,0);
      c.fillStyle=['#f7ecd1','#dddcae','#b3c78f','#f9f9ec'][i%4];c.fill();c.restore();
    }
  });
  const foliage=new T.MeshStandardMaterial({map:texture,alphaTest:.39,side:T.DoubleSide,roughness:1});
  const leaves=[],fallen=[];
  const plane=new T.PlaneGeometry().translate(.42,.22,0);
  function grove(cx,cz,width,count,outside=false){
    for(let i=0;i<count;i++){
      const x=cx+(rng()-.5)*width,z=cz+(rng()-.5)*1.29;
      const height=(outside?4.2:2.1)+rng()*4.86;
      const r=.022+rng()*.034,dx=(rng()-.5)*2.3,dz=(rng()-.5)*1.5;
      const stem=[0x80833d,0x4f622f,0x908352,0x8e904b][i%4];
      const at=k=>[x+dx*k,.02+height*k,z+dz*k];
      stemPiece(at(0),at(1),r,stem);
      const joints=Math.ceil(height/.49);
      for(let j=1;j<=joints;j++){
        const t=j/joints;
        if(!outside&&!small)stemPiece(at(t-.004),at(t),r*1.17,0x93915e);
        if(t<.36||j%2!==1&&j!==joints)continue;
        const [bx,by,bz]=at(t);
        const yaw=rng()*2*PI,size=.21+rng()*.76;
        const tip=[bx+cos(yaw)*size,by+.1+rng()*.59,bz+sin(yaw)*size];
        stemPiece([bx,by,bz],tip,.009,stem);
        for(let k=0;k<(small?4:8);k++){
          const w=(.57+rng()*.88)*(outside?1.85:1);
          const tone=[0x577342,0x869452,0x475d37,0xb7b95e,0x406138][(i+k+j)%5];
          leaves.push([...tip,w,w*.72,1,tone,rng()*2*PI,(rng()-.5)*2.3,(rng()-.57)*1.58]);
        }
      }
    }
  }
  for(const sign of sides){
    for(const [z,width,d,n] of [[-5.7,3.23,3.87,10],[3.86,2.68,2.45,8]]){
      const x=4.61*sign;
      s.solid(x,z,width,d);s.shade(x,.012,z,width*1.77,d*1.56);
      box(x,.079,z,width,.167,d,0x70603d,m.dust);
      for(const v of sides){
        for(let i=0;i<6;i++){
          box(x+width*v*.5,.15,z+(i-2.5)*d/6,.15,.305,d/6-.012,0xceb99b,m.stone);
          box(x+(i-2.5)*width/6,.149,z+d*v*.5,width/6-.01,.305,.14,0xe2d9c3,m.stone);
        }
      }
      grove(x,z,width*.83,n);
      for(let i=0;i<18;i++){
        const bx=x+(rng()-.5)*(width-.42),bz=z+(rng()-.5)*(d-.32);
        const w=.12+rng()*.31;
        rocks.push([bx,.192,bz,w,w*(.58+rng()),w*.69,i%2?0xa6a58b:0x91836a,i*PI/7]);
        for(let k=0;k<8;k++){
          const a=PI*2*rng(),l=.16+rng()*.31;
          leaves.push([bx,.18,bz,l,l,1,0x668140,a,0,.46+rng()]);
        }
      }
    }
    grove(sign*9,8.53,3.8,5,true);
    s.solid(sign*9,8.35,4.5,1.96);
    grove(sign*7,16.28,11,7,true);
    grove(sign*6,-16,14,12,true);
  }
  // Low leaves soften the transition at the curb and under the root clumps.
  for(const v of sides){
    for(let i=0;i<(small?85:154);i++){
      const z=i%2?3.85:-5.73;
      const x=v*(4.64+1.41*cos(i*1.46)),bz=z+(i%2?1.12:1.81)*sin(i*1.46);
      const l=.29+rng()*.43;
      leaves.push([x,.219,bz,l,l*.85,1,i%3?0x68883e:0x949a56,rng()*PI*2,.13,.47+rng()]);
    }
    for(let j=0;j<95;j++){
      const x=v*(8.03+rng()*3.35),bz=8.28+rng()*.58,l=.21+rng()*.58;
      leaves.push([x,.017,bz,l,l*.63,1,j%3?0x62833b:0x919c50,rng()*PI*2,-.21,.73+rng()]);
    }
  }
  instances(s.root,new T.CylinderGeometry(.91,1,1,6,1,true),s.plain,bamboo);
  instances(s.root,new T.DodecahedronGeometry(),m.stone,rocks);
  instances(s.root,plane,foliage,leaves);
  const leafGeometry=new T.CircleGeometry(1,7);
  for(let i=0;i<(small?270:560);i++){
    const x=(rng()-.5)*20,z=rng()*23-9;
    fallen.push([x,s.height(x,z)+.019,z,.036+rng()*.085,.011+rng()*.014,1,
      [0xde9132,0x918128,0xb37524,0xe4b652][i%4],rng()*PI,-PI/2,.14*rng()]);
  }
  instances(s.root,leafGeometry,s.plain,fallen,false,true);

  const drift=new T.InstancedMesh(leafGeometry,s.plain,small?12:33),dummy=new T.Object3D();
  drift.frustumCulled=false;s.root.add(drift);
  for(let i=0;i<drift.count;i++)drift.setColorAt(i,new T.Color([0xffb646,0x999e42,0xd18b39][i%3]));
  s.ticks.push(t=>{
    for(let i=0;i<drift.count;i++){
      const phase=(t*(.056+(i%4)*.007)+i*.67329)%1;
      dummy.position.set((i%2?3.6:-4.8)+phase*2.1+sin(t*.88+i*7)*1.34,5.5*(1-phase),sin(i*14.2)*5.11-.62+sin(i+t*.54));
      dummy.rotation.set(1.23+sin(t*1.89+i)*.82,t*.97+i,cos(i+t*1.55)*.81);
      dummy.scale.set(.079,.016,1);dummy.updateMatrix();drift.setMatrixAt(i,dummy.matrix);
    }
    drift.instanceMatrix.needsUpdate=true;
  });
}


function bench(s,x,z,w,d,h=.77){
  const {box,solid,shade}=s;
  box(x,h-.039,z,w,.078,d,beam);
  box(x,h-.091,z,w+.024,.029,d+.021,dark);
  for(const u of sides)for(const v of sides){
    const px=x+(w/2-.104)*u,pz=z+(d/2-.094)*v;
    box(px,h/2,pz,.071,h,.071,dark);
    box(px,.074,pz,.084,.076,.084,0xe5b372,s.metal);
    box(px,h-.178,pz,.102,.15,.093,beam);
  }
  for(const u of sides){
    box(x,h-.148,z+u*(d/2-.094),w-.126,.082,.043,dark);
    box(x+u*(w/2-.104),.196,z,.045,.06,d-.14,dark);
  }
  solid(x,z,w,d,h);shade(x,.018,z,w*1.48,d*1.77);
  shade(x,h+.003,z,w*.913,d*.938);
}
function pool(s,x,y,z,size){
  const light=new T.PointLight(0xffa348,size,3.45,1.6);
  light.position.set(x,y,z);s.root.add(light);
  s.ticks.push(t=>{light.intensity=size*(.955+.029*sin(t*12)+.023*sin(t*6.2+x));});
}

function letter(s){
  const {box,rod,oval}=s;
  bench(s,-2.75,8.08,1.41,.62);
  pool(s,-3.21,1.057,8.11,.84);
  const paper=paint(768,460,(c,w,h)=>{
    c.fillStyle='#f1d497';c.fillRect(0,0,w,h);
    for(let i=0;i<6200;i++){
      c.fillStyle=i%2?'#9c773b27':'#fbf0be66';
      c.fillRect(s.rng()*w,s.rng()*h,1+s.rng()*7,.5+s.rng()*2);
    }
    c.strokeStyle='#322019';c.lineCap='round';c.translate(589,60);
    // 阿娘. The rest is on the inside of the folded sheet.
    function ink(paths){
      for(const d of paths){
        const path=document.createElementNS('http://www.w3.org/2000/svg','path');
        path.setAttribute('d','M'+d);
        const length=path.getTotalLength(),steps=Math.ceil(length/2);
        c.fillStyle='#2d1e13c8';
        for(let j=0;j<=steps;j++){
          const t=j/steps,p=path.getPointAtLength(t*length);
          const w=(1.8+3.5*Math.pow(sin(t*PI),.53)+1.2*cos(t*PI*2.8))*(1-.72*t**7);
          c.beginPath();c.ellipse(p.x,p.y,w*1.39,w*.77,-.94,0,PI*2);c.fill();
        }
      }
    }
    ink(['9 15Q8 86 6 126','6 18L35 11L23 55Q53 111 12 88','46 16Q100 10 121 11','100 14Q102 101 95 121L73 105','48 44L46 84','45 47L77 41L73 77L46 79']);
    c.translate(-3,150);
    ink(['27 3L8 79L41 93','5 48L45 42Q38 100 2 118','74 4L82 15','56 28Q55 86 50 115L77 98','56 27L108 21L102 69L56 72','60 50L99 44','69 71Q88 103 126 108','113 69L89 87']);
    c.beginPath();c.strokeStyle='#95774e85';c.lineWidth=1.6;c.moveTo(-38,-198);c.lineTo(-41,230);c.stroke();
    c.translate(-315,70);c.lineWidth=5;c.strokeStyle='#653522';
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(j*64,-185);c.quadraticCurveTo(-18+j*64,-14,j*64,54);c.stroke();
      for(let k=0;k<[2,4,5][j];k++){
        c.beginPath();c.ellipse(j*64-7,18-k*28,18,8,-.22,0,2*PI);c.stroke();
      }
    }
  });
  const mat=new T.MeshStandardMaterial({map:paper,roughness:.84});
  box(-2.726,.781,8.108,.532,.011,.32,0xe5b871,s.plain,.105);
  const sheet=s.item(new T.PlaneGeometry(.532,.32),mat,-2.726,.788,8.108);
  sheet.rotation.set(-PI/2,.105,0,'YXZ');
  rod([-2.375,.795,8.216],[-2.242,.795,7.96],.011,dark);
  rod([-2.375,.795,8.216],[-2.391,.795,8.25],.012,brass,s.metal);
  oval(-2.39,.795,8.263,.009,.009,.02,0x18100c);
  tassel(s,-2.929,.816,8.402);
}
function tassel(s,x,y,z){
  const {loop,rod,oval}=s;
  loop(x,y,z,.03,.005,thread,'z');
  oval(x,y-.037,z,.019,.022,.019,brass,s.metal);
  for(let i=0;i<15;i++){
    const a=i*2*PI/15;
    rod([x,y-.051,z],[x+.036*cos(a),y-.19-.019*sin(3*a),z+.022*sin(a)],.0044,i%4?thread:0xd3e5c1,s.mats.cloth);
  }
}

function blind(s,textile){
  const {rod,box,group,mats:m}=s;
  const g=group(-7.96,2.597,.6);
  for(const v of sides){
    const z=.6+.85*v;
    box(-7.863,1.707,z,.024,1.718,.373,0x243939,m.cloth);
    for(let k=0;k<5;k++)box(-7.848,2.398-k*.344,z,.327,.339,.017,0xfff1cc,textile.silk,PI/2);
    for(let k=0;k<11;k++)rod([-7.878,.852,z-.16+k*.032],[-7.872,.663,z-.163+k*.032],.0056,k%2?thread:oak);
  }
  const blind=group(.05,0,0,g),hem=group(.05,-2,0,g);
  for(let i=0;i<79;i++){
    const y=-.0255*(i+.55);
    rod([0,y,-1.04],[0,y,1.04],.0119,i%6?0xe9bf72:0xca9158,m.wood,blind);
  }
  for(const v of sides){
    box(.008,-1.015,v, .023,2.061,.07,0x4f7065,m.cloth,0,0,0,blind);
    for(let i=0;i<4;i++)box(.013,-1.015,v*(.121+i*.246), .012,2.007,.009,0x633b23,m.wood,0,0,0,blind);
  }
  rod([0,0,-1.065],[0,0,1.065],.072,oak,m.wood,hem);
  for(let i=0;i<3;i++){
    const z=(1-i)*.491;
    rod([-.032,0,z],[-.032,-1.85,z],.011,thread,s.plain,g);
    for(let j=0;j<phrase[i];j++){
      const y=-1.722+j*.142;
      s.oval(-.022,y,z,.027,.032,.039,thread,s.plain,g);
      for(const v of sides){
        s.loop(-.015,y+v*.009,z+v*.034,.036,.011,thread,'x',g);
        s.loop(-.03,y+v*.044,z,.016,.003,brass,'y',g);
      }
    }
    s.oval(-.032,-1.86,z,.037,.038,.037,brass,s.metal,g);
  }
  s.solid(-7.98,.6,.111,2.12);
  pool(s,-7.206,1.57,.072,1.08);
  let last,opened;
  s.ticks.push((t,r)=>{
    const to=r.step>=2?1:Math.min(1,Math.max(0,Number(r.cord)||0)/100);
    opened=last==null?to:to+(opened-to)*Math.exp(-9*Math.max(0,t-last));last=t;
    g.rotation.z=.014*sin(t*1.51)+.01*sin(t*3.5);
    blind.scale.y=1-.873*opened;hem.position.y=-2*blind.scale.y;
  });
}

function cups(s){
  const {item,box,rod,oval,loop}=s;
  bench(s,8,-2,.615,1.414);
  box(8,.781,-2,.411,.015,1.11,0x6d3630,s.mats.cloth);
  for(const h of sides)for(const v of [.177,.187,.193])
    box(8+h*v,.791,-2,.004,.002,1.1,v===.177?oak:thread,s.mats.cloth);
  for(let j=0;j<3;j++)s.shade(8,.792,-2+(j-1)*.36,.334,.334);
  const glaze=new T.MeshStandardMaterial({color:0x9dc4ad,roughness:.19,side:T.DoubleSide});
  const reflection=paint(128,128,c=>{
    const sky=c.createLinearGradient(0,0,0,128);
    sky.addColorStop(0,'#2d5d58');sky.addColorStop(.34,'#72b3a8');sky.addColorStop(1,'#35626b');
    c.fillStyle=sky;c.fillRect(0,0,128,128);
    c.fillStyle='#22354477';c.filter='blur(1.4px)';
    c.fillRect(0,6,128,8);
    for(let i=0;i<7;i++)c.fillRect(i*19+5,2,6,53);
    c.fillStyle='#feeabd67';c.fillRect(7,29,109,2);
  });
  const water=new T.MeshStandardMaterial({map:reflection,roughness:.07,metalness:.27});
  const dish=new T.LatheGeometry([[0,0],[.061,.001],[.065,.019],[.094,.038],[.133,.083],[.147,.131],[.138,.134],[.123,.084],[.067,.036],[0,.031]].map(([x,y])=>new T.Vector2(x,y)),40);
  for(let i=0;i<3;i++){
    const n=[2,3,5][i],z=-2+(i-1)*.36;
    item(dish,glaze,8,.793,z);
    item(new T.CircleGeometry(.132,48).rotateX(-PI/2),water,8,.91,z);
    loop(8,.925,z,.143,.003,brass);
    for(let j=0;j<n;j++)loop(8,.912,z,.031+.021*j,.00167,0xffdea6);
    oval(8.027,.913,z-.072,.037,.001,.005,0xfdeab3,s.light);
    const ripple=item(new T.RingGeometry(.972,1,44).rotateX(-PI/2),new T.MeshBasicMaterial({color:0xffebb3,transparent:true,depthWrite:false}),8,.915,z);
    s.ticks.push((t,r)=>{
      const tap=gestures.get(r);
      const age=tap?.cup===i?t-(tap.time??=t):Infinity;
      const active=age<1.4;
      const p=active?(age*1.43)%1:(t*.44+i*.36)%1;
      ripple.scale.setScalar(.128*p);ripple.material.opacity=(active?1:.46)*(1-p);
    });
  }
  rod([7.76,.79,-2.28],[7.784,.79,-1.86],.009,oak);
}

function instrument(s){
  const {rod,box,oval,shade,item}=s;
  const z=-9.12;
  bench(s,0,z,2.218,.633);
  pool(s,-.687,1.096,z+.149,.84);
  box(0,.78,z,1.53,.008,.37,0x4f807d,s.mats.cloth);
  for(const v of sides){
    box(0,.785,z+.153*v,1.53,.002,.004,oak,s.mats.cloth);
    box(0,.785,z+.161*v,1.53,.002,.009,0xe1cca2,s.mats.cloth);
    for(let j=0;j<27;j++)box(v*.78,.779,z-.175+j*.0137,.066,.003,.004,j%3?oak:thread,s.plain,0,0,-v*.197);
  }
  for(const x of [-.465,.461]){
    box(x,.786,z,.102,.027,.264,0x344a48,s.mats.cloth);
    box(x,.801,z,.041,.011,.198,dark);
  }
  // A small uninscribed instrument. Dimensions and the two waists are informed
  // by the Palace Museum's Jiuxiao Huanpei, not a replica of the collection piece.
  const plan=new T.Shape();
  plan.moveTo(-.62,-.077);
  plan.lineTo(-.62,.077);
  plan.bezierCurveTo(-.5,.078,-.41,.071,-.37,.088);
  plan.bezierCurveTo(-.335,.093,-.34,.07,-.27,.07);
  plan.bezierCurveTo(-.167,.07,-.207,.096,-.087,.1);
  plan.bezierCurveTo(.015,.1,.322,.106,.37,.108);
  plan.bezierCurveTo(.406,.108,.394,.084,.455,.084);
  plan.bezierCurveTo(.54,.084,.484,.117,.619,.113);
  plan.lineTo(.619,-.113);
  plan.bezierCurveTo(.484,-.117,.54,-.084,.455,-.084);
  plan.bezierCurveTo(.394,-.084,.406,-.108,.37,-.108);
  plan.bezierCurveTo(.322,-.106,.015,-.1,-.087,-.1);
  plan.bezierCurveTo(-.207,-.096,-.167,-.07,-.27,-.07);
  plan.bezierCurveTo(-.34,-.07,-.335,-.093,-.37,-.088);
  plan.bezierCurveTo(-.41,-.071,-.5,-.078,-.62,-.077);
  const body=new T.ExtrudeGeometry(plan,{depth:.043,bevelThickness:.005,bevelSize:.005,bevelSegments:3,curveSegments:7});
  const lacquer=new T.MeshStandardMaterial({color:0x722631,roughness:.26,metalness:.09,bumpMap:s.mats.wood.map,bumpScale:.002});
  item(body.rotateX(-PI/2),lacquer,0,.81,z);
  box(.558,.865,z,.011,.017,.16,0x211414);
  box(-.578,.865,z,.009,.017,.11,0x211414);
  const pale=new T.MeshStandardMaterial({color:0xffdb9a,emissive:0xb58762,emissiveIntensity:.24});
  for(let i=0;i<7;i++){
    const radius=.00157-i*.000105;
    const wire=new T.CylinderGeometry(radius,radius,1.138,8,24).rotateZ(-PI/2);
    const pos=wire.attributes.position,rest=pos.array.slice();
    const string=item(wire,pale,-.011,.874,z+(i-3)*.01645);
    string.rotation.y=-(i-3)*.0049/1.138;
    // Fixed ends with a damped fundamental and a faint second harmonic.
    let moving=false;
    s.ticks.push((t,r)=>{
      const hit=gestures.get(r);
      const age=hit?.string===i+1?t-(hit.time??=t):Infinity;
      if(age>.86){
        if(moving){pos.array.set(rest);pos.needsUpdate=true;moving=false;}
        return;
      }
      const a=.012*Math.exp(-5.9*age)*cos((54+2*i)*age);
      const b=.004*Math.exp(-8.4*age)*sin((105+4*i)*age);
      for(let j=0;j<pos.count;j++){
        const phase=(rest[j*3]/1.138+.5)*PI;
        pos.setY(j,rest[j*3+1]+a*sin(phase));
        pos.setZ(j,rest[j*3+2]+b*sin(phase*2));
      }
      moving=true;pos.needsUpdate=true;
    });
    oval(.574,.864,z+(i-3)*.0189,.006,.008,.004,brass,s.metal);
  }
  const marks=[1/8,1/6,1/5,1/4,1/3,2/5,1/2,3/5,2/3,3/4,4/5,5/6,7/8];
  for(const t of marks){
    const r=t===.5?.008:.005;
    oval(.558-t*1.138,.858,z-.079+t*.022,r,.0016,r,0xfff9c2,s.light);
  }
  shade(0,.786,z,1.6,.48);
  tassel(s,.553,.789,z+.334);
  rod([.561,.817,z+.108],[.553,.795,z+.324],.004,thread,s.plain);
  const glow=s.glow(0,.92,z,1.2,0xffca7b,.05);
  s.ticks.push((t,r)=>{glow.material.opacity=r.step===3?.19+.07*sin(t*3):.036;});
}

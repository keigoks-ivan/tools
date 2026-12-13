const colors=[[91,166,152],[216,128,52],[244,218,177]];
const pitch=['低','中','高'];
const stories=[
  '牆那頭，有誰拿筷子敲碗。一截魚尾從牆頭垂下來。',
  '你一回敲，魚尾便縮了回去。一隻黃貓銜著魚，歪頭瞧你。',
  '黃貓把魚擱在磚縫前，往後退了兩步。牆那頭又響了。',
  '磚縫裡探出一雙小爪。魚尾一寸一寸地，給拖了進去。'
];
const phrases=[
  [[0,1,2],[2,0,1],[1,2,0],[2,1,0]],
  [[0,0,1,2],[1,0,2,2],[2,1,1,0],[1,2,0,1]],
  [[2,0,1,0,2],[0,1,2,1,1],[2,2,1,0,1],[1,0,0,2,0]]
];

// Each phrase can be heard again or read with the sound off. A missed
// note keeps the last correct beat so the player can finish at their pace.
export function bowlSong(random=Math.random){
  let verse=0,beat=0,song;
  function deal(){
    const previous=song;
    song=phrases.map((choices,i)=>{
      const deck=choices.filter(c=>previous?.[i]!==c);
      return deck[Math.floor(random()*deck.length)];
    });
    verse=beat=0;
  }
  deal();
  return {
    get verse(){return verse;},
    get beat(){return beat;},
    get line(){return song[verse];},
    get done(){return verse===song.length;},
    get answered(){return !!song[verse]&&beat===song[verse].length;},
    hit(note){
      if(this.done||this.answered||note!==song[verse][beat])return false;
      beat++;
      return true;
    },
    advance(){
      if(this.answered){verse++;beat=0;}
    },
    deal
  };
}

// Orthographic rays through two concentric half ellipsoids and a rounded
// lip. Glaze, window reflections and fine throwing lines are baked once.
const ceramics=[];
function ceramic(canvas,i){
  const w=504,R=w*.486,h=Math.round(w*.68),cy=R*.46;
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(ceramics[i])return ctx.putImageData(ceramics[i],0,0);
  const img=ctx.createImageData(w,h);
  const s=.405,c=Math.sqrt(1-s*s),clay=colors[i];
  let seed=769+i;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const clamp=v=>Math.min(1,Math.max(0,v));
  for(let py=0;py<h;py++){
    const v=(py+.5-cy)/R;
    for(let px=0;px<w;px++){
      const x=(px+.5-w/2)/R,r=x*x+(v/s)**2;
      if(Math.abs(x)>1||v<0&&r>1)continue;
      const inner=r<.91,lip=!inner&&r<=1;
      const radius=inner?Math.sqrt(.91):1,depth=inner?.635:.705;
      let nx,ny,nz,y,z,foot=false;
      if(lip){
        const k=Math.sqrt(r),q=(k-.977)/.023;
        nx=x/k*q;ny=-Math.sqrt(Math.max(0,1-q*q));nz=v/s/k*q;
        y=0;z=v/s;
      }else{
        const inv=(radius/depth)**2;
        const a=c*c+inv*s*s,b=v*c*s*(1-inv);
        const det=b*b-a*(x*x+v*v*(c*c*inv+s*s)-radius*radius);
        if(det<0){
          if(Math.abs(x)>.345||v<.6)continue;
          z=Math.sqrt(.345**2-x*x);y=(v-z*s)/c;
          if(y>.782)continue;
          nx=x/.345;ny=0;nz=z/.345;foot=true;
        }else{
          const d=((inner?-1:1)*Math.sqrt(det)-b)/a;
          z=v*s+d*c;y=v*c-d*s;
          const k=(inner?-1:1)/Math.hypot(x,y*inv,z);
          nx=x*k;ny=y*inv*k;nz=z*k;
        }
      }
      const speck=noise(),fleck=noise();
      const drift=Math.sin(24*x+7*y)*Math.cos(17*y-z*11)+.55*Math.sin(51*y+23*z)*Math.cos(49*x);
      const bands=y+.0015*Math.sin(9*x+z*4)+drift*.0005;
      const lathe=Math.sin(bands*480)+Math.sin(bands*292)+Math.cos(bands*147);
      const ridge=!lip&&!foot&&bands>.081&&bands<.141?Math.sin((bands-.081)*209.44):0;
      ny+=.0029*lathe+.022*ridge+.009*drift+.021*(fleck-.5);
      const eye=clamp(nz*c-ny*s),edge=(1-eye)**3;
      const key=clamp(-nx*.76-ny*.55+nz*.32),fill=clamp(nx*.75-ny*.37-nz*.52);
      let bright=.33+.64*key+.39*fill+.18*edge+.018*drift+.006*lathe+.029*ridge;
      if(inner)bright*=.62+.37*clamp(y*1.7+x*.34+.18);
      if(foot)bright*=.68-.34*clamp((y-.756)*170);
      const rx=nx*eye*2,ry=ny*eye*2+s,rz=nz*eye*2-c;
      const u=(rx+.774)*.588+(rz-.46)*.81,t=ry+.423;
      const window=rx<-.31&&rz>0&&Math.abs(u)<.21&&Math.abs(t)<.292;
      const pane=window&&Math.abs(u)>.013&&Math.abs(t+.052)>.015;
      const sheen=Math.exp(-16*(u*u+t*t))*clamp(-rx+.08)*clamp(rz*3);
      const light=clamp((.20-.84*Math.abs(rx-.72))*5)*clamp((.06-Math.abs(ry+.24))*17)*clamp(-rz*2);
      let spec=(pane?.54:window?.13:0)+sheen*.26+.74*light+.55*edge+.085*clamp(-ry);
      if(foot)spec*=.26;
      if(lip){bright+=.074;spec+=.12;}
      const grain=7*(speck+fleck-1)+(speck<.003?-58:0);
      const idx=(py*w+px)*4;
      for(let j=0;j<3;j++){
        const base=foot&&y>.755?[171,121,86][j]:clay[j];
        const glow=[255,221,160][j];
        img.data[idx+j]=base*bright+spec*glow+grain+(2-j)*(key*8-3);
      }
      img.data[idx+3]=255;
    }
  }
  ctx.putImageData(img,0,0);
  ceramics[i]=img;
}

// A tiny illustration on the wall changes as the story unfolds.
const wallCat='<svg class="clay-cat" viewBox="0 0 170 100" aria-hidden="true">'+
  '<g fill="#d59a52" stroke="#ffe5a7" stroke-width="1.5" stroke-linejoin="round">'+
  '<path d="M50 86Q50 51 77 44Q106 44 122 68Q136 85 139 57Q138 39 147 34Q158 31 158 42Q150 51 152 62Q154 89 124 89Z"/>'+
  '<path d="M46 56Q33 40 37 30L39 8L58 20Q68 17 76 20L92 9L93 38Q93 57 64 63Z"/>'+
  '<ellipse cx="52" cy="85" rx="9" ry="5"/><ellipse cx="78" cy="85" rx="9" ry="5"/></g>'+
  '<path fill="#663617" d="M44 17L51 24L43 28ZM86 18L86 29L80 24ZM58 43L65 43L62 47Z"/>'+
  '<g stroke="#633515" stroke-linecap="round" stroke-width="2" fill="none"><path d="M48 35Q50 40 54 36M72 36Q75 40 78 34M62 47L62 50M61 50Q57 54 55 50M62 50Q66 54 69 49"/>'+
  '<path stroke="#9e5320" stroke-width="4" d="M61 20L61 26M67 20L67 24M100 53L94 64M110 61L104 69M144 52L149 53M145 60L150 61"/></g>'+
  '<g stroke="#ffdc97" fill="none" stroke-linecap="round"><path d="M43 44L24 40M43 47L23 48M81 43L104 39M81 46L101 48M6 90L163 90"/></g>'+
  '<path class="clay-fish" fill="#f7e9ca" d="M58 51Q44 43 31 52L16 44L20 54L14 66L31 58Q43 65 58 55L64 51Z"/>'+
  '<path class="clay-paw" stroke="#ffdc97" stroke-width="10" stroke-linecap="round" fill="none" d="M-3 72L14 82M-4 89L9 88"/></svg>';

const buttons=pitch.map((name,i)=>'<button type="button" data-pitch="'+i+'" aria-label="'+(i+1)+'，'+name+'音" aria-keyshortcuts="'+(i+1)+'">'+
  '<span class="clay-vessel"><i></i><i></i><canvas aria-hidden="true"></canvas></span><span class="clay-note"><b>'+(i+1)+'</b>'+name+'音</span></button>').join('');
const main='<section data-verse="0" tabindex="-1" class="journal clay" aria-labelledby="clay-title">'+
  '<img class="vista" src="./assets/views/wares.jpg" alt="">'+
  '<div class="clay-game"><div class="clay-story">'+
  '<div class="clay-place">西市 · 陶鋪　<span></span></div>'+
  '<h2 id="clay-title">隔牆的碗聲</h2><p aria-live="polite"></p>'+wallCat+'</div>'+
  '<div class="clay-score" aria-label="隔牆的調子"></div>'+
  '<div class="clay-rack" role="group" aria-label="敲碗">'+buttons+'</div>'+
  '<div class="clay-feedback" aria-live="polite"></div>'+
  '<div class="clay-actions"><button type="button" class="affirm" data-bowl="play">再聽一遍</button>'+
  '<button type="button" data-bowl="score" aria-pressed="false">看譜</button>'+
  '<button type="button" data-bowl="leave">回到街上</button></div>'+
  '</div></section>';

export function bowls(pages,sound,close,complete){
  pages.innerHTML=main;
  const root=pages.querySelector('.clay');
  const book=pages.closest('dialog'),events=new AbortController();
  const song=bowlSong();
  const story=root.querySelector('.clay-story p'),counter=root.querySelector('.clay-place span');
  const score=root.querySelector('.clay-score'),hint=root.querySelector('.clay-feedback');
  const primary=root.querySelector('[data-bowl="play"]'),assist=root.querySelector('[data-bowl="score"]');
  const pads=[...root.querySelectorAll('[data-pitch]')];
  pads.forEach((pad,i)=>ceramic(pad.querySelector('canvas'),i));
  let timer,playing=false,show=false,awarded=false;
  const active=()=>root.isConnected&&(!book||book.open)&&!events.signal.aborted;
  const watch=new MutationObserver(()=>{if(!active())dispose();});
  watch.observe(pages,{childList:true});
  function dispose(){
    clearTimeout(timer);watch.disconnect();events.abort();
  }
  if(book)watch.observe(book,{attributes:true,attributeFilter:['open']});

  function flash(i){
    for(const pad of pads)pad.classList.remove('struck');
    const pad=pads[i];
    void pad.offsetWidth;
    pad.classList.add('struck');
    sound('bowl'+i);
  }
  function notation(at=-1,wrong=false){
    if(song.done)return;
    score.innerHTML=song.line.map((note,index)=>{
      const answered=index<song.beat,current=index===at;
      const visible=show||answered||current||playing&&index<at;
      const state=current?(wrong?'miss':'now'):answered?'sung':!playing&&index===song.beat?'waiting':'';
      return '<span class="'+state+'">'+(visible?pitch[note]:'·')+'</span>';
    }).join('');
  }
  function caption(){
    const index=song.verse;
    counter.textContent=index===3?'曲終':'第'+'一二三'[index]+'折';
    root.dataset.verse=index;
    story.textContent=stories[index];
    primary.textContent=song.done?'換首曲子':song.answered?'接著聽':'再聽一遍';
    assist.hidden=song.done||song.answered;
    assist.textContent=show?'收譜':'看譜';
    assist.setAttribute('aria-pressed',String(show));
  }
  function play(){
    clearTimeout(timer);
    playing=true;
    root.focus({preventScroll:true});
    primary.disabled=true;
    for(const pad of pads)pad.setAttribute('aria-disabled','true');
    caption();
    hint.textContent='先聽牆後的調子，記住亮起的碗';
    let at=0;
    function next(){
      if(!active())return;
      if(at<song.line.length){
        notation(at);flash(song.line[at++]);
        timer=setTimeout(next,680-song.verse*55);
      }else{
        playing=false;primary.disabled=false;
        for(const pad of pads){pad.removeAttribute('aria-disabled');pad.classList.remove('struck');}
        notation();
        hint.textContent=song.beat?'從第 '+(song.beat+1)+' 拍接著敲':'照順序輕敲碗沿　·　可按 1、2、3';
      }
    }
    notation();
    timer=setTimeout(next,350);
  }
  function strike(i){
    if(playing)return;
    flash(i);
    if(song.done||song.answered)return;
    if(!song.hit(i)){
      notation(song.beat,true);
      hint.textContent='這一拍是'+pitch[song.line[song.beat]]+'音，再試一次。';
      return;
    }
    notation();
    if(!song.answered){
      hint.textContent='已應 '+song.beat+' 拍　·　還有 '+(song.line.length-song.beat)+' 拍';
      return;
    }
    if(song.verse===2){
      song.advance();
      hint.innerHTML='<span>行記收錄〈隔牆的碗聲〉</span><span>體力和鏡光回滿</span>';
      timer=setTimeout(()=>{if(active())sound('bowlwin');},300);
      if(!awarded){awarded=true;complete();}
    }else hint.textContent='調子對上了。牆頭有動靜。';
    caption();
  }
  root.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button)return;
    if(button.dataset.pitch!==undefined){strike(Number(button.dataset.pitch));return;}
    switch(button.dataset.bowl){
      case 'leave':dispose();close();break;
      case 'score':show=!show;caption();if(!playing)notation();break;
      case 'play':
        if(playing)return;
        if(song.done)song.deal();
        else if(song.answered)song.advance();
        play();break;
    }
  },{signal:events.signal});
  (book||root).addEventListener('keydown',e=>{
    if(!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&/^[123]$/.test(e.key)){
      e.preventDefault();strike(Number(e.key)-1);
    }
  },{signal:events.signal});
  play();
  return dispose;
}

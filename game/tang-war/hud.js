const $=id=>document.getElementById(id),max_=Math.max;
const text=(el,v)=>{if(el.textContent!==v)el.textContent=v};
const width=(el,v)=>{const s=(Math.max(0,Math.min(1,v))*100).toFixed(1)+'%';if(el.style.width!==s)el.style.width=s};

export function createHud(portraits){
  const map=$('map'),g=map.getContext('2d');let sayT=0,queue=[],bannerT=0,lag=1,koBig=0,hintT=0,clock=0,calls=[],field={w:46,n:-74,s:66};
  // The whole field, whatever its shape, centred in the same frame.
  let k=1,ox=0,oz=0;const fit=()=>{const w=field.w*2+8,h=field.s-field.n+4;k=Math.min(map.width/w,map.height/h);ox=(map.width-w*k)/2;oz=(map.height-h*k)/2};
  const edge=(v,a,b)=>Math.min(b,Math.max(a,v)),px=x=>ox+(edge(x,-field.w-3,field.w+3)+field.w+4)*k,pz=z=>oz+(edge(z,field.n-1,field.s+1)-field.n+2)*k;
  function drawMap(w){
    g.clearRect(0,0,map.width,map.height);
    g.fillStyle='rgba(28,20,14,.72)';g.fillRect(0,0,map.width,map.height);
    g.strokeStyle='rgba(224,178,104,.5)';g.lineWidth=2;g.beginPath();w.lanes.forEach((L,i)=>{const x=px(L.x),z=pz(L.front);if(!i)g.moveTo(0,z);g.lineTo(x,z);if(i===w.lanes.length-1)g.lineTo(map.width,z)});g.stroke();
    for(const u of w.units)if(u.alive&&!u.leave){g.fillStyle=u.side?(u.raid?'#ff8a3c':'#7f93ad'):u.k.meek?'#8ef0a0':'#e0493a';g.fillRect(px(u.x)-1.3,pz(u.z)-1.3,2.6,2.6)}
    for(const b of w.bases){if(b.hidden)continue;const x=px(b.x),z=pz(b.z);g.fillStyle=b.owner?'#222c3a':'#b3261b';g.strokeStyle='#f1d492';g.lineWidth=2;g.fillRect(x-8,z-8,16,16);g.strokeRect(x-8,z-8,16,16);g.fillStyle='#fff';g.font='bold 12px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(b.owner?'燕':'唐',x,z+1)}
    for(const o of w.officers)if(o.alive&&!o.gone){g.fillStyle=o.side?'#1c2530':o.mate?'#ff9ad0':'#ffcc55';g.strokeStyle=o.side?'#ff5a48':'#7a1a12';g.lineWidth=2.5;g.beginPath();g.arc(px(o.x),pz(o.z),5.5,0,7);g.fill();g.stroke()}
    for(const t of w.targets)if(!t.broken&&!t.safe){g.fillStyle='#ffb347';g.fillRect(px(t.x)-3.5,pz(t.z)-3.5,7,7)}
    const m=w.script.mark;if(m){const r=9+3*Math.sin(clock*6);g.strokeStyle='#ffe14a';g.lineWidth=3;g.beginPath();g.arc(px(m.x),pz(m.z),r,0,7);g.stroke()}
    const h=w.hero;g.save();g.translate(px(h.x),pz(h.z));g.rotate(Math.PI-h.yaw);g.fillStyle='#fff';g.strokeStyle='#7a1a12';g.lineWidth=2;g.beginPath();g.moveTo(0,-9);g.lineTo(6.5,7);g.lineTo(0,3.5);g.lineTo(-6.5,7);g.closePath();g.fill();g.stroke();g.restore();
  }
  // A great battle's fronts, side by side: who leads each, a rope pulled between red and black, and a stamp when it breaks.
  let frontKey='';
  function fronts(list,w){
    const box=$('fronts'),key=list.map(F=>F.name).join('|');
    if(key!==frontKey){frontKey=key;box.innerHTML=list.map((F,i)=>{const [part,who]=F.name.split('・');const pic=F.who&&portraits[F.who];
      return `<div class="front" data-i="${i}"><div class="fhead"><i class="fface"${pic?` style="background-image:url(${pic})"`:''}>${pic?'':(part||'')[0]}</i><b>${part||''}</b><small>${who||''}</small><em class="fwarn">快撐不住</em><em class="fsos">救援！</em><em class="fgone">將軍退了</em></div><div class="ftug"><i class="ftang"></i><i class="fknot"></i></div>${F.lead?'<div class="fgen"><i></i></div>':''}<span class="fstamp">破</span><span class="fhere">▼</span></div>`}).join('')}
    const h=w.hero;let near=0,d=1e9;w.lanes.forEach((L,i)=>{const e=Math.abs(L.x-h.x);if(e<d){d=e;near=i}});
    box.querySelectorAll('.front').forEach((el,i)=>{const F=list[i];if(!F)return;const k=F.won?100:F.pw;
      el.querySelector('.ftang').style.width=k+'%';el.querySelector('.fknot').style.left=k+'%';
      el.classList.toggle('won',!!F.won);el.classList.toggle('danger',!F.won&&F.pw<30);el.classList.toggle('here',!F.won&&i===near);
      el.classList.toggle('hit',w.time-(F.hitT??-9)<1.2);
      const o=F.lead,g=el.querySelector('.fgen i');if(o&&g){const k=F.out?0:o.hp/o.max;g.style.width=Math.max(0,k*100)+'%';el.classList.toggle('help',!F.won&&!F.out&&k<.6);el.classList.toggle('out',!!F.out)}});
  }
  const api={
    start(w,info){
      field=w.field;fit();document.body.dataset.battle=w.script.battle.id;
      text($('myname'),info.name);$('myface').style.backgroundImage=`url(${portraits[w.hero.id]})`;queue=[];sayT=0;calls=[];bannerT=0;hintT=0;$('hint').classList.remove('on');$('say').classList.remove('on');$('banner').className='';$('feed').innerHTML='';lag=1;
    },
    say(e,cast){queue.push({...e,name:cast[e.who].name});if(queue.length>2)queue.shift()},
    duo(a,b,x,y){const pic=id=>`url(art/faces/big/${id}.webp),url(${portraits[id]})`;const d=$('duo');d.className='';void d.offsetWidth;d.innerHTML=`<div style="background-image:${pic(a)}"><b>${x}</b></div><div style="background-image:${pic(b)}"><b>${y}</b></div><span class="brush">合體</span>`;d.className='on';document.body.classList.add('pairing');clearTimeout(api.pairing);api.pairing=setTimeout(()=>document.body.classList.remove('pairing'),1400)},
    banner(big,small='',kind='',time=2.4){
      const b=$('banner');if(bannerT>0&&!/big|art/.test(kind)&&/big/.test(b.className)){calls.push([big,small,kind,time]);return}
      b.className='';void b.offsetWidth;$('bannerbig').textContent=big;$('bannersmall').textContent=small;b.className='on '+kind;bannerT=time;
    },
    feed(t,kind=''){if($('feed').firstElementChild?.textContent===t)return;const d=document.createElement('div');d.textContent=t;d.className=kind;$('feed').prepend(d);setTimeout(()=>d.classList.add('gone'),3600);setTimeout(()=>d.remove(),4200);while($('feed').children.length>4)$('feed').lastChild.remove()},
    hint(t){const h=$('hint');h.textContent=t;h.classList.add('on');hintT=5.5},
    art(name){const a=$('art');a.textContent=name;a.classList.remove('on');void a.offsetWidth;a.classList.add('on')},
    hurt(k=1){const f=$('red');f.style.setProperty('--k',k);f.classList.remove('on');void f.offsetWidth;f.classList.add('on')},
    update(w,dt){
      clock+=dt;const h=w.hero,s=w.script;
      $('hud').classList.toggle('settled',w.real>10);
      $('hud').classList.toggle('arena',!!s.arena);
      $('top').classList.toggle('quiet',s.clock>4);
      $('top').classList.toggle('showdown',s.phase==='cui');
      width($('hp'),h.hp/h.max);lag=Math.max(h.hp/h.max,lag-dt*.28);width($('hplag'),lag);$('me').classList.toggle('low',h.hp<h.max*.3);
      width($('g1'),h.gauge/50);width($('g2'),(h.gauge-50)/50);$('me').classList.toggle('ready',h.gauge>=50);const pair=h.gauge>=100&&h.state!=='special'&&!!w.partner();$('me').classList.toggle('pair',pair);
      for(const b of document.querySelectorAll('[data-do="special"]')){b.classList.toggle('ready',h.gauge>=50);const t=pair?'合體':'大招';if(b.textContent!==t)b.textContent=t}
      text($('ko'),String(w.stats.ko));
      const c=$('combo');c.classList.toggle('on',h.combo>=5);if(h.combo>=5)text($('combon'),String(h.combo));
      const fr=s.fronts?.();document.body.classList.toggle('clash',!!fr);if(fr)fronts(fr,w);
      text($('goal'),s.goal);text($('detail'),fr?'':s.detail||'');const bar=s.bar?.();$('goalbar').style.visibility=bar==null?'hidden':'visible';if(bar!=null)width($('goalfill'),bar);
      width($('red-morale'),w.morale/100);
      if(w.power){const a=w.power(0),g=w.guard(0),f=x=>x.toFixed(2),cls=a>1.04?'up':a<.96?'down':'';text($('might'),`我軍 攻 ×${f(a)}　防 ×${f(g)}`);$('might').className=cls}
      const foe=h.lock||w.officers.filter(o=>o.alive&&!o.gone&&!o.fled&&!o.cage&&o.side&&(o.engaged||Math.hypot(o.x-h.x,o.z-h.z)<13)).sort((a,b)=>Math.hypot(a.x-h.x,a.z-h.z)-Math.hypot(b.x-h.x,b.z-h.z))[0];
      const cap=foe?null:w.units.find(u=>u.captain&&u.alive&&Math.hypot(u.x-h.x,u.z-h.z)<15);
      $('foe').classList.toggle('on',!!(foe||cap));
      if(foe){text($('foename'),foe.name);text($('foetitle'),foe.counterUntil>w.time?'反擊 · 下一刀雙倍':foe.onPhase?'逼退 · '+foe.title:foe.title);
        const end=foe.onPhase?foe.retreat:0;
        width($('foehp'),(foe.hp/foe.max-end)/(1-end));width($('foepoise'),foe.state==='broken'?1-foe.t/2.6:foe.poise/100);$('foe').classList.toggle('broken',foe.state==='broken');$('foeface').style.backgroundImage=`url(${portraits[foe.who]})`;$('foeface').style.display=''}
      else if(cap){text($('foename'),'守寨校尉');text($('foetitle'),cap.base.name);width($('foehp'),cap.hp/cap.max);width($('foepoise'),0);$('foe').classList.remove('broken');$('foeface').style.display='none'}
      sayT-=dt;if(sayT<=0){
        if(queue.length){const q=queue.shift();q.hold=max_(q.hold,api.voice?.(q)||0);$('sayface').style.backgroundImage=`url(${api.face?.(q)||portraits[q.who]})`;text($('sayname'),q.name);text($('saytext'),q.text);$('say').className='on '+(q.side?'foe':'');sayT=q.hold}
        else if(sayT<-.2)$('say').classList.remove('on');
      }
      if(bannerT>0&&(bannerT-=dt)<=0){$('banner').className='';const n=calls.shift();if(n)api.banner(...n)}
      if(hintT>0&&(hintT-=dt)<=0)$('hint').classList.remove('on');
      if((api.n=(api.n||0)+1)%3===0)drawMap(w);
    }
  };
  return api;
}

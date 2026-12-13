// Establishing shots use the active district, including its current sky and sun.
// Camera position, subject and lateral truck are in game metres.
const shots={
  brickfields:[-335,44,-211, 125,31,-116, 38,7],
  market:[-208,39,148, 42,14,22, 50,2],
  merdeka:[-238,71,-123, 34,14,16, 50,17],
  penang:[570,50,-335, 266,6,-52, -22,63],
  kampung:[350,40,-368, 23,27,-196, -43,19],
  bintang:[-389,46,1, -40,36,8, 76,0],
  titiwangsa:[302,64,-72, 36,28,-2, -13,49],
  klcc:[441,171,337, 77,176,72, -47,42],
  arcade:[-42,39,-367, 65,24,-120, 40,37],
  river:[105,68,102, 468,40,250, 51,-36],
  beitou:[-192,70,-337, 27,34,-83, 42,17],
  songyan:[-298,69,-195, 33,14,10, 38,-22],
  grassland:[-359,58,-225, 69,18,146, 64,-15],
  skyline:[204,233,-71, -66,252,500, -64,-34],
  lock:[-272,58,171, -51,15,71, 62,3],
  tsukuda:[246,54,235, -70,35,6, -61,19],
  toyosu:[-286,41,200, 22,17,77, 45,9],
  rail:[415,51,-358, 148,17,-461, -40,5],
  wakasu:[381,47,218, 39,38,361, -56,-12],
  aomi:[339,74,-211, -86,14,-360, -43,31],
  landing:[-572,54,-148, -415,11,75, 27,10],
};
export function frameDistrict(camera,stage,progress,world,reading=false) {
  const [x,y,z,tx,ty,tz,dx,dz]=shots[stage.route.district || stage.battlefield];
  const u=progress*(1.4-.4*progress);
  const mountain=stage.route.district==='grassland';
  const cx=x+dx*u, cz=z+dz*u;
  const eye=mountain?world.height(cx,cz):0;
  const target=mountain?world.height(tx,tz):0;
  camera.position.set(cx,eye+y*(1-.14*u),cz);
  camera.lookAt(tx,target+ty*(1-.08*u),tz);
  camera.fov=58-6*u+12*Math.max(0,1.25-camera.aspect);
  if(reading && camera.aspect>1.1)camera.setViewOffset(innerWidth,innerHeight,-Math.round(innerWidth*.193),0,innerWidth,innerHeight);
  else if(camera.view?.enabled)camera.clearViewOffset();
  else camera.updateProjectionMatrix();
}

const colours={kl:'#ffd088',taipei:'#80f5d7',tokyo:'#a4ceff',landing:'#a4ceff'};
const titles={kl:'吉隆坡環線',taipei:'台北雨線',tokyo:'東京左翼',landing:'東京左翼'};
const pad=v=>String(v).padStart(2,'0');

export function chart(route){
  const {pts,fork,secs}=route, bounds=fork?[...pts,fork.alternate]:pts;
  const xx=bounds.map(p=>p[0]), zz=bounds.map(p=>p[1]);
  const x=Math.min(...xx), z=Math.min(...zz), w=Math.max(...xx)-x,h=Math.max(...zz)-z;
  const scale=Math.min(310/(w||1),126/(h||1));
  const coord=([u,v])=>[Math.round(172+(x+w/2-u)*scale),Math.round(79+(z+h/2-v)*scale)];
  const positions=pts.map(coord);
  const alt=fork?[positions[fork.via-1],coord(fork.alternate),positions[fork.via+1]].join(' '):'';
  const path=positions.join(' ');
  return `<svg role="img" aria-label="作戰路線，圓環表示檢查點，菱形表示終點" viewBox="0 0 344 158" fill="none" stroke-linejoin="round">
    <polyline points="${path}" stroke="currentColor" stroke-opacity=".12" stroke-width="9"/>
    <polyline points="${path}" stroke="currentColor" stroke-width="2.4"/>
    ${alt?`<polyline points="${alt}" stroke="#ffc465" stroke-width="2.5" stroke-dasharray="6 4"/>`:''}
    ${secs.map((s,i)=>{
      const [cx,cy]=positions[s.at];
      if(i===secs.length-1)return `<path transform="translate(${cx} ${cy})" d="M-8 0 0 -8 8 0 0 8Z" stroke="#ffc465" stroke-width="2.5" fill="#091721"/>`;
      return `<circle cx="${cx}" cy="${cy}" r="${route.cp.includes(i+1)?5.5:2.5}" stroke="currentColor" stroke-width="2" fill="${route.cp.includes(i+1)?'#091721':'currentColor'}"/>`;
    }).join('')}
    <circle cx="${positions[0][0]}" cy="${positions[0][1]}" r="5.5" fill="white"/>
  </svg>`;
}

export function missionCard(stage,n,total,pilot){
  const {route,battlefield:b,fieldLabel,name,en,brief,enc}=stage;
  const distance=(enc.len/1000).toFixed(2);
  const first=route.advance?.[0]||'外港灘頭',last=route.advance?.at(-1)||'基地核心';
  const task=route.fork ? '分流　'+route.fork.street+' ／ '+route.fork.detour
    : route.secs.some(s=>s.altitude)?'空中航段　'+Math.max(...route.secs.map(s=>s.altitude||0))+' m'
    : route.secs.some(s=>s.posts?.length)?'遠距攔截' : route.secs.some(s=>s.through)?'機動突破':'正面突入';
  return `<section class="dispatch" style="--signal:${colours[b]}">
    <header><b>${titles[b]}</b><span>${pad(n)}　/　${pad(total)}</span></header>
    <article>
      <div class="call">${fieldLabel}　／　${pilot}</div>
      <h1>${name}</h1><div class="subtitle">${en}</div>
      ${brief.map(t=>`<p>${t}</p>`).join('')}
    </article>
    <aside>
      <div class="readout"><b>行動路線</b><span>${distance} km　·　${pad(route.secs.length)} 區</span></div>
      ${chart(route)}
      <div class="track">${first}　→　${last}</div>
      <div class="route-mode">${task}</div>
    </aside>
    <div class="launchPrompt">按任意鍵或輕觸出擊　▶</div>
  </section>`;
}

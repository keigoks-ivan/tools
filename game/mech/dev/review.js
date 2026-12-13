import { SHOP_LABELS, SHOP_SUBTITLES, PORT_LABELS, CIVIC_LABELS, JAPANESE_FONT } from '../urban.js?v=10';
// 開發用：透過真實遊戲模組與既有除錯介面做固定步進，所有載入均帶 mute。
const frame = document.querySelector('#game'), report = document.querySelector('#report'), state = document.querySelector('#state');
let win, result = [], errors = [], post, renderer;
const assert = (ok, message) => { if (!ok) throw Error(message); result.push(message); report.textContent = JSON.stringify({ checks: result, errors }, null, 2); };
const wait = async (f) => { for (let i = 0; i < 600; i++) { if (f()) return; await new Promise(r => setTimeout(r, 100)); } throw Error('載入逾時'); };
async function load(path, query = '') {
  result = []; errors = []; state.textContent = '載入中';
  document.querySelector('#captures').replaceChildren();
  let html = await (await fetch(path, { cache: 'no-store' })).text();
  // 每次檢查使用同一組新版本模組，避免 iframe 重載仍沿用已驗收的舊美術。
  const revision = Date.now();
  const baseMatch = html.match(/<base href="([^"]+)">/);
  const entryBase = new URL(baseMatch ? baseMatch[1] : path, new URL(path, location.href)).href;
  html = html.replace(/<base href="[^"]+">/, '');
  html = html.replace(/(<script type="importmap">)([\s\S]*?)(<\/script>)/, (_, a, json, b) => {
    const map = JSON.parse(json);
    for (const file of ['japanese-cars.mjs', 'car-material.js', 'zero/props.js', 'kobe-street.mjs', 'kobe-kitano.js', 'kobe-garden.mjs', 'kobe-heritage.mjs', 'scenic-music.mjs', 'kobe-history.mjs', 'kobe-history-plaques.mjs', 'zero/vehicle-ops.mjs', 'zero/vehicle-story.mjs', 'zero/vehicle-routes.mjs', 'zero/vehicle-model.mjs', 'zero/ground-vehicle.mjs', 'audio.js', 'kobe-autumn.js', 'kobe-harbor.mjs', 'kobe-city.mjs', 'kobe-relief.mjs', 'urban.js', 'japan.js', 'textures.js', 'anim.js', 'env.js', 'preview.js', 'streetfront.js', 'stages.js', 'battlefields.js', 'fieldart.js', 'encounter.js', 'post.js', 'roofline.js', 'mechs.js', 'combat.js', 'cockpit.js', 'player.js', 'flight.mjs', 'vehicles.js', 'hud.js', 'zero/kit.js', 'zero/map.js', 'zero/guns.js', 'zero/fxl.js', 'zero/human.js', 'zero/viewmodel.js', 'zero/main.js', 'zero/mission-props.mjs', 'zero/hud.js', 'zero/sfx.js', 'zero/mech6.js', 'lastline/map.js', 'lastline/script.js', 'lastline/mission.js', 'lastline/convoy.js', 'lastline/escort.mjs', 'lastline/operations.mjs', 'lastline/foot-ops.js', 'input.js', 'tactics.js', 'reinforcements.mjs', 'zero/ai.js', 'zero/script.js', 'zero/patrol.js', 'zero/recon.js', 'zero/field.js']) {
      const url = new URL('/game/mech/' + file, location.href).href;
      for (const key of Object.keys(map.imports)) if (new URL(key, entryBase).href === url) delete map.imports[key];
      map.imports[url] = url + '?qa=' + revision;
    }
    return a + JSON.stringify(map) + b;
  });
  html=html.replace(/(<script type="module" src=")([^"]+)(")/g,(_,a,url,b)=>a+url+(url.includes('?')?'&':'?')+'qa='+revision+b);
  // 固定步進測試不隨其他瀏覽分頁切換而暫停。
  const control = `<base href="${entryBase}"><script>Object.defineProperty(document,'hidden',{value:false,configurable:true});window.__qaErrors=[];addEventListener('error',e=>__qaErrors.push(e.message));addEventListener('unhandledrejection',e=>__qaErrors.push(String(e.reason?.stack||e.reason)));window.__raf=[];window.requestAnimationFrame=fn=>(__raf.push(fn),__raf.length);window.__step=(n=1)=>{for(let i=0;i<n;i++){const q=__raf.splice(0);for(const f of q)f(performance.now())}};<\/script>`;
  // srcdoc has its own queryless URL, so replace the main module with an explicit wrapper setting the desired query via parent-provided URLSearchParams.
  const setup = `<script>const NativeParams=URLSearchParams;window.URLSearchParams=class extends NativeParams{constructor(v){super(v===location.search?'${query}':v)}};<\/script>`;
  frame.srcdoc = html.replace('<head>', '<head>' + control + setup);
  win = frame.contentWindow;
  await new Promise(r => frame.onload = r);
  await wait(() => win.__game || win.__G || win.__mechs);
  // Each iframe gets its own module instance; use the iframe's module graph.
  const script = win.document.createElement('script'); script.type = 'module';
  script.textContent = `import * as T from 'three'; import {SEE} from '/game/mech/mechs.js'; T.Clock.prototype.getDelta=()=>1/60; window.__T=T; window.__see=SEE;`;
  win.document.head.append(script); await wait(() => win.__T);
  if (win.__G) await wait(() => win.__flow && win.__flow.chapter > 0);
  const world=win.__game?.world||win.__world||win.__G?.world;
  if(world) {
    await wait(()=>world.A.surfaceReady.value===1 && world.fieldFoliageReady && world.cityFacadeReady);
    assert(await world.forestLoaded&&world.A.forestReady.value===1,'秋季六甲山的 512 林冠色彩與高度材質已載入');
    assert(world.A.surfaceAtlas.value.image.width===1024 && [0,1,2,3,4].every(i=>world.A.fac[i][0].image.width===512 && world.A.fac[i][0].name.startsWith('city-')),'共用建材 1024；三款城市立面均使用 512 貼圖');
    if(win.__G && win.__flow.chapter < (win.__S.FIRST_MECH||6)) assert(world.cityTreeMeshes.every(m=>!m.visible),'步兵模式不因枝葉延遲載入而打開遠處樹林');
    await world.carEnvironmentReady;
  }
  await win.document.fonts.load('bold 45px "Noto Sans JP"', SHOP_LABELS.concat(SHOP_SUBTITLES, PORT_LABELS, CIVIC_LABELS).join(''));
  win.__step(2); frame.focus();
  errors = win.__qaErrors;
}
async function save(name = 'capture', clean = false) {
  if (!post) return;
  // 前一張 PNG 的非同步儲存可能讓 iframe 失焦；新畫面前恢復這種自動暫停。
  if(win.document.querySelector('#pause')?.style.display==='flex'&&!win.__history?.isOpen&&!win.__G?.ground.reader.isOpen&&(!win.__G?.ground.menu||win.__G.ground.menu.hidden))win.document.querySelector('#resume').click();
  post.render(1);
  const cv = win.document.createElement('canvas'); cv.width = renderer.domElement.width; cv.height = renderer.domElement.height;
  const cx = cv.getContext('2d'); cx.drawImage(renderer.domElement, 0, 0);
  {
    const pixels=cx.getImageData(0,0,cv.width,cv.height).data;
    let visible=false;for(let i=0;i<pixels.length;i+=256)if(pixels[i]+pixels[i+1]+pixels[i+2]>12){visible=true;break;}
    assert(visible,'截圖 '+name+' 有實際畫面，不是空白畫布');
  }
  if (!clean) for (const c of win.document.querySelectorAll('canvas[id^="hud"]')) cx.drawImage(c, 0, 0, cv.width, cv.height);
  const data = cv.toDataURL('image/png');
  const a = document.createElement('a'); a.href = data; a.download = name + '.png'; a.textContent = '下載 ' + name;
  document.querySelector('#captures').append(a);
  // Preview PNG includes only the game canvas, captured immediately after rendering.
  const img = document.createElement('img'); img.src = data; img.style.width = '180px'; a.append(img);
}
async function mech() {
  await load('/game/mech/index.html', '?mute&nobrief&fps=0');
  const G = win.__game; post = G.post; renderer = post.renderer;
  for (let n = 1; n <= 10; n++) {
    G.launch(n); assert(G.combat.rifle.mag === 40 && G.combat.rifle.ammo === 40, `第 ${n} 關機槍裝填 40 發`); G.run(4); G.fake = { my: 1, mx: 0.3, fire: true, boost: false }; G.run(0.5); G.fake = null;
    assert(G.combat.stage === n && !G.player.pos.toArray().some(v => !Number.isFinite(v)), `本篇第 ${n} 關啟動、移動與射擊`);
    assert(G.combat.enemies.every(e => e.pos.toArray().every(Number.isFinite)), `第 ${n} 關敵人座標正常`);
    G.toTitle();
  }
  const sizes = [];
  for (const q of [0, 2, 1, 0, 1]) {
    win.document.querySelector(`[data-q="${q}"]`).click();
    const s = renderer.getDrawingBufferSize(new win.__T.Vector2());
    const rt = post.composer.renderTarget1;
    assert(rt.width === s.x && rt.height === s.y, `畫質 ${q}：後製 ${rt.width}×${rt.height} 與畫布一致`);
    sizes.push({ q, width: rt.width, height: rt.height, samples: rt.samples });
    G.tick(1 / 60);
  }
  G.launch(1); G.run(3.5);
  const C = G.combat;
  let continuous = true;
  for (let i = 0; i < 39; i++) { C.rifle.cd = 0; C.fireRifle(); continuous &&= C.rifle.reload < 0; }
  assert(continuous && C.rifle.ammo === 1, '連射 39 發仍未換彈');
  C.rifle.cd = 0; C.fireRifle(); assert(C.rifle.ammo === 0 && C.rifle.reload >= 0, '第 40 發後才自動換彈');
  G.run(2.1); assert(C.rifle.ammo === 40 && C.rifle.reload < 0, '換彈恢復 40 發');
  G.input.keys.add('KeyW');
  win.dispatchEvent(new win.Event('blur'));
  assert(G.state === 'paused' && G.input.keys.size === 0, '失焦自動暫停、清除持續移動');
  win.document.querySelector('#resume').click(); G.tick(1 / 60);
  assert(G.state === 'play', '暫停後恢復戰鬥');
  await save('mech-battle');
  report.textContent = JSON.stringify({ checks: result, sizes, memory: renderer.info.memory, errors }, null, 2);
  state.textContent = errors.length ? '有錯誤' : '本篇通過';
}

async function enemyMotion() {
  await load('/game/mech/index.html', '?mute&nobrief&all&fps=0');
  const G=win.__game,T=win.__T; post=G.post; renderer=post.renderer;
  G.launch(8); if(G.state==='paused')win.document.querySelector('#resume').click();
  const C=G.combat,W=G.world, foes=[];
  const base=C.enc.E.pts[0];
  for(const [i,kind] of ['grunt','ace','heavy'].entries()) {
    const x=base.x+(i-1)*24,z=base.z+55;
    const e=C.spawn(kind,i,3,{x,z,tx:x,tz:z+30,ground:true});
    e.vel.set(0,0,0);e.boostT=0;e.face=e.m.legYaw=0;e.dropping=false;e.grounded=true;
    foes.push(e);
  }
  C.hurt=()=>{};
  for(let i=0;i<900;i++)C.updateEnemies(1/60);
  for(const e of foes) {
    assert(e.m.stepCount>2, `${e.kind} 實際 AI 移動並觸發腳步`);
    assert(e.pos.toArray().every(Number.isFinite), `${e.kind} AI 位置正常`);
  }
  G.cockpit.root.visible=false; G.hero.root.visible=false; post.cockpit.enabled=false;
  const steps=[];
  for(const [i,e] of foes.entries()) {
    e.pos.set(base.x+(i-1)*24,W.height(base.x+(i-1)*24,base.z+55),base.z+55);e.m.legYaw=0;
    const st={vel:new T.Vector3(0,0,8),grounded:true,boost:0,torsoYaw:0,aim:new T.Vector3(e.pos.x,12,e.pos.z+200),groundAt:e.groundAt,brace:0};
    const before=e.m.stepCount;
    for(let n=0;n<240;n++) {e.pos.addScaledVector(st.vel,1/60);e.m.animate(1/60,st);}
    const contacts=e.m.footContacts.mesh;
    assert(contacts.visible&&contacts.count===2,`${e.kind} 近距離雙腳接地陰影`);
    e.m.animate(1/60,{...st,contactRange:200});
    assert(!contacts.visible,`${e.kind} 遠處關閉接地陰影`);
    e.m.animate(1/60,{...st,contactRange:50});
    assert(contacts===e.m.footContacts.mesh&&contacts.visible,`${e.kind} 靠近後沿用同一組陰影`);
    steps.push({kind:e.kind,steps:e.m.stepCount-before});
    assert(e.m.motion.g>.9, `${e.kind} 步態完整進入行走`);
    for(const b of Object.values(e.m.bones)) if(b?.quaternion)assertSilent(b.quaternion.toArray().every(Number.isFinite),'骨架旋轉無效');
  }
  const center=foes[1].pos;
  G.camera.position.set(center.x+25,center.y+16,center.z+33);G.camera.lookAt(center.x+10,center.y+11,center.z);G.camera.updateMatrixWorld();
  await save('enemy-weighted-walk');
  const heavy=foes[2],grunt=foes[0],ace=foes[1];
  const muzzle=e=>{e.m.muzzle.updateWorldMatrix(true,false);return e.m.muzzle.getWorldPosition(new T.Vector3());};
  C.bullet(grunt,muzzle(grunt),G.player.pos.clone().add(new T.Vector3(0,10,0)),200);
  assert(grunt.m.recoil===.5,'一般機開槍觸發後座力');
  C.shell(heavy,muzzle(heavy),G.player.pos.clone().add(new T.Vector3(0,10,0)),210,800);
  assert(heavy.m.recoil===1.2,'重裝砲擊觸發較強後座力');
  for(const e of foes) {
    const st={vel:new T.Vector3(),grounded:true,boost:0,torsoYaw:0,aim:new T.Vector3(e.pos.x,12,e.pos.z+200),groundAt:e.groundAt,brace:1};
    for(let n=0;n<30;n++){if(n%6===0)e.m.recoil=e.kind==='heavy'?1.2:.5;e.m.animate(1/60,st);}
    assert(e.m.motion.brace>.9,`${e.kind} 射擊支撐姿態`);
  }
  ace.m.swing=.88;ace.m.animate(1/60,{vel:new T.Vector3(),grounded:true,boost:0,torsoYaw:0,aim:null,groundAt:ace.groundAt});
  assert(ace.m.bones.torso.rotation.y<-.05,'王牌機揮砍先扭腰蓄力');
  await save('enemy-combat-brace');
  ace.m.swing=.45;ace.m.animate(1/60,{vel:new T.Vector3(),grounded:true,boost:0,torsoYaw:0,aim:null,groundAt:ace.groundAt});
  assert(ace.m.bones.torso.rotation.y>.25,'王牌機揮砍帶動軀幹');
  // 骨架更新本身不增加渲染資源，射擊特效另由既有粒子池管理。
  const settle=()=>{for(let i=0;i<600;i++)for(const e of foes)e.m.animate(1/60,{vel:new T.Vector3(),grounded:true,boost:0,torsoYaw:0,aim:null,groundAt:e.groundAt}); post.render(1);};
  settle(); const before={...renderer.info.memory}; settle();
  assert(renderer.info.memory.geometries===before.geometries && renderer.info.memory.textures===before.textures,'重複骨架動作沒有新增 GPU 幾何或貼圖');
  assert(errors.length===0,'敵機靜音戰鬥與動畫沒有執行錯誤');
  report.textContent=JSON.stringify({checks:result,steps,steadyBefore:before,steadyAfter:renderer.info.memory,errors},null,2);state.textContent='敵機動作通過';
}

async function flight() {
  const checks=[],stats=[];
  for(const path of ['', 'zero/', 'lastline/']) {
    const main=path==='';
    await load('/game/mech/'+path+'index.html',main?'?mute&nobrief&all&fps=0':'?mute&ch='+(path==='zero/'?6:4)+'&all&fps=0');result=checks;
    if(!main)await wait(()=>win.__m6);
    const M=main?win.__game:win.__m6,W=main?M.world:win.__world,T=win.__T;
    renderer=main?M.post.renderer:win.__renderer;post=main?M.post:{render:()=>win.__step(1)};
    const render=renderer.render.bind(renderer);renderer.render=()=>{};
    const step=n=>{for(let i=0;i<n;i++){if(main)M.tick(1/60);else win.__step(1);}};
    const press=(code,on=true)=>win.dispatchEvent(new win.KeyboardEvent(on?'keydown':'keyup',{code}));
    const tap=code=>{press(code);step(1);press(code,false);step(1);};
    if(main){M.launch(8);if(M.state==='paused')win.document.querySelector('#resume').click();}
    else win.document.querySelector('#resume').click();
    step(220);
    const C=M.combat,p=M.player,hero=M.hero,hurt=C.hurt;C.hurt=()=>{};
    const ground=new T.Vector3(p.pos.x,W.height(p.pos.x,p.pos.z),p.pos.z),air=ground.clone().add(new T.Vector3(0,260,0));
    W.followShadow(air);W.sun.updateMatrixWorld(true);W.sun.target.updateMatrixWorld(true);W.sun.shadow.updateMatrices(W.sun);
    for(const point of [ground,air]) {
      const ndc=point.clone().project(W.sun.shadow.camera);
      assert(Math.max(Math.abs(ndc.x),Math.abs(ndc.y),Math.abs(ndc.z))<1,(path||'本篇')+' 最高飛行高度與下方地面同時在陰影範圍');
    }
    assert(W.viewP===air,(path||'本篇')+' 遠景細節仍使用實際玩家高度');
    // 原點已是海床，地面攔截與降落改在西岸跑道驗證。
    const x=main?-450:path==='zero/'?180:560,z=main?-120:path==='zero/'?120:250;
    if (main) assert(W.height(x,z)>=0 && W.height(0,z)<0,'起降點位於跨海關的西岸跑道');
    p.pos.set(x,W.height(x,z),z);p.vel.set(0,0,0);p.grounded=true;p.flying=false;p.en=100;p.overheat=0;p.lockMove=0;p.yaw=0;
    tap('KeyT');step(100);assert(p.flying&&!p.grounded&&p.pos.y>W.height(x,z)+6,(path||'本篇')+' T 起飛');
    press('Space');step(180);press('Space',false);step(120);
    const high=p.pos.y;step(120);
    assert(Math.abs(p.pos.y-high)<.4&&high>W.height(x,z)+60,(path||'本篇')+' 上升後放開可定高');
    const en=p.en;press('KeyW');press('ShiftLeft');step(100);press('ShiftLeft',false);press('KeyW',false);
    const speed=p.speed;assert(speed>60&&p.en<en-20,(path||'本篇')+' 空中高速推進消耗 EN');
    if(hero.root.userData.originalCangyan) {
      assert(hero.flames.length===2&&hero.flames.every(f=>f.g.visible&&f.g.scale.y>f.len*.5),(path||'本篇')+' 蒼焰雙推進艙在高速飛行時均有尾焰');
    }
    step(150);const before=p.pos.y;press('ControlLeft');step(60);press('ControlLeft',false);step(90);
    assert(p.pos.y<before-15&&p.flying,(path||'本篇')+' Ctrl 下降後重新定高');
    tap('KeyV');tap('KeyV');assert(p.flying,(path||'本篇')+' V 切換兩種視角保留飛行');
    const triangles=hero.meshes.reduce((n,m)=>n+(m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count)/3,0);
    assert(triangles<=80000&&hero.meshes.length<=30,(path||'本篇')+' 空戰機體沿用八萬三角形、三十網格預算');
    for(const b of Object.values(hero.bones))if(b?.quaternion)assertSilent(b.quaternion.toArray().every(Number.isFinite),'空中姿勢旋轉必須有限');
    if(!hero.root.userData.originalCangyan)assert(hero.wings.length>0&&hero.wings.every(w=>Math.abs(w.g.rotation.z)>.3),(path||'本篇')+' 空戰翼實際展開');
    if(main) {
      const foes=[];
      p.pos.set(x,W.height(x,z)+110,z);p.vel.set(0,0,0);p.flightAltitude=p.pos.y;p.en=100;
      C.enc=null;C.enemies.forEach(e=>e.m.root.removeFromParent());C.enemies.length=0;C.events.length=0;
      for(let i=0;i<5;i++){
        const kind=i===4?'heavy':'grunt',ex=x+(i-2)*24,ez=z-120;
        const e=C.spawn(kind,i,3,{x:ex,z:ez,tx:ex,tz:ez,ground:true});e.vel.set(0,0,0);e.dropping=false;e.grounded=true;foes.push(e);
      }
      step(300);
      const interceptors=foes.filter(e=>e.airborne);
      assert(interceptors.length>0&&interceptors.length<=3,'實際 AI 升空追擊，最多三架攔截');
      assert(interceptors.some(e=>e.pos.y-W.height(e.pos.x,e.pos.z)>35)&&!foes[4].airborne,'攔截機改變高度，重裝機留在地面');
      const e=interceptors[0];e.pos.copy(p.pos).add(new T.Vector3(0,80,0));e.m.root.updateMatrixWorld(true);
      C.lockTarget=null;C.soft=null;C.eye.copy(p.pos).add(new T.Vector3(0,10,0));C.aimDir.set(0,1,0);C.aimSkip=0;C.rifle.cd=0;C.rifle.reload=-1;
      const hp=e.ap;C.fireRifle();assert(e.ap<hp,'實際步槍能命中正上方敵機');
      const armor=p.ap;
      assert(C.shield.cooldown===0,'防護罩可用');
      C.updateShield(1/60,true);hurt.call(C,520,e.pos,'beam');
      assert(C.shield.active&&hero.shieldField.mesh.visible&&C.shield.level<1&&p.ap===armor,'防護罩在空中吸收上方敵機的攻擊');
      C.stopShield();assert(!hero.shieldField.mesh.visible&&C.shield.cooldown>0,'防護罩收起並開始冷卻');
      const ray=W.raycast.bind(W);W.raycast=()=>.5;for(const f of foes)f.losT=0;
      for(let i=0;i<210;i++)C.updateEnemies(1/60);W.raycast=ray;
      assert(foes.every(f=>!f.airborne),'失去目視三秒後停止追蹤空中高度');
      const seaPatrol=C.spawn('grunt',0,1,{x:0,z:350,ground:true});
      assert(seaPatrol.airborne&&!seaPatrol.grounded&&seaPatrol.pos.y>20,'跨海出場的攔截機已升空');
      const heavy=foes[4];heavy.pos.set(-224,0,350);heavy.grounded=true;heavy.vel.set(20,0,0);
      C.moveEnemy(heavy,.25,false);
      assert(heavy.pos.x<=-220&&!heavy.airborne,'岸防重裝機不追入航道');
      step(150);renderer.render=render;M.tick(1/60);const memory={...renderer.info.memory};
      const pose=p.animState(C.aimPoint);
      for(let i=0;i<300;i++){pose.flight=i%2;hero.animate(1/60,pose);}post.render(1);
      assert(renderer.info.memory.geometries===memory.geometries&&renderer.info.memory.textures===memory.textures,'重複飛行動作沒有新增 GPU 幾何或貼圖');
      p.yaw=Math.PI;p.pitch=-.16;step(45);if(!hero.root.visible)tap('KeyV');
      await save('mech-air-combat');renderer.render=()=>{};
    }
    press('KeyC');step(600);press('KeyC',false);
    assert(p.grounded&&!p.flying&&(main?M.state==='play':!M.ending),(path||'本篇')+' C 安全落地後任務持續 '+JSON.stringify({grounded:p.grounded,flying:p.flying,state:M.state,ending:M.ending,position:p.pos.toArray(),ground:W.height(p.pos.x,p.pos.z)}));
    assert(errors.length===0,(path||'本篇')+' 空戰靜音測試沒有執行錯誤');
    stats.push({path:path||'main',heldAltitude:high,boostSpeed:speed,triangles,meshes:hero.meshes.length,memory:renderer.info.memory});
    renderer.render=render;step(1);
  }
  report.textContent=JSON.stringify({checks,stats,errors},null,2);state.textContent='三款空戰通過';
}

async function flightArt() {
  await load('/game/mech/index.html','?mute&nobrief&all&fps=0');
  const M=win.__game,p=M.player;post=M.post;renderer=post.renderer;
  const render=renderer.render.bind(renderer);renderer.render=()=>{};
  M.launch(1);if(M.state==='paused')win.document.querySelector('#resume').click();M.run(3.7);M.combat.hurt=()=>{};
  p.pos.set(240,0,480);p.vel.set(0,0,0);p.grounded=true;p.yaw=Math.PI;p.pitch=-.12;p.en=100;
  const press=(code,on=true)=>win.dispatchEvent(new win.KeyboardEvent(on?'keydown':'keyup',{code}));
  press('KeyT');M.tick(1/60);press('KeyT',false);press('Space');M.run(4);press('Space',false);M.run(1);
  if(!M.hero.root.visible){press('KeyV');M.tick(1/60);press('KeyV',false);}
  press('KeyW');press('ShiftLeft');M.run(1.1);renderer.render=render;M.tick(1/60);
  assert(p.flying&&p.speed>60&&M.hero.root.visible,'神戶上空實際高速飛行與背後視角');
  await save('mech-kobe-flight');
  M.camera.position.set(p.pos.x+14,p.pos.y+13,p.pos.z+24);M.camera.lookAt(p.pos.x,p.pos.y+10,p.pos.z);M.camera.updateMatrixWorld();
  win.__see.c.value.w=0;win.__see.t.value.w=0;win.__see.a.value=0;
  const blur=post.u.speed.value;post.u.speed.value=0;await save('mech-flight-airframe',true);post.u.speed.value=blur;
  press('KeyW',false);press('ShiftLeft',false);
  assert(errors.length===0,'飛行畫面沒有執行錯誤');state.textContent='空戰畫面通過';
}

async function battlefields() {
  localStorage.setItem('mech.view','1');
  await load('/game/mech/index.html', '?mute&nobrief&all&fps=0');
  const G = win.__game, T = win.__T, W = G.world; post = G.post; renderer = post.renderer;
  const budgets = [];
  for (const n of [4,5,6,7,8,9]) {
    G.launch(n); if(G.state==='paused') win.document.querySelector('#resume').click(); G.run(4); if(W.fieldTrees)await wait(()=>W.fieldFoliageReady); const C = G.combat, E = C.enc;
    assertSilent(W.fieldTreeMaterial.map?.image.width===512,'枝葉贴圖未載入或超過 512 像素 GPU 預算');
    W.fieldGroup.traverse(o=>{
      if(!o.isMesh)return;
      for(const [key,a] of Object.entries(o.geometry.attributes)){
        if(a.isInstancedBufferAttribute)assertSilent(o.isInstancedMesh && a.count*a.meshPerAttribute>=o.count,'場地實例屬性不足：'+key);
        else assertSilent(a.count===o.geometry.attributes.position.count,'場地頂點屬性不足：'+key);
      }
    });
    const terrain=W.terrainMesh.geometry, pos=terrain.attributes.position, grid=W.terrain;
    const bay=!!C.def.route.bayCrossing,landing=C.def.frontline==='landing';
    // 海灣裁掉格網中間的陸地。海面獨立繪製，碰撞取樣回傳正下方的海床。
    const floorMatches=(x,z,y)=>bay&&Math.abs(x)<220&&Math.abs(z)<1500?
      W.height(x,z)===-8 && W.terrainMesh.material.userData.bayCrossing.value===1:Math.abs(W.height(x,z)-y)<.002;
    assertSilent(pos.count===(grid.seg+1)**2,'地形頂點數被增加');
    for(let i=0;i<pos.count;i+=71)assertSilent(floorMatches(pos.getX(i),pos.getZ(i),pos.getY(i)),'地形碰撞與渲染高度不一致');
    for(let i=0;i<80;i++) {
      const gx=35+(i*17)%80,gz=30+(i*29)%90,a=gz*(grid.seg+1)+gx,b=a+grid.seg+1,d=a+1;
      const x=(pos.getX(a)+pos.getX(b)+pos.getX(d))/3,z=(pos.getZ(a)+pos.getZ(b)+pos.getZ(d))/3;
      assertSilent(floorMatches(x,z,(pos.getY(a)+pos.getY(b)+pos.getY(d))/3),'地形三角形內插與碰撞不一致');
    }
    const mask=W.fieldGroundTexture.image,md=mask.getContext('2d').getImageData(0,0,512,512).data;
    const maskAt=(x,z,c)=>md[(Math.min(511,Math.max(0,Math.floor((1400-z)/2800*512)))*512+Math.min(511,Math.max(0,Math.floor((x+1400)/2800*512))))*4+c];
    const origin=C.def.route.pts[0];
    // 航道用獨立的市街與跑道網格，不能把橫越海面的路線畫進地面道路貼圖。
    if (bay) {
      const water=W.fieldGroup.getObjectByName('kobe-bay');
      assert(water?.position.y===-1.5 && W.height(0,350)===-8 && W.height(...origin)===0 && W.height(-480,-560)===0, '街區、航道與跑道地形正確');
      assertSilent(maskAt(0,350,0)===0 && maskAt(...origin,0)===0,'跨海飛行路徑不應繪製成土路');
    } else assertSilent(maskAt(...origin,0)>100,'道路未寫入場地貼圖');
    if(landing)assert(W.landingSite?.scenery.children.length>0 && W.landingSite.boxes.length>0 && E.front.site===W.landingSite,'登陸艇甲板、海堤與基地場景已接到登陸戰線');
    else assertSilent(maskAt(W.blds[0].cx,W.blds[0].cz,1)>100,'設施整地未寫入場地貼圖');
    assertSilent(md.some((v,i)=>i%4===2&&v>50),'接地遮蔽未寫入場地貼圖');
    assertSilent(W.fieldEnvMap.image.width<=384 && W.fieldEnvMap.image.height<=512,'反射圖超過低解析共用預算');
    assertSilent(W.skyDome.material.uniforms.sunDir.value.distanceTo(W.lightDir)<.001 && W.scene.environment===W.fieldEnvMap,'戶外日照、天空与反射不同步');
    assertSilent(W.fieldGroundTexture.image.width===512 && W.scene.environmentIntensity===((landing||bay)?.57:.43),'戶外接地貼圖或光照配置未啟用');
    assert(W.battlefield === C.def.battlefield && W.cityObjects.every(o=>!o.visible), `第 ${n} 關切換到 ${C.def.fieldLabel}，城市完整隱藏`);
    for (const sec of C.def.route.secs) for (const target of sec.targets || []) {
      assert(W.blds.some(b=>Math.hypot(b.cx-target.x,b.cz-target.z)<1), `第 ${n} 關任務目標 ${target.name} 已建立`);
    }
    for (const p of C.def.route.pts) {
      const v = new T.Vector3(p[0], landing&&p===origin ? W.support(...p,3.4,5) : W.height(...p), p[1]), before = v.clone(); W.collide(v,3.4,v.y);
      assertSilent(v.distanceTo(before)<0.01, '起點或路線碰撞封死：'+n+' / '+p);
    }
    G.cockpit.root.visible = false; G.hero.root.visible = false; post.cockpit.enabled = false;
    const p = E.E.pts[Math.floor(E.E.pts.length/2)];
    G.camera.position.set(p.x+170,44,p.z+220); G.camera.lookAt(p.x,12,p.z); G.camera.updateMatrixWorld();
    if(W.battlefield==='airfield') { G.camera.position.set(-160,65,320); G.camera.lookAt(-420,0,-450); G.camera.updateMatrixWorld(); }
    W.followShadow(G.camera.position);W.sun.shadow.needsUpdate=true;
    await save('field-'+W.battlefield);
    if(W.battlefield==='airfield'||W.battlefield==='depot'||W.battlefield==='forest') {
      const S=W.blds.find(b=>W.battlefield==='forest'||(b.w>40&&(!bay||b.cx<0)))||W.blds[0];
      G.camera.position.set(S.cx+70,S.gy+26,S.cz+95);G.camera.lookAt(S.cx,S.gy+10,S.cz);G.camera.updateMatrixWorld();
      W.followShadow(G.camera.position);W.sun.shadow.needsUpdate=true;
      await save('field-'+W.battlefield+'-detail');
    }
    let triangles = 0, meshes = 0; W.scene.traverseVisible(o=>{ if(o.isMesh){ meshes++; triangles += (o.geometry.index?.count || o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1); } });
    assert(triangles < 1400000, `第 ${n} 關 ${Math.round(triangles)} 三角形，低於城市預算`);
    budgets.push({n,profile:W.battlefield,triangles:Math.round(triangles),meshes,textures:renderer.info.memory.textures});
    G.hero.root.visible = true; post.cockpit.enabled = true;
    let steps = 0;
    while (G.state !== 'result' && steps++ < 6000) {
      if(G.state==='paused') win.document.querySelector('#resume').click();
      enterSector(G,E);
      G.player.ap = G.player.apMax;
      for(const e of C.enemies) if(!e.dead) C.damageEnemy(e,100000,1000,e.pos.clone(),new T.Vector3(0,1,0),true);
      for(const t of E.tg) if(t.b.st===0) W._dmg(t.b,1000,new T.Vector3(t.b.cx,3,t.b.z1),new T.Vector3(0,0,1),true);
      G.tick(.2);
      if(steps%120===0) await new Promise(r=>setTimeout(r,0));
    }
    assert(E.state === 'done' && G.state === 'result', `第 ${n} 關實際清除全部伏兵、守點與目標，自然完成 ` + JSON.stringify({state:G.state,phase:C.phase,front:E.front?.phase,sec:E.sec,enc:E.state,prog:E.prog,s:E.cur?.s,enemies:C.enemies.length,queue:E.queue.length,events:C.events.length,dead:C.dead}));
    const retry = win.document.querySelector('#again'); retry.click(); G.run(2);
    if(!landing)assert(W.blds.length>0 && W.blds.every(b=>b.st===0 && b.hp===b.hpMax), `第 ${n} 關重玩復原建築`);
    const R=C.enc.R;
    if (bay) assert(W.blocked === G.combat.enc.E.blocked && W.blocked.size > 0,'重玩保留跨海的地面單位禁行線');
    else if (landing) assert(G.combat.enc.front?.phase==='inbound' && !W.landingSite.fleetReleased && G.combat.enc.front.secured.length===0, '重玩由登陸艇出發，基地控制權已重設');
    else assert(R.boxes.every(b=>W.nearBoxes((b.x0+b.x1)/2,(b.z0+b.z1)/2,2,[]).includes(b)), `第 ${n} 關重玩路障碰撞仍登記`);
    G.toTitle();
    assertSilent(W.scene.environment===W.envMap && W.lightDir.distanceTo(W.cityLightDir)<.001 && W.scene.environmentIntensity===.7 && W.sun.shadow.camera.right===180 && !W.terrainMesh.castShadow,'城市光影配置未復原');
    assertSilent(!W.terrain.detailed && W.terrainMesh.geometry.attributes.position.getX(1)===-5000+W.terrain.cell,'城市地形座標沒有復原');
    assert(W.battlefield==='city' && W.cityObjects.every(o=>o.visible || o===W.beacon), '回標題恢復原城市與碰撞');
    await new Promise(r=>setTimeout(r,0));
  }
  const counts=[], residentTextures=renderer.info.memory.textures;
  for(const n of [4,5,6,7,8,9,4,5,6,7,8,9]) { G.launch(n); G.run(4); post.render(1); counts.push(renderer.info.memory.geometries); G.toTitle(); await new Promise(r=>setTimeout(r,0)); }
  assert(counts.slice(6).every((v,i)=>v===counts[i]), '第二輪切換六種場地沒有累積 GPU 幾何');
  assert(renderer.info.memory.textures===residentTextures, '第二輪換場未累積貼圖');
  assert(W.carProbeCaptures===1&&W.carMeshes.every(m=>m.material.envMap===W.carEnvTarget.texture),'六種場地切換後仍共用原汽車反射，沒有重新烘焙');
  assert(errors.length===0, '場地切換與完整通關沒有執行錯誤');
  report.textContent=JSON.stringify({checks:result,budgets,counts,errors},null,2); state.textContent='六種場地通過';
}

async function zero() {
  await load('/game/mech/zero/index.html', '?mute&god&ch=1&all&fps=0');
  const G = win.__G; renderer = win.__renderer;
  // Wrapper around the real render call allows in-memory captures without preserving every frame's framebuffer.
  post = null;
  post={render:()=>win.__step(1)};await save('zero-street');post=null;
  for (let n = 1; n <= 6; n++) {
    if (n > 1) { win.document.querySelector('#quit').click(); win.document.querySelector(`[data-c="${n}"]`).click(); }
    if (n === 6) {
      await wait(() => win.__m6); win.__step(10);
      assert(!!win.__m6, '前傳第 6 章機體系統載入');
      for (const q of [0, 2, 1]) { win.document.querySelector(`[data-q="${q}"]`).click(); win.__step(2); }
      assert(errors.length === 0, '第 6 章三段畫質渲染沒有錯誤'); break;
    }
    win.__botCtl = { my: 1, sprint: true }; win.__step(20); win.__botCtl = {};
    assert(win.__flow.chapter === n && G.player.pos.toArray().every(Number.isFinite), `前傳第 ${n} 章載入與移動`);
    const fire = new win.KeyboardEvent('keydown', { code: 'KeyG' }); win.dispatchEvent(fire); win.__step(30); win.dispatchEvent(new win.KeyboardEvent('keyup', { code: 'KeyG' }));
    assert(G.grenades.length > 0, `第 ${n} 章手榴彈投擲`);
    for (const q of [0, 2, 1]) { win.document.querySelector(`[data-q="${q}"]`).click(); win.__step(1); }
    assert(errors.length === 0, `第 ${n} 章三段畫質渲染沒有錯誤`);
  }
  report.textContent = JSON.stringify({ checks: result, memory: renderer.info.memory, errors }, null, 2);
  state.textContent = errors.length ? '有錯誤' : '前傳通過';
}
async function art() {
  await load('/game/mech/index.html', '?mute&show=all&od=51&oy=0.1&fps=0');
  post = win.__post; renderer = win.__renderer;
  const metrics = win.__mechs.map(m => ({ type: m.schemeKey, triangles: m.meshes.reduce((s,o) => s + (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3, 0), draws: m.meshes.length }));
  for (const m of metrics) assert(m.draws <= 30 && m.triangles <= (m.type === 'hero' ? 80000 : 50000), `${m.type}：${m.triangles} 三角形、${m.draws} 網格`);
  await save('mechs-city');
  const mod = win.document.createElement('script'); mod.type = 'module';
  mod.textContent = `import {HumanKit,Soldier} from './zero/human.js'; window.__humans={HumanKit,Soldier};`;
  win.document.head.append(mod); await wait(() => win.__humans);
  const { HumanKit, Soldier } = win.__humans, T = win.__T;
  const kit = await HumanKit.load(new URL('../zero/assets/soldier.glb', import.meta.url).href);
  const floor = new T.Mesh(new T.PlaneGeometry(18, 12).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x383b3f, roughness: 0.85 }));
  const scene = new T.Scene(); scene.environment = win.__world.envMap; scene.environmentIntensity = 0.75;
  scene.add(floor, new T.HemisphereLight(0xd5e6ff, 0x43362c, 1.2));
  const sun = new T.DirectionalLight(0xffe0bc, 3.2); sun.position.set(-4, 7, 4); scene.add(sun);
  const looks = ['pilot', 'trooper', 'sniper', 'officer', 'heavy'];
  for (let i = 0; i < looks.length; i++) {
    const s = new Soldier(kit, looks[i]); s.pos.set((i - 2) * 1.3, 0, 0); scene.add(s.root);
    for (let j = 0; j < 30; j++) s.update(1 / 60);
    assert(s.meshes.every(o => o.skeleton.bones.every(b => b.position.toArray().every(Number.isFinite))), `${looks[i]} 骨架姿勢正常`);
  }
  const cam = new T.PerspectiveCamera(38, renderer.domElement.width / renderer.domElement.height, 0.05, 50); cam.position.set(0, 1.8, 8.5); cam.lookAt(0, 0.9, 0);
  post.world.scene = scene; post.world.camera = cam; post.gtao.enabled = false; post.cockpit.enabled = false;
  post.render(0); await save('soldiers');
  report.textContent = JSON.stringify({ checks: result, mechs: metrics, errors }, null, 2); state.textContent = '美術通過';
}
async function hero() {
  await load('/game/mech/index.html', '?mute&show=hero&od=23&oh=10&oy=0.3&op=0.06&fps=0');
  post = win.__post; renderer = win.__renderer;
  const m = win.__mechs[0];
  const triangles = m.meshes.reduce((s,o) => s + (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3, 0);
  assert(triangles <= 80000 && m.meshes.length <= 30, `主角機 ${triangles} 三角形、${m.meshes.length} 網格`);
  for (let mode = 1; mode <= 8; mode++) { win.__show.setMode(mode); win.__step(30); assert(m.meshes.every(o => o.geometry.attributes.position.array.every(Number.isFinite)), `機體動作 ${mode} 座標正常`); }
  m.root.position.set(0, 0, 20); m.face = m.legYaw = 0; win.__show.setMode(1); win.__step(30);
  await save('hero');
  Object.assign(win.__show.orbit, { h: 17.65, dist: 5.5, pitch: 0.04, yaw: 0.3 }); win.__step(1);
  await save('hero-head'); state.textContent = '主角機通過';
}
async function city() {
  await load('/game/mech/index.html', '?mute&free&x=120&y=8&z=145&yaw=0.3&pitch=0&fps=0');
  post = win.__post; renderer = win.__renderer;
  // 同一座城市的兩種尺度，保留實際遊戲光線。
  win.__step(2); await save('city-street');
  win.__cam.set(0, 90, 250, 0, -0.14); win.__step(2); await save('city-skyline');
  const W = win.__world;
  assert(W.kobeBackdrop.blocks.length>900&&W.kobeBackdrop.meshes.length<=5,'沿海街廓與山麓住宅合併成五個遠景網格');
  assert(W.terrainMesh.material.userData.cityLandUse.value.image.width===512,'街廓鋪面使用一張 512 用地遮罩');
  assert(W.cityTreeMeshes.length===3 && W.cityTreeMeshes.every(m=>m.customDepthMaterial===W.cityTreeDepth),'城市三種枝葉剪影共用材質與陰影剪影');
  const street = W.blds.filter(b=>b.cx < -120 && b.cz < 480 && b.H < 45);
  assert(street.length > 30 && street.filter(b=>Math.min(b.w,b.d)<25).length > street.length*.7, '舊城多數街屋短邊小於 25 公尺，避免寬扁巨型住宅');
  assert(new Set(street.map(b=>b.H)).size >= 4, '連棟街屋具備至少四種實際樓高');
  assert(W.scene.children.some(o => o.geometry?.attributes.surface?.array.some(v => v === 4)), '新版玻璃、石材與金屬頂點材質已載入');
  win.__cam.set(-120, 3, -145, Math.PI / 2, 0); win.__step(2); await save('city-oldtown');
  const japanese = W.blds.find(b => b.x0 > 120 && b.z0 > -240 && b.z0 < 120 && b.H < 30 && b.seg.length === 3);
  assert(!!japanese, '日式立面與街屋細節覆蓋住宅街區');
  win.__cam.set(japanese.cx + 4, 2.8, japanese.z1 + 12, Math.atan2(4, 12), .08); win.__step(2); await save('city-japanese');
  const house = street.find(b=>b.w<25 && b.d<50 && b.cx < -240);
  assert(!!house, '舊城街屋深度控制在 50 公尺內');
  win.__cam.set(house.cx+12, 4, house.z1+26, Math.atan2(12,26), .12); win.__step(2); await save('city-rowhouses');
  let alleys = 0;
  for (const a of W.blds) for (const b of W.blds) {
    if (a === b) continue;
    for (const axis of ['x','z']) {
      const cross = axis === 'x' ? 'z' : 'x', wall = a[axis+'1'], gap = b[axis+'0'] - wall;
      const lo = Math.max(a[cross+'0'],b[cross+'0']), hi = Math.min(a[cross+'1'],b[cross+'1']);
      if (gap <= 0 || gap >= 4 || hi - lo < 3) continue;
      alleys++;
      const ax = axis === 'x' ? 0 : 2, other = cross === 'x' ? 0 : 2;
      for (const [building,edge,sign] of [[a,wall,1],[b,b[axis+'0'],-1]]) {
        const roof = building.seg[1].o;
        for (let i = 0; i < roof.length; i += 3) {
          if (roof[i+1] < .7 || roof[i+1] >= Math.min(a.H,b.H)-.4 || roof[i+other] < lo || roof[i+other] > hi) continue;
          assertSilent((roof[i+ax]-edge)*sign <= .45, '窄樓縫出現超過貼牆線腳的陽台／梯架');
        }
      }
    }
  }
  assert(alleys > 20, `檢查 ${alleys} 處窄樓縫，沒有相向伸出的陽台、梯架或店棚`);
  const b = W.blds.find(b => b.seg.length === 3);
  assert(!!b, '店面招牌納入可破壞建築');
  const sign = b.seg[2], original = sign.a.array.slice(sign.s * 3, sign.s * 3 + sign.o.length);
  const hit = W.hitBuilding(new win.__T.Vector3(b.x0, b.H / 2, b.cz), 100, new win.__T.Vector3(-1, 0, 0));
  assert(hit === b, '真實命中介面可摧毀建築');
  for (let i = 0; i < Math.ceil((b.dur + 1) * 60); i++) W.update(1 / 60);
  assert(sign.a.array[sign.s * 3 + 1] < -20, '建築倒塌時招牌一同移除');
  W.resetBuildings(); assert(original.every((v,i) => sign.a.array[sign.s * 3 + i] === v), '重開關卡完整復原招牌');
  const geometries = new Set(); W.scene.traverse(o => { if (o.geometry) geometries.add(o.geometry); });
  const triangles = [...geometries].reduce((n,g) => n + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);
  let meshes = 0; W.scene.traverse(o => { if (o.isMesh) meshes++; });
  assert(triangles < 1400000, `城市幾何 ${triangles}，維持 140 萬三角形以下`);
  report.textContent = JSON.stringify({ checks: result, triangles, meshes, memory: renderer.info.memory, errors }, null, 2);
  state.textContent = '街景通過';
}
async function mountains() {
  await load('/game/mech/index.html', '?mute&free&x=0&y=140&z=650&yaw=0&pitch=-0.025&fps=0');
  post = win.__post; renderer = win.__renderer;
  const W = win.__world;
  for (const [name, view] of [
    ['mountains-city', [0, 140, 650, 0, -0.025]],
    ['mountains-east', [600, 90, 120, -Math.PI / 2, -0.035]],
    ['mountains-slopes', [-1350, 110, 1200, Math.PI / 4, -0.03]],
  ]) { win.__cam.set(...view); win.__step(2); await save(name); }
  assert(W.A.relief instanceof win.Uint16Array && W.A.relief.length === 257**2, '實際六甲山高度資料已載入');
  assert(Math.max(...W.A.relief) < 950 && W.terrain.source(0,600) === 0, '保留真實海拔與可遊玩平地，沒有放大峰高');
  const terrain = W.terrainMesh.geometry, T = win.__T;
  const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0);
  for (const seg of [160, 72]) {
    const field = new W.terrain.constructor(10000, seg, W.terrain.source), g = field.geometry(), far = field.backdropGeometry();
    const mesh = new T.Mesh(g, new T.MeshBasicMaterial()); mesh.updateMatrixWorld();
    for (const [x, z] of [[0,0], [700,700], [-700,-700], [350,-610], [-2800,3150], [1731,-3267]]) {
      ray.set(new T.Vector3(x, 3000, z), down);
      const hit = ray.intersectObject(mesh)[0];
      assert(hit && Math.abs(hit.point.y - field.height(x,z)) < 0.001, `${seg} 格地形：${x},${z} 實際網格與碰撞高度一致`);
    }
    const fp = far.attributes.position;
    let seam = true, winding = true;
    for (let i = 0; i <= seg * 4; i++) seam &&= Math.abs(fp.getY(i) - field.height(fp.getX(i), fp.getZ(i))) < 0.001;
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    for (let i = 0; i < far.index.count; i += 3) {
      a.fromBufferAttribute(fp, far.index.getX(i)); b.fromBufferAttribute(fp, far.index.getX(i+1)); c.fromBufferAttribute(fp, far.index.getX(i+2));
      winding &&= b.sub(a).cross(c.sub(a)).y > 0;
    }
    assert(seam && winding && fp.array.every(Number.isFinite), `${seg} 格遠山接縫、三角形方向與頂點正常`);
    assert(far.index.count / 3 === seg * 96, `${seg} 格遠山維持固定三角形預算`);
    g.dispose(); far.dispose(); mesh.material.dispose();
  }
  assert(W.mountainMesh.material === W.terrainMesh.material && !W.mountainMesh.castShadow && W.mountainMesh.userData.noAO, '遠山共用材質，不投影子、不計 AO');
  assert(terrain.attributes.position.array.every(Number.isFinite) && terrain.attributes.normal.array.every(Number.isFinite), '山景頂點與法線沒有無效數值');
  const geometries = new Set(); W.scene.traverse(o => { if (o.geometry) geometries.add(o.geometry); });
  const triangles = [...geometries].reduce((n,g) => n + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);
  assert(triangles < 1400000, '山景與城市合計低於 140 萬三角形');
  report.textContent = JSON.stringify({ checks: result, triangles, memory: renderer.info.memory, errors }, null, 2);
  state.textContent = errors.length ? '有錯誤' : '山景通過';
}
async function tactics() {
  await load('/game/mech/index.html', '?mute&nobrief&fps=0');
  const G = win.__game, T = win.__T; G.launch(5); G.run(3.5); G.player.pos.set(0, 0, 600); G.tick(1 / 60);
  const C = G.combat; post = C.post; renderer = post.renderer;
  const ace = C.spawn('ace', 0, 1, { x: 0, z: 480, ground: true, tx: 0, tz: 600 });
  const grunt = C.spawn('grunt', 0, 1, { x: -120, z: 600, ground: true });
  assert(grunt.pos.toArray().every(Number.isFinite)&&grunt.vel.toArray().every(Number.isFinite),'未指定方向的地面增援保持有效速度與座標');
  const heavy = C.spawn('heavy', 0, 1, { x: 120, z: 600, ground: true, tx: 0, tz: 600 });
  ace.qbCd = 0; C.enemyQB(ace, 1);
  assert(Math.hypot(ace.vel.x, ace.vel.z) > 59, '王牌側閃有實際速度');
  for (let i = 0; i < 120; i++) { C.stats.time += 0.1; C.updateEnemies(0.1); G.fx.update(0.1); G.world.update(0.1); }
  assert([ace, grunt, heavy].every(e => e.pos.toArray().every(Number.isFinite)), '三種敵機的避障、包抄與射擊座標正常');
  assert(Math.abs(ace.pos.x) > 5, '側翼機離開原本正面射線');
  assert(ace.role === 'flank' && heavy.role === 'support', '側翼與支援機體各有分工');
  await save('tactical-battle');
  // 直接進入實際守點段，驗證時間事件、預警隊列與在場上限。
  G.toTitle(); G.launch(2); G.run(3.5);
  const D = G.combat, E = D.enc;
  for (const e of D.enemies) e.m.root.removeFromParent(); D.enemies.length = 0;
  E.sec = E.N - 1; E.mine = []; E.prog = E.cur.s; E.state = 'move'; E.queue.length = 0;
  const p = E.E.pts[E.cur.at]; G.player.pos.set(p.x, 0, p.z); G.tick(1 / 60);
  for (let i = 0; i < 260; i++) { D.stats.time += 0.1; E.update(0.1); D.updateEnemies(0.1); G.fx.update(0.1); }
  assert(E.beatSeen.has(0), '撤離中途的側翼突破事件觸發');
  assert(D.alive.length <= 9, '劇情增援沿用九個單位上限');
  assert(D.subQ.some(s => s.text.includes('側街')), '側翼事件實際進入通訊字幕');
  post = D.post; renderer = post.renderer;
  G.tick(1 / 60); await save('evacuation-pressure');
  report.textContent = JSON.stringify({ checks: result, enemies: D.alive.length, errors }, null, 2); state.textContent = errors.length ? '有錯誤' : '戰術與劇情通過';
}
async function prequelMechCampaign() {
  await load('/game/mech/zero/index.html','?mute&ch=6&all&fps=0');await wait(()=>win.__m6);
  const M=win.__m6,T=win.__T,W=win.__world,S=win.__S;renderer=win.__renderer;
  const render=renderer.render.bind(renderer);renderer.render=()=>{};M.combat.hurt=()=>{};M.fight(0);
  let i=0,peak=0;
  while(!M.ending&&i++<6000) {
    const C=M.combat,w=S.MECH6.waves[Math.min(C.group,S.MECH6.waves.length-1)],p=M.gate?.W.go||w.go||[82,66];
    M.player.pos.set(p[0],W.height(p[0],p[1]),p[1]);M.player.vel.set(0,0,0);
    for(const e of C.enemies)if(!e.dead)C.damageEnemy(e,100000,1000,e.pos.clone(),new T.Vector3(0,1,0),true);
    M.tick(.05);peak=Math.max(peak,C.alive.length);
    assertSilent(peak<=9&&C.enemies.every(e=>e.pos.toArray().every(Number.isFinite)),'前傳機甲座標與在場上限');
    if(i%120===0)await new Promise(r=>setTimeout(r,0));
  }
  renderer.render=render;
  assert(M.combat.group===8&&!!M.ending,'前傳機甲八波增援與黑犬撤退、追擊、決戰完整通關');
  assert(M.fled&&M.flyers.length===0,'黑犬實際撤退，追擊戰結束後退場');
  assert(errors.length===0,'前傳機甲增援沒有執行錯誤');
  report.textContent=JSON.stringify({checks:result,peak,steps:i,errors},null,2);state.textContent='前傳機甲全流程通過';
}
function enterSector(G,E) {
  if(E.training)E.endTraining();
  const f=E.front,c=E.cur,pl=G.player;
  if (!c || (f && !f.ashore && f.phase==='inbound'))return;
  const p=f ? f.marker || f.waypoints?.[0]?.position : E.E.pts[c.at];
  if(!p)return;
  const climb=G.combat.def.route.secs[E.sec].climb;
  const alt=climb||c.altitude||(c.flight?42:0);
  pl.en=100;pl.flying=!!alt;pl.grounded=!alt;
  pl.pos.set(p.x,alt?alt+6:G.world.height(p.x,p.z),p.z);
  pl.flightAltitude=pl.pos.y;pl.vel.set(0,0,0);
}
async function campaignMain() {
  await load('/game/mech/index.html','?mute&nobrief&all&fps=0');
  const G=win.__game,T=win.__T,W=G.world,steps=[];renderer=G.post.renderer;
  const render=renderer.render.bind(renderer);renderer.render=()=>{};
  for(let n=1;n<=10;n++) {
    G.launch(n);const C=G.combat,E=C.enc;C.hurt=()=>{};
    let i=0,peak=0;
    while(G.state!=='result'&&i++<6000) {
      if(G.state==='paused')win.document.querySelector('#resume').click();
      enterSector(G,E);
      for(const e of C.enemies)if(!e.dead)C.damageEnemy(e,100000,1000,e.pos.clone(),new T.Vector3(0,1,0),true);
      for(const t of E.tg)if(t.b.st===0)W._dmg(t.b,1000,new T.Vector3(t.b.cx,3,t.b.z1),new T.Vector3(0,0,1),true);
      G.tick(.2);peak=Math.max(peak,C.alive.length);
      assertSilent(peak<=9&&C.enemies.every(e=>e.pos.toArray().every(Number.isFinite)),'本篇增援上限與座標');
      if(i%120===0)await new Promise(r=>setTimeout(r,0));
    }
    assert(E.state==='done'&&G.state==='result',`第 ${n} 關依路線完成目標與戰鬥`);steps.push({stage:n,steps:i,peak});G.toTitle();
  }
  renderer.render=render;G.tick(1/60);assert(errors.length===0,'本篇十關全流程沒有執行錯誤');
  report.textContent=JSON.stringify({checks:result,steps,errors},null,2);state.textContent='本篇全流程通過';
}
async function enemyPressure() {
  await load('/game/mech/zero/index.html', '?mute&god&ch=1&all&fps=0');
  const G=win.__G,T=win.__T,B=win.__S.ENCOUNTERS.find(e=>e.id==='B');
  const base=B.enemies[0];
  B.response={delay:.3,enemies:Array.from({length:12},()=>({...base,alert:true}))};
  G.player.reset(new T.Vector3(-92,0,-84),0);T.Clock.prototype.getDelta=()=>.05;
  renderer=win.__renderer;post={render:()=>win.__step(1)};
  const render=renderer.render.bind(renderer);renderer.render=()=>{};
  let peak=0;
  const step=n=>{for(let i=0;i<n;i++){win.__scene.updateMatrixWorld(true);win.__step(1);peak=Math.max(peak,G.enemies.filter(e=>!e.dead).length);assertSilent(peak<=24,'常駐模型與增援超出上限');assertSilent(G.enemies.every(e=>e.pos.toArray().every(Number.isFinite)),'步兵座標');}};
  step(400); assert(peak>0&&peak<=24,'常駐駐軍加十二名增援，模型數量有上限');
  assert(!win.__flow.done.includes('B'),'場外增援尚未進場時不會提早過關');
  let defeated=0;
  for(let n=0;n<1500&&!win.__flow.done.includes('B');n++){for(const e of G.enemies)if(!e.dead){e.damage(10000,new T.Vector3(0,0,-1),'head',G.player.pos);if(!e.resident||e.resident.E===B)defeated++;}step(1);}
  assert(defeated===B.enemies.length+B.response.enemies.length&&win.__flow.done.includes('B'),'開場駐軍與十二名增援逐批進場、擊倒後正常清關');
  assert(G.enemies.filter(e=>e.dead).length<=16,'長戰鬥會清除舊屍體與骨架資源');
  renderer.render=render;
  await load('/game/mech/index.html','?mute&nobrief&all&fps=0');
  const M=win.__game;M.launch(5);M.run(3.5);const C=M.combat;C.hurt=()=>{};
  C.enc=null;C.enemies.forEach(e=>e.m.root.removeFromParent());C.enemies.length=0;C.events.length=0;
  M.player.pos.set(0,0,600);M.player.vel.set(0,0,0);
  for(let i=0;i<18;i++)C.events.push({spawn:true,t:0,fn:()=>C.spawn(i%4===0?'heavy':i%3===0?'ace':'grunt',0,1,{x:(i%3-1)*120,z:480,ground:true})});
  let mechPeak=0,push=false;
  const r=M.post.renderer.render.bind(M.post.renderer);M.post.renderer.render=()=>{};
  const before=performance.now();
  for(let i=0;i<900;i++){C.stats.time+=.05;C.updateEvents(.05);C.updateEnemies(.05);M.world.update(.05);M.fx.update(.05);mechPeak=Math.max(mechPeak,C.alive.length);push ||= C.enemies.some(e=>e.pushT>0);assertSilent(C.alive.length<=9&&C.enemies.every(e=>e.pos.toArray().every(Number.isFinite)&&e.vel.toArray().every(Number.isFinite)),'機甲壓力測試位置與上限');}
  assert(mechPeak===9&&C.events.length===9,'十八台增援滿員後，九台在場、九台等待');assert(push,'支援壓制確實觸發機甲側翼推進');
  let count=0;
  for(let i=0;i<500&&C.events.length;i++){for(const e of C.enemies)if(!e.dead){e.dead=true;e.gone=true;e.m.root.removeFromParent();count++;}C.updateEvents(.05);}
  count+=C.alive.length;assert(count===18&&C.events.length===0,'機甲空出名額後，全部十八台進場且沒有丟失增援');
  M.post.renderer.render=r;M.tick(1/60);
  assert(errors.length===0,'增援壓力測試沒有執行錯誤');
  report.textContent=JSON.stringify({checks:result,peak,mechPeak,cpuMsPerStep:(performance.now()-before)/900,errors},null,2);state.textContent='敵人增援壓力通過';
}
function checkInfantryFootwork(Soldier, kit, T) {
  for (const hz of [30,60]) {
    let queries=0, crossSlope=.04;
    const height=(x,z)=>x*crossSlope+z*.025;
    const world={floorAt:(x,z)=>{ queries++; return height(x,z); }};
    const s=new Soldier(kit,'trooper',{world}),dt=1/hz;
    const l=new T.Vector3(),r=new T.Vector3();
    s.phase=.12;s.mode='aim';
    for (const [vx,vz,crouch,heading] of [[0,0,0,0],[0,0,0,1.95],[0,0,0,-.4],[1.6,0,0,0],[-1.4,0,1,0],[0,-1.6,0,0]]) {
      s.vel.set(vx,0,vz);s.crouchT=crouch;s.aimYaw=heading;
      for (let i=0;i<hz*2;i++) {
        s.pos.addScaledVector(s.vel,dt);s.pos.y=height(s.pos.x,s.pos.z);
        s.update(dt);
        if (i<hz/5)continue;
        s.B.LeftFoot.getWorldPosition(l);
        s.B.RightFoot.getWorldPosition(r);
        if (s.feet.Left.planted) assertSilent(l.distanceTo(s.feet.Left.ankle)<.035,`左腳未能踩到支撐點 ${hz}Hz ${vx},${vz} #${i} 誤差 ${l.distanceTo(s.feet.Left.ankle).toFixed(3)}m`);
        if (s.feet.Right.planted) assertSilent(r.distanceTo(s.feet.Right.ankle)<.035,`右腳未能踩到支撐點 ${hz}Hz ${vx},${vz} #${i} 誤差 ${r.distanceTo(s.feet.Right.ankle).toFixed(3)}m`);
        s.root.worldToLocal(l);s.root.worldToLocal(r);
        assertSilent(l.x>r.x+.045,`步兵轉身或側移時兩腳交叉 ${hz}Hz ${vx},${vz} #${i} 寬 ${(l.x-r.x).toFixed(3)}m`);
        assertSilent(l.x-r.x<.85,`步兵橫跨距離 ${(l.x-r.x).toFixed(2)}m，${hz}Hz，第 ${i} 格，速度 ${vx},${vz}，朝向 ${heading}`);
        assertSilent([l.y,r.y].every(Number.isFinite),'步兵腳掌座標無效');
        assertSilent(Math.min(l.y,r.y)<kit.cal.footY+.075,'慢速移動時兩腳同時浮空');
      }
    }
    // Measure the bend axis in the shin's own frame, independently of body yaw or ground slope.
    const hip=new T.Vector3(),knee=new T.Vector3(),ankle=new T.Vector3(),axis=new T.Vector3(),rotation=new T.Quaternion();
    for (const [vx,vz,crouch] of [[0,1.6,0],[0,5.1,0],[1.4,0,1],[0,-1.6,0]]) {
      crossSlope=vz>4?.24:.04; // Running across a bank needs the terrain leg solver.
      s.vel.set(vx,0,vz);s.mode=vz>4?'run':'aim';s.aimYaw=0;s.crouchT=crouch;
      const references={};
      let flexMin=180,flexMax=0,lowFrames=0;
      for (let i=0;i<hz*2;i++) {
        s.pos.addScaledVector(s.vel,dt);s.pos.y=height(s.pos.x,s.pos.z);s.update(dt);
        if (i<hz/2)continue;
        if (crouch && s.B.Hips.getWorldPosition(hip).y-s.pos.y<.70)lowFrames++;
        for (const side of ['Left','Right']) {
          const shin=s.B[side+'Leg'];
          s.B[side+'UpLeg'].getWorldPosition(hip);shin.getWorldPosition(knee);s.B[side+'Foot'].getWorldPosition(ankle);
          ankle.sub(knee).normalize();knee.sub(hip).normalize();
          const flex=knee.angleTo(ankle)*180/Math.PI;
          flexMin=Math.min(flexMin,flex);flexMax=Math.max(flexMax,flex);
          axis.crossVectors(knee,ankle).normalize().applyQuaternion(shin.getWorldQuaternion(rotation).invert());
          references[side]??=axis.clone();
          assertSilent(references[side].angleTo(axis)<.24,side+' 小腿彎曲時護膝側翻');
        }
      }
      if (crouch) assertSilent(lowFrames<hz*.20,`蹲行時連續以跪姿移動 ${hz}Hz，低姿畫格 ${lowFrames}`);
      if (vz>4) assertSilent(flexMax>115 && flexMin<35,'跑步未能交替收腿與伸腿');
    }
    const level=new Soldier(kit,'trooper',{world:{floorAt:()=>0}});
    for (const [mode,speed] of [['patrol',kit.cal.speed.Walk],['run',kit.cal.speed.Run]]) {
      level.mode=mode; level.vel.set(0,0,speed);
      const cycle=kit.clips[mode==='run'?'Run':'Walk'].duration;
      let planted=false, lifted=false;
      for (let i=0;i<hz*2;i++) {
        const phase=level.phase;
        level.pos.addScaledVector(level.vel,dt); level.update(dt);
        if (i<hz) continue;
        assertSilent(Math.abs((level.phase-phase+1)%1-dt/cycle)<.0001,'走跑步頻偏離原始動捕');
        const alpha=level.contacts.geometry.attributes.contactOpacity.getX(0);
        planted ||= alpha>.45;
        lifted ||= alpha<.25;
        assertSilent(level.B.Hips.position.distanceTo(level.clipHips)<.01,'平地走跑失去原始骨盆重心');
        for (const [bone,clip] of level.clipLegs)
          assertSilent(bone.quaternion.angleTo(clip)<.005,'平地走跑偏離原始動捕關節 '+bone.name);
      }
      assertSilent(planted && lifted,mode+' 鞋底陰影未隨腳掌起落');
    }
    // Market patrol: retreat left across the firing line, then reverse. Check the actual bones in world space.
    s.mode='aim'; s.crouchT=0; s.aimYaw=.16;
    for (const sign of [-1,1]) {
      const last=[null,null], lifted=[false,false];
      let single=0, balanced=0, landings=0;
      s.vel.set(sign*1.55,0,-.95);
      for (let i=0;i<hz*3;i++) {
        s.pos.addScaledVector(s.vel,dt);s.pos.y=height(s.pos.x,s.pos.z);s.update(dt);
        if (i<hz*.6) continue;
        const feet=[s.feet.Left,s.feet.Right];
        s.B.LeftFoot.getWorldPosition(l);s.B.RightFoot.getWorldPosition(r);
        assertSilent(feet[0].planted || feet[1].planted,'移動射擊時雙腳同時卸重');
        for (const [n,ankle] of [l,r].entries()) {
          if (feet[n].planted && last[n]) assertSilent(last[n].distanceTo(ankle)<.012,'承重腳掌在地面上滑動');
          if (feet[n].planted && lifted[n]) landings++;
          last[n]=feet[n].planted ? ankle.clone() : null;
          lifted[n]=!feet[n].planted;
        }
        if (feet[0].planted!==feet[1].planted) {
          single++;
          s.B.Hips.getWorldPosition(hip);
          const support=feet[0].planted?l:r, swing=feet[0].planted?r:l;
          if (Math.hypot(hip.x-support.x,hip.z-support.z)<Math.hypot(hip.x-swing.x,hip.z-swing.z)) balanced++;
        }
      }
      assertSilent(landings>=5 && balanced>single*.55,'側移時骨盆沒有隨左右支撐腳換重心');
    }
    s.vel.set(0,0,0);
    for (let i=0;i<hz;i++)s.update(dt);
    const previous=s.B.LeftFoot.getWorldPosition(l).clone();
    for (const far of [true,false,true]) for (let i=0;i<hz/2;i++) {
      s.update(dt,far);
      s.B.LeftFoot.getWorldPosition(l);
      assertSilent(previous.distanceTo(l)<.14,'遠近動作切換時腳踝跳動');
      previous.copy(l);
    }
    const farQueries=queries;
    for (let i=0;i<hz;i++)s.update(dt,true);
    assertSilent(!s.contacts.visible,'遠距步兵仍在繪製接地陰影');
    assert(queries===farQueries,hz+' Hz 遠距步兵省略腳底地形查詢');
  }
}
async function enemyHandling() {
  await load('/game/mech/zero/index.html', '?mute&god&ch=1&all&fps=0');
  const G=win.__G,T=win.__T,script=win.document.createElement('script');script.type='module';
  script.textContent="import {Soldier} from './human.js'; import {makeEnemyRifle} from './guns.js'; window.__enemyRig={Soldier,makeEnemyRifle};";
  win.document.head.append(script);await wait(()=>win.__enemyRig);
  const {Soldier,makeEnemyRifle}=win.__enemyRig;
  checkInfantryFootwork(Soldier,G.kit,T);
  renderer=win.__renderer;
  const scene=new T.Scene();scene.background=new T.Color(0x28313a);scene.environment=win.__world.envMap;
  scene.add(new T.HemisphereLight(0xd5e6ff,0x43362c,1.6));
  const light=new T.DirectionalLight(0xffe4cc,3.2);light.position.set(-4,7,5);scene.add(light);
  scene.add(new T.Mesh(new T.PlaneGeometry(30,30).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x30383c,roughness:.9})));
  const soldiers=[],metrics=[];
  for(const [i,kind] of ['carbine','sniper','heavy'].entries()) {
    const s=new Soldier(G.kit,kind==='carbine'?'trooper':kind,{weapon:makeEnemyRifle(kind),scale:kind==='heavy'?1.12:1});
    scene.add(s.root,s.weapon);soldiers.push(s);
    for(const pose of ['patrol','aim','run','crouch','reload','far']) {
      s.pos.set(-92,0,-74);s.aimYaw=.3;s.aimPitch=.15;s.bodyYaw=.3;
      s.mode=pose==='run'?'run':pose==='patrol'?'patrol':'aim';s.vel.set(0,0,pose==='run'?4:0);s.crouchT=pose==='crouch'?1:0;s.reloadT=pose==='reload'?.4:-1;
      for(let n=0;n<40;n++)s.update(1/60,pose==='far');
      s.root.updateMatrixWorld(true);s.weapon.updateMatrixWorld(true);
      const right=s.B.RightHand.getWorldPosition(new T.Vector3()).distanceTo(s.weapon.localToWorld(s.grip.clone()));
      const left=s.B.LeftHand.getWorldPosition(new T.Vector3()).distanceTo(s.weapon.localToWorld(s.fore.clone()));
      metrics.push({kind,pose,right,left});
      assert(s.weapon.position.distanceTo(s.B.Spine2.getWorldPosition(new T.Vector3()))<.5,kind+' '+pose+' 槍托跟隨上身');
      assert(right<.05,kind+' '+pose+' 右手握把誤差 '+right.toFixed(3)+'m');
      if(pose!=='reload')assert(left<.025,kind+' '+pose+' 左手護木誤差 '+left.toFixed(3)+'m');
    }
    for(const pitch of [-.65,.65])for(const yaw of [-1.4,2.4]) {
      s.aimYaw=yaw;s.aimPitch=pitch;s.mode='aim';s.vel.set(0,0,0);s.crouchT=0;s.reloadT=-1;
      for(let n=0;n<90;n++)s.update(1/60);
      for(const [side,grip] of [['Right',s.grip],['Left',s.fore]]) {
        const error=s.B[side+'Hand'].getWorldPosition(new T.Vector3()).distanceTo(s.weapon.localToWorld(grip.clone()));
        assert(error<.035,kind+' 高低與轉身 '+side+' 手腕誤差 '+error.toFixed(3)+'m');
      }
    }
    s.pos.set((i-1)*1.7,0,0);s.aimYaw=s.bodyYaw=.3;s.aimPitch=0;s.mode='aim';s.vel.set(0,0,0);s.crouchT=0;s.reloadT=-1;
    for(let n=0;n<60;n++)s.update(1/60);
  }
  const cam=new T.PerspectiveCamera(38,renderer.domElement.width/renderer.domElement.height,.05,50);cam.position.set(3.4,2.6,7.5);cam.lookAt(0,1,0);
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
  post={render:()=>renderer.render(scene,cam)};
  await save('enemy-rifle-aim',true);
  for(const [i,s] of soldiers.entries()){s.mode=i===1?'run':'patrol';s.vel.set(0,0,i===1?4:0);for(let n=0;n<40;n++)s.update(1/60);}
  await save('enemy-rifle-carry',true);
  report.textContent=JSON.stringify({checks:result,metrics,memory:renderer.info.memory,errors},null,2);state.textContent=errors.length?'有錯誤':'敵人持槍通過';
}
async function infantry() {
  await load('/game/mech/zero/index.html', '?mute&god&ch=1&all&fps=0');
  const G = win.__G, T = win.__T, script = win.document.createElement('script'); script.type = 'module';
  script.textContent = `import {Trooper} from './ai.js'; window.__Trooper=Trooper;`; win.document.head.append(script); await wait(() => win.__Trooper);
  const e = new win.__Trooper(G, { type: 'officer', x: -92, z: -74, alert: true }); G.enemies.push(e);
  e.phase = 'hide'; e.phaseT = 2; e.cover = e.pos.clone().add(new T.Vector3(0, 0, -1)); e.coverT = 10; e.burst = 4;
  const start = e.pos.clone();
  for (let i = 0; i < 8; i++) { G.t += 0.1; e.update(0.1); }
  assert(e.pos.distanceTo(start) > 0.15 && e.burst === 0, '步兵退回掩體並釋放射擊名額');
  G.player.pos.set(-92, 0, -84); G.playerEye.set(-92, 1.6, -84);
  e.sees = true; e.losT = 1; e.lastSeen.copy(G.player.pos); e.pushCd = 0; G.vm.reloadT = 0;
  e.update(0.1);
  assert(e.pushCd > 0 && e.phase === 'move', '指揮官看見玩家換彈時推進'); G.vm.reloadT = -1;
  for (let i = 0; i < 200; i++) { G.t += 0.05; for (const o of G.enemies) o.update(0.05); G.fx.update(0.05); }
  assert(G.enemies.every(o => o.pos.toArray().every(Number.isFinite)), '步兵持續戰鬥與局部避障沒有無效座標');
  // 在短遭遇中重用正式守點對白，驗證任務插播時鐘與去重。
  const B = win.__S.ENCOUNTERS.find(o => o.id === 'B'), beat = win.__S.ENCOUNTERS.find(o => o.id === 'C3').beats[0];
  B.beats = [{ ...beat, t: 0.1 }];
  const said = [], say = G.hud.say.bind(G.hud); G.hud.say = (...args) => { said.push(args[1]); say(...args); };
  win.__step(30);
  assert(win.__flow.active.includes('B') && said.filter(t => t === beat.lines[0][1]).length === 1, '前傳任務的戰鬥插播確實觸發一次');
  win.__step(1);
  report.textContent = JSON.stringify({ checks: result, errors }, null, 2); state.textContent = errors.length ? '有錯誤' : '步兵戰術通過';
}
async function weapons() {
  await load('/game/mech/zero/index.html', '?mute&god&ch=1&all&fps=0');
  const G = win.__G; renderer = win.__renderer; post = { render: () => win.__step(1) };
  const metrics = [];
  for (const kind of ['rifle', 'pistol', 'smg']) {
    win.document.querySelector('#resume').click(); frame.focus();
    let triangles = 0, meshes = 0;
    G.vm.g[kind].traverse(o => { if (o.isMesh) { meshes++; triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } });
    metrics.push({ kind, triangles, meshes });
    assert(triangles < 20000 && meshes <= 18, `${kind}：${triangles} 三角形、${meshes} 網格`);
    const code = { rifle: 'Digit1', pistol: 'Digit2', smg: 'Digit3' }[kind];
    win.dispatchEvent(new win.KeyboardEvent('keydown', { code })); win.__step(50); win.dispatchEvent(new win.KeyboardEvent('keyup', { code }));
    assert(G.vm.cur === kind, `${kind} 切換成功`);
    G.vm.g[kind].traverse(o=>{if(o.geometry)for(const k of ['position','normal'])assertSilent(Array.from(o.geometry.attributes[k].array).every(Number.isFinite),`${kind} 幾何座標正常`);});
    for(const q of [0,1,2]) { win.document.querySelector('#resume').click(); win.document.querySelector(`[data-q="${q}"]`).click(); win.__step(20); assert(errors.length===0,`${kind} 畫質 ${q} 材質正常`); }
    if (kind === 'smg') {
      const checkAim=()=>{
        const T=win.__T,M=G.vm.model,eye=M.worldToLocal(new T.Vector3()),dir=M.worldToLocal(new T.Vector3(0,0,-1)).sub(eye);
        const p=eye.addScaledVector(dir,(M.userData.sightZ-eye.z)/dir.z);
        assert(G.vm.ads>.99&&!G.vm.scoped&&Math.abs(p.x)<.023&&Math.abs(p.y-M.userData.sightY)<.02,'衝鋒槍瞄點射線穿過開放瞄具，沒有被槍身遮住');
      };
      win.__botCtl={ads:true};win.__step(120);checkAim();await save('zero-smg-ads');
      for(const q of [0,1,2]) { win.document.querySelector('#resume').click();win.document.querySelector(`[data-q="${q}"]`).click();win.__step(60);checkAim(); }
      win.__botCtl={};
    }
    const before = G.vm.ammo[kind];
    win.__botCtl = { ads: true }; win.dispatchEvent(new win.KeyboardEvent('keydown', { code: 'Tfire' })); win.__step(30); win.dispatchEvent(new win.KeyboardEvent('keyup', { code: 'Tfire' })); win.__botCtl = {}; win.__step(1);
    assert(G.vm.ammo[kind] < before, `${kind} 實際射擊消耗彈藥`);
    assert(G.vm.holder.position.toArray().every(Number.isFinite), `${kind} 舉槍與後座座標正常`);
    G.vm.reload(); win.__step(160);
    assert(G.vm.ammo[kind] === G.vm.W.mag && G.vm.reloadT < 0, `${kind} 換彈完成`);
    await save('zero-' + kind);
  }
  const geometries = new Set(); win.__scene.traverse(o => { if (o.geometry) geometries.add(o.geometry); });
  report.textContent = JSON.stringify({ checks: result, metrics, geometries: geometries.size, memory: renderer.info.memory, errors }, null, 2);
  state.textContent = errors.length ? '有錯誤' : '前傳武器通過';
}

async function scoutCombat() {
  const checks=[],metrics=[];
  for(const path of ['zero','lastline']) {
    await load('/game/mech/'+path+'/index.html','?mute&god&ch=1&all&fps=0');
    const G=win.__G,T=win.__T,S=G.scout;renderer=win.__renderer;post={render:()=>win.__step(1)};
    T.Clock.prototype.getDelta=()=>.05;const step=n=>{win.__scene.updateMatrixWorld(true);win.__step(n);};
    const key=(code,n=1)=>{win.dispatchEvent(new win.KeyboardEvent('keydown',{code}));step(n);win.dispatchEvent(new win.KeyboardEvent('keyup',{code}));step(1);};
    const patrol=G.patrols.update;G.patrols.update=()=>{};step(30);
    const e=G.enemies.find(e=>!e.dead&&e.s&&e.pos.distanceTo(G.player.pos)>18&&e.pos.distanceTo(G.player.pos)<65);
    assert(!!e,path+' 真實駐軍可用於作戰測試');
    const updates=new Map(G.enemies.map(e=>[e,e.update]));for(const a of G.enemies)a.update=()=>{};
    key('KeyN');assert(S.active,path+' N 放飛武裝無人機 '+JSON.stringify({busy:G.vm.busy,reason:S.reason,notes:G.hud.notes}));
    const head=e.s.headPos(new T.Vector3()),offsets=[[0,-12],[12,0],[0,12],[-12,0]];
    const offset=offsets.find(([x,z])=>{const p=head.clone().add(new T.Vector3(x,2,z));return p.distanceTo(G.player.pos)<80&&!G.solid.pushOut(p.clone(),.4,p.y-.2,p.y+.2,0)&&G.reconSees(p,head);});
    assert(!!offset,path+' 無人機有實際清楚射界');
    S.pos.copy(head).add(new T.Vector3(offset[0],2,offset[1]));S.root.position.copy(S.pos);
    const aim=head.clone().sub(S.pos);S.yaw=Math.atan2(aim.x,aim.z);S.pitch=Math.atan2(aim.y,Math.hypot(aim.x,aim.z));step(1);
    const hp=e.hp,ammo=G.vm.ammo[G.vm.cur],shots=G.stats.shots;key('M0');
    assert(e.hp<hp,path+' 左鍵透過正式射擊判定打傷人物');assert(S.ammo===29&&G.vm.ammo[G.vm.cur]===ammo,path+' 無人機與主角彈藥分開');assert(G.stats.shots===shots+1&&S.exposed>0,path+' 射擊計入統計並暴露無人機');
    assert(e.lastSeen.distanceTo(S.pos)<.01,path+' 中彈敵人追無人機位置，不讀取主角位置');
    const middle=S.pos.clone().lerp(head,.5),wall=G.solid.add({x0:middle.x-.8,x1:middle.x+.8,y0:middle.y-2,y1:middle.y+2,z0:middle.z-.8,z1:middle.z+.8,mat:'concrete'});wall.noMove=true;
    const hpWall=e.hp;step(6);key('M0');assert(e.hp===hpWall,path+' 實際掩體擋住無人機射擊');wall.dead=true;wall.noRay=true;
    e.update=updates.get(e);e.post=true;e.def.x=e.pos.x;e.def.z=e.pos.z;e.cover=e.pos.clone();e.coverT=99;e.phase='peek';e.phaseT=99;e.stagger=0;e.aimT=1;e.s.reloadT=-1;e.scoutLock=0;e.scoutScan=0;
    const bolt=G.bolt;let replies=0;G.bolt=(p,d,speed,dmg,owner)=>{if(owner===e&&d.dot(S.pos.clone().sub(p).normalize())>.9)replies++;bolt(p,d,speed,1,owner);};
    step(24);assert(e.scoutSeen&&replies>0,path+' 真實步兵 AI 發現無人機並瞄準反擊');assert(S.spotted>0,path+' 畫面顯示敵人已發現警告');
    G.hud.banner=null;G.hud.sub=null;G.hud.subQ.length=0;await save(path+'-scout-combat');
    e.update=()=>{};G.bolt=bolt;G.bolts.length=0;
    const before=S.hp,from=S.pos.clone().add(new T.Vector3(0,0,1));bolt(from,new T.Vector3(0,0,-1),60,9,e);step(1);
    assert(S.active&&S.hp===before-9,path+' 敵彈命中無人機耐久，仍可操控');
    const block=G.solid.add({x0:S.pos.x-.7,x1:S.pos.x+.7,y0:S.pos.y-.7,y1:S.pos.y+.7,z0:S.pos.z+.5,z1:S.pos.z+.7,mat:'metal'});block.noMove=true;
    const protectedHP=S.hp;bolt(S.pos.clone().add(new T.Vector3(0,0,1)),new T.Vector3(0,0,-1),60,50,e);step(1);assert(S.hp===protectedHP&&S.active,path+' 掩體優先擋住敵彈，不穿牆擊落');block.dead=true;block.noRay=true;
    const root=S.root;bolt(S.pos.clone().add(new T.Vector3(0,0,1)),new T.Vector3(0,0,-1),60,100,e);step(1);
    assert(!S.active&&S.destroyed&&S.cooldown===30,path+' 實際敵彈擊落並啟動 30 秒整備');assert(G.hud.cam.position.distanceTo(G.playerEye)<.01&&G.vm.holder.visible&&G.vm.arms.root.visible,path+' 擊落同一幀恢復主角鏡頭與武器');
    key('KeyN');assert(!S.active,path+' 整備時 N 無法放飛');await save(path+'-scout-repair');
    const render=renderer.render.bind(renderer);renderer.render=()=>{};step(570);assert(S.destroyed,path+' 接近 30 秒前仍不可用');step(35);renderer.render=render;
    assert(!S.destroyed&&S.hp===45&&S.ammo===30&&S.battery===45,path+' 整備完成恢復耐久、彈藥和電量');key('KeyN');assert(S.active&&S.root===root,path+' 整備後可重新放飛且重用模型');
    let meshes=0,triangles=0;root.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}});assert(meshes<=5&&triangles<1500,path+' 無人機模型維持原資源預算');
    G.bolts.length=0;bolt(G.playerEye.clone().add(new T.Vector3(0,-.55,.7)),new T.Vector3(0,0,-1),60,9,e);step(1);assert(!S.active&&!S.destroyed&&S.reason.includes('主角遭到攻擊'),path+' 主角中彈仍立即切回，不誤判無人機擊落');
    assert(errors.length===0,path+' 作戰與整備無執行錯誤');metrics.push({game:path,replies,meshes,triangles});checks.push(...result);
    for(const [a,update]of updates)a.update=update;G.patrols.update=patrol;
  }
  report.textContent=JSON.stringify({checks,metrics,errors},null,2);state.textContent='無人機作戰通過';
}

async function reconControls() {
  const checks=[];
  for(const path of ['zero','lastline']) {
    await load('/game/mech/'+path+'/index.html','?mute&god&ch=1&all&fps=0');
    const G=win.__G,T=win.__T,S=G.scout;renderer=win.__renderer;post={render:()=>win.__step(1)};
    T.Clock.prototype.getDelta=()=>.05;const step=n=>{win.__scene.updateMatrixWorld(true);win.__step(n);};
    const key=(code,n=1)=>{win.dispatchEvent(new win.KeyboardEvent('keydown',{code}));step(n);win.dispatchEvent(new win.KeyboardEvent('keyup',{code}));step(1);};
    step(30);const shoot=G.bolt,nade=G.throwGrenade;G.bolt=()=>{};G.throwGrenade=()=>{};G.bolts.length=0;const body=G.player.pos.clone(),ammo=G.vm.ammo[G.vm.cur];key('KeyN');assert(S.active,path+' N 透過正式控制放飛 '+JSON.stringify({p:G.player.pos.toArray(),busy:G.vm.busy,notes:G.hud.notes,pause:win.document.querySelector('#pause').style.display}));
    assert(!G.vm.holder.visible&&!G.vm.arms.root.visible,path+' 無人機畫面不被主角武器擋住');
    key('Space',10);const before=S.pos.clone();key('KeyW',12);
    assert(S.pos.distanceTo(before)>1&&G.player.pos.distanceTo(body)<.01,path+' 飛行控制與原地主角分離');
    const right=new T.Vector3().setFromMatrixColumn(G.hud.cam.matrixWorld,0),start=S.pos.clone();key('KeyD',5);
    assert(S.pos.clone().sub(start).dot(right)>.5,path+' D 向畫面右側飛行');const rightStart=S.pos.clone();key('KeyA',5);
    assert(S.pos.clone().sub(rightStart).dot(right)<-.5,path+' A 向畫面左側飛行');
    key('M0',5);assert(G.vm.ammo[G.vm.cur]===ammo,path+' 操控時不會誤射主角武器');
    G.contacts.reset();step(10);
    const cam=G.hud.cam,visible=G.enemies.filter(e=>{
      if(e.dead||e.pos.distanceTo(cam.position)>95)return false;
      const p=e.s?e.s.headPos():e.pos.clone(),screen=p.clone().project(cam);
      return screen.z>=-1&&screen.z<=1&&Math.abs(screen.x)<.9&&Math.abs(screen.y)<.9&&G.solid.sees(cam.position,p);
    });
    assert(visible.length>0,path+' 畫面內有實際看得到的敵人');
    assert(visible.every(e=>G.contacts.items.has(e.id)),path+' 每名可見敵人都已登記雷達 '+JSON.stringify(visible.map(e=>e.id)));
    const id=visible[0].id,last=G.contacts.items.get(id).p.clone(),sight=G.reconSees;
    G.reconSees=()=>false;const render=renderer.render.bind(renderer);renderer.render=()=>{};step(360);renderer.render=render;
    assert(G.contacts.items.has(id)&&!G.contacts.items.get(id).fresh,path+' 遮蔽超過 14 秒仍保留最後目擊');
    assert(G.contacts.items.get(id).p.distanceTo(last)<.001,path+' 遮蔽時不追蹤敵人的隱藏新位置');
    await save(path+'-radar-memory');G.reconSees=sight;step(10);
    assert(S.active,path+' 截圖前仍在實際操控');G.hud.banner=null;G.hud.sub=null;G.hud.subQ.length=0;
    await save(path+'-scout-radar');G.bolt=shoot;
    const eye=G.playerEye.clone();G.bolt(eye.clone().add(new T.Vector3(0,-.55,.7)),new T.Vector3(0,0,-1),60,9,null);step(1);
    assert(!S.active&&S.reason.includes('主角遭到攻擊'),path+' 主角中彈的同一幀終止操控');
    assert(G.vm.holder.visible&&G.vm.arms.root.visible,path+' 同一幀恢復主角武器');
    assert(G.hud.cam.position.distanceTo(G.playerEye)<.01,path+' 同一幀鏡頭已回到主角眼睛');
    assert(S.cooldown>0,path+' 遭攻擊後有短暫重新放飛間隔');
    G.bolt=()=>{};G.bolts.length=0;step(60);key('KeyN');assert(S.active,path+' 冷卻後能重新放飛');key('KeyN');assert(!S.active,path+' N 手動返回');
    key('KeyN');assert(!S.active,path+' 返回後不會立刻連續放飛');
    const first=win.__S.ENCOUNTERS.find(e=>e.ch===1),at=first.guide;G.player.reset(new T.Vector3(at[0],0,at[1]),0);step(4);
    assert(win.__flow.active.includes(first.id)&&G.hud.foes.length===1&&G.hud.foes[0].exact&&!G.contacts.search.length,path+' 一名必要殘敵立即定位，不顯示搜索區域');
    win.document.querySelector('#quit').click();win.document.querySelector('[data-c="2"]').click();step(1);
    const group=win.__S.ENCOUNTERS.find(e=>e.ch===2),[gx,gz]=group.guide;
    G.player.reset(new T.Vector3(gx,0,gz),0);renderer.render=()=>{};step(450);renderer.render=render;
    assert(win.__flow.active.includes(group.id)&&G.contacts.search.length>0&&G.hud.foes.length>0,path+' 多名敵人久未交火時雷達顯示搜索區域');
    assert(G.hud.foes.every(f=>f.search),path+' 搜索提示使用粗略區域而非敵人隱藏實際座標');
    G.hud.banner=null;G.hud.sub=null;G.hud.subQ.length=0;await save(path+'-radar-search');
    const blocked=G.patrols.records.filter(r=>!r.dead&&r.type!=='drone'&&G.solid.pushOut(r.pos.clone(),.34,r.pos.y,r.pos.y+1.7,.45));assert(blocked.length===0,path+' 駐軍位置均未埋在障礙物內 '+JSON.stringify(blocked.map(r=>r.key)));G.bolt=shoot;G.throwGrenade=nade;assert(errors.length===0,path+' 雷達、操控、受擊切回沒有執行錯誤');checks.push(...result);
  }
  report.textContent=JSON.stringify({checks,errors},null,2);state.textContent='雷達與無人機通過';
}
async function openingPace() {
  const checks=[], metrics=[];
  for(const path of ['lastline','zero']) {
    await load('/game/mech/'+path+'/index.html','?mute&god&ch=1&all&fps=0');
    const G=win.__G,T=win.__T;renderer=win.__renderer;post={render:()=>win.__step(1)};
    const render=renderer.render.bind(renderer);renderer.render=()=>{};T.Clock.prototype.getDelta=()=>.05;
    let peak=0, seen=[];
    for(let n=0;n<160;n++) {
      win.__scene.updateMatrixWorld(true);win.__step(1);
      const visible=G.enemies.filter(e=>{const head=e.pos.clone().add(new T.Vector3(0,1.5,0)),screen=head.clone().project(G.hud.cam);return !e.dead&&screen.z>-1&&screen.z<1&&Math.abs(screen.x)<1&&Math.abs(screen.y)<1&&G.solid.sees(G.playerEye,head);});
      if(visible.length>peak){peak=visible.length;seen=visible.map(e=>({key:e.resident?.key,pos:e.pos.toArray(),state:e.state,distance:e.pos.distanceTo(G.player.pos)}));}
    }
    assert(peak<=1,path+' 開局八秒內整個畫面最多一名可見敵人：'+peak+' '+JSON.stringify(seen));
    for(const E of [win.__S.ENCOUNTERS[0],win.__S.ENCOUNTERS[1],win.__S.OUTPOSTS[0]])for(const d of E.enemies) {
      const points=d.patrol||[[d.x,d.z]];
      for(let i=0;i<points.length;i++) {
        const a=points[i],b=points[(i+1)%points.length],steps=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.4);
        for(let n=0;n<=steps;n++){const k=n/Math.max(1,steps),p=new T.Vector3(a[0]+(b[0]-a[0])*k,d.y||0,a[1]+(b[1]-a[1])*k);assertSilent(!G.solid.pushOut(p,.34,p.y,p.y+1.8,.45),path+' '+E.id+' 開場配置／巡邏路線碰撞 '+p.toArray());}
      }
    }
    assert(true,path+' 開場哨兵、倉庫守軍與支線巡邏沒有埋在障礙物裡');
    assert(win.__flow.active.length===0,path+' 保留開場觀察空間，沒有自動開始遭遇');
    assert(G.patrols.records.length>60,path+' 後方各區駐軍仍存在');
    assert(errors.length===0,path+' 開場巡邏沒有執行錯誤');
    metrics.push({path,visiblePeak:peak,residents:G.patrols.records.length});
    renderer.render=render;await save(path+'-gradual-opening');checks.push(...result);
  }
  await load('/game/mech/index.html','?mute&nobrief&all&fps=0');
  const G=win.__game;renderer=G.post.renderer;post=G.post;
  const render=renderer.render.bind(renderer);renderer.render=()=>{};G.launch(1);G.run(4);
  assert(G.combat.enemies.filter(e=>!e.dead).length===1,'本篇開場只有一台遠處哨車');
  renderer.render=render;G.tick(1/60);await save('mech-gradual-opening');checks.push(...result);
  for(const [path,chapter] of [['zero',6],['lastline',4]]) {
    await load('/game/mech/'+path+'/index.html',`?mute&ch=${chapter}&all&fps=0`);await wait(()=>win.__m6);
    const M=win.__m6,C=M.combat;renderer=win.__renderer;
    const render=renderer.render.bind(renderer);renderer.render=()=>{};C.hurt=()=>{};
    M.fight(0);if(M.mission){const go=win.__S.MECH_CONFIGS[chapter].waves[0].go;M.player.pos.set(go[0],0,go[1]);}
    let firstWave=-1,earlyPeak=0,loaded=0;
    const spawn=C.spawn.bind(C);C.spawn=(...args)=>{loaded++;return spawn(...args);};
    for(let n=0;n<850;n++) {
      M.tick(.05);if(C.group&&firstWave<0)firstWave=n;
      if(firstWave>=0&&(n-firstWave)*.05<=10)earlyPeak=Math.max(earlyPeak,C.enemies.filter(e=>!e.dead).length);
    }
    assert(firstWave>=0,path+' 走到入口後正常開始機甲作戰');
    assert(earlyPeak===1,path+' 第一波前十秒只有一台敵軍：'+earlyPeak);
    const w=path==='zero'?win.__S.MECH6.waves[0]:win.__S.MECH_CONFIGS[chapter].waves[0];
    assert(loaded>=w.list.length+w.reinforce.length&&!C.events.some(e=>e.spawn),path+' 漸進進場後主力與支援全部抵達');
    assert(errors.length===0,path+' 機甲開場沒有執行錯誤');
    metrics.push({path,chapter,earlyPeak,loaded});checks.push(...result);renderer.render=render;
  }
  report.textContent=JSON.stringify({checks,metrics,errors},null,2);state.textContent='漸進開場通過';
}
async function patrolWorld() {
  const metrics=[];
  for(const [path,name] of [['zero','前傳'],['lastline','失落防線']]) {
    await load('/game/mech/'+path+'/index.html','?mute&god&ch=1&all&fps=0');
    const G=win.__G,T=win.__T,P=G.patrols,S=win.__S;
    renderer=win.__renderer;post={render:()=>win.__step(1)};
    assert(win.__flow.active.length===0,name+' 未進入任務觸發區');
    const r=P.group(S.ENCOUNTERS[0]).find(r=>r.actor&&r.def.patrol);
    assert(!!r,name+' 任務觸發前已看得到駐守巡邏兵');
    await save(path+'-resident-before-objective');
    const start=r.pos.clone();const render=renderer.render.bind(renderer);renderer.render=()=>{};
    T.Clock.prototype.getDelta=()=>.05;const step=n=>{win.__scene.updateMatrixWorld(true);win.__step(n);};
    step(100);assert(r.pos.distanceTo(start)>.5,name+' 哨兵沿路線巡邏');
    assert(win.__flow.active.length===0,name+' 巡邏不依賴任務啟動');
    const before=performance.now();step(600);const cpu=(performance.now()-before)/600;
    assert(G.enemies.filter(e=>!e.dead).length<=24,name+' 駐守人物模型受上限約束');
    assert(P.records.length>G.enemies.length,name+' 遠處部隊保存邏輯狀態，不建立全部骨架');
    r.actor.damage(30,new T.Vector3(0,0,-1),'body',G.player.pos);const hp=r.actor.hp;
    G.player.reset(new T.Vector3(path==='zero'?115:300,0,path==='zero'?115:300),0);step(20);
    assert(!r.actor,name+' 離開後回收遠處骨架');
    G.player.reset(start,0);step(20);assert(r.actor&&r.actor.hp===hp,name+' 回訪保留血量與警戒');
    r.actor.damage(10000,new T.Vector3(0,0,-1),'head',G.player.pos);step(1);
    const saved=P.snapshot();for(const e of G.enemies)e.dispose();G.enemies.length=0;
    P.reset(new Set(win.__flow.done),JSON.parse(JSON.stringify(saved)));P.update(0,true);
    assert(P.records.find(x=>x.key===r.key).dead,name+' 序列化與重載不會復活已擊倒的駐軍');
    metrics.push({game:name,logical:P.records.length,models:G.enemies.length,cpuMsPerStep:cpu});
    renderer.render=render;step(1);await save(path+'-persistent-patrol');
    assert(errors.length===0,name+' 巡邏與回收沒有執行錯誤');
  }
  report.textContent=JSON.stringify({checks:result,metrics,errors},null,2);state.textContent='常駐巡邏通過';
}
async function prequelFoot() {
  await load('/game/mech/zero/index.html','?mute&god&ch=1&all&fps=0');
  const G=win.__G,T=win.__T,S=win.__S,map=win.__map;
  renderer=win.__renderer;const render=renderer.render.bind(renderer);renderer.render=()=>{};
  T.Clock.prototype.getDelta=()=>.05;const step=n=>{win.__scene.updateMatrixWorld(true);win.__step(n);};
  const key=code=>{win.dispatchEvent(new win.KeyboardEvent('keydown',{code}));step(1);win.dispatchEvent(new win.KeyboardEvent('keyup',{code}));step(1);};
  const kill=()=>{for(const e of G.enemies)if(!e.dead)e.damage(10000,new T.Vector3(0,0,-1),'head',G.player.pos);};
  let peak=0;
  for(let ch=1;ch<=5;ch++) {
    if(ch>1){win.document.querySelector('#quit').click();win.document.querySelector('[data-c="'+ch+'"]').click();step(1);}
    for(const E of S.ENCOUNTERS.filter(e=>e.ch===ch)) {
      if(E.after)step(Math.ceil(((E.wait||0)+.2)/.05));
      else {const p=G.hud.obj?.route?.at(-1);assert(!!p,E.id+' 前傳路徑');G.player.reset(new T.Vector3(p.x,p.y-1.2,p.z),0);step(4);}
      assert(win.__flow.active.includes(E.id)||win.__flow.done.includes(E.id),E.id+' 前傳任務觸發');
      const operator=G.player.pos.clone();
      for(const r of G.patrols.group(E))if(!r.dead&&!r.actor){G.player.reset(r.pos.clone(),0);step(12);kill();}
      G.player.reset(operator,0);
      for(const id of E.targets||[]) {const o=map.targets[id]?.obj;if(o?.alive)G.destruct.hit(o,10000,o.pos,new T.Vector3(0,1,0));}
      for(const P of E.pickups||[])assert(map.items[P.id]?.h?.visible,P.id+' 拿取／安裝前有可見實體');
      for(const P of E.pickups||[]){
        const it=map.items[P.id];
        G.player.reset(it.p.clone(),0);step(1);key('KeyE');
        assert(it.persistent?it.h.visible&&it.h.installed:!it.h.visible,P.id+' E 互動後物件狀態正確');
      }
      if(E.pickup){G.player.reset(map.marks[E.pickup.at].clone(),0);step(1);key('KeyE');}
      let n=0;
      while(!win.__flow.done.includes(E.id)&&n++<2400){kill();step(1);peak=Math.max(peak,G.enemies.filter(e=>!e.dead).length);}
      assert(win.__flow.done.includes(E.id),E.id+' 前傳駐軍／增援／守點正常完成');
      assert(G.enemies.every(e=>e.pos.toArray().every(Number.isFinite)),E.id+' 所有人物座標正常');
    }
  }
  win.document.querySelector('#quit').click();win.document.querySelector('[data-c="1"]').click();step(1);
  assert(Object.values(map.items).every(it=>it.h?.visible),'同頁重開前傳恢復所有可拿取物件');
  assert(['smap','panel1','panel2'].every(id=>!map.items[id].h.installed),'前傳重玩恢復牆圖與安裝設備');
  assert(peak<=24,'前傳全五章人物模型數有上限');assert(errors.length===0,'前傳完整步兵流程沒有執行錯誤');
  renderer.render=render;report.textContent=JSON.stringify({checks:result,peak,errors},null,2);state.textContent='前傳步兵全流程通過';
}
async function campaignFoot() {
  await load('/game/mech/lastline/index.html', '?mute&god&ch=1&all&fps=0');
  let G = win.__G, T = win.__T, map = win.__map, S = win.__S;
  renderer = win.__renderer; post = { render: () => win.__step(1) };
  assert(S.CHAPTERS.length === 7 && S.FIRST_MECH === 4, '獨立七章，三章步兵／四章機甲');
  assert(S.ENCOUNTERS.every(e => e.ch <= 3), '步兵路線全部屬於前三章');
  assert(S.LAYOUT === map.layout && !win.__world.cityEnabled && !win.__world.blds.length, '港區獨立地圖，任務區保留港務設施與作戰路線');
  assert(map.baseTriangles < 130000 && map.kitano.triangles < 44000 && map.meshes.length <= 15, `港區結構含汽車 ${map.totalTriangles} 三角形／${map.meshes.length} 合併網格`);
  win.__step(60); assert(G.vm.cur === 'smg', '續作預設衝鋒槍、三武器可切換');
  await save('lastline-infantry');
  const scrambler = map.targets.westScrambler.obj;
  const visibleTarget = () => {
    let visible=false;
    const m=new T.Matrix4();
    win.__scene.traverse(o=>{
      if(!o.isInstancedMesh||visible)return;
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,m);
        if(m.elements.every((n,j)=>Math.abs(n-scrambler.handle.mat.elements[j])<1e-4)){visible=true;break;}
      }
    });
    return visible;
  };
  G.destruct.hit(scrambler,10000,scrambler.pos,new T.Vector3(0,1,0));
  assert(!scrambler.alive&&scrambler.box.dead&&!visibleTarget(),'破壞海關封鎖器後移除實體與碰撞');
  win.document.querySelector('#quit').click();
  win.document.querySelector('#chapters [data-c="1"]').click();
  win.__step(2);
  assert(scrambler.alive&&scrambler.hp===scrambler.hp0&&!scrambler.box.dead&&visibleTarget(),'同頁重新選關還原封鎖器、耐久與碰撞');
  let render = renderer.render.bind(renderer); renderer.render = () => {};
  T.Clock.prototype.getDelta = () => .05;
  const step = n => { win.__scene.updateMatrixWorld(true); win.__step(n); };
  const key = code => { win.dispatchEvent(new win.KeyboardEvent('keydown', { code })); step(1); win.dispatchEvent(new win.KeyboardEvent('keyup', { code })); step(1); };
  let current;
  const kill = () => { for (const e of G.enemies) if (!e.dead && (!e.resident || e.resident.E === current || e.pos.distanceTo(G.player.pos)<30&&(!e.resident.E.operation?.bypass||current.operation?.kind==='escort'))) e.damage(10000, new T.Vector3(0, 0, -1), 'head', G.player.pos); };
  for (const E of S.ENCOUNTERS) {
    current = E;
    assert(win.__flow.chapter === E.ch, `${E.id} 進入正確章節 ${E.ch}`);
    if (!E.after && !win.__flow.active.includes(E.id)) {
      const p = G.hud.obj?.route?.at(-1); assert(!!p, `${E.id} 有實際路徑指示`);
      G.player.reset(new T.Vector3(p.x, p.y - 1.2, p.z), 0); step(4);
    } else step(Math.ceil(((E.wait || 0) + .2) / .05));
    assert(win.__flow.active.includes(E.id)||win.__flow.done.includes(E.id), `${E.id} 實際觸發區啟動`);
    const bypassFoes=E.operation?.bypass?G.enemies.filter(e=>!e.dead):[];
    if(!E.operation?.bypass)kill();
    if (E.targets) for (const id of E.targets) { const obj = map.targets[id]?.obj; assert(!!obj, `${id} 可破壞目標存在`); G.destruct.hit(obj, 10000, obj.pos, new T.Vector3(0, 1, 0)); }
    for (const pickup of E.pickups || []) {
      const it = map.items[pickup.id]; assert(it?.h?.visible, `${pickup.id} 情報／互動道具有可見實體`);
      G.player.reset(it.p.clone(), 0); step(1); key('KeyE');
      assert(it.persistent?it.h.visible&&it.h.installed:!it.h.visible,pickup.id+' E 互動後物件狀態正確');
    }
    if (E.pickup) { const at = map.marks[E.pickup.at]; G.player.reset(at.clone(), 0); step(1); key('KeyE'); }
    if (E.hold) for (let i = 0; i < Math.ceil((E.hold.t + 1) / .05); i++) { kill(); step(1); }
    if(E.operation) {
      const op=win.__flow.operations.find(a=>a.id===E.id)?.operation;assert(!!op,E.id+' 現場任務存在');
      const task=op.task;
      if(task.kind==='console')assert(map.operationProps[E.id]?.length===E.operation.points.length&&map.operationProps[E.id].every(h=>h.body&&h.pin),E.id+' 每個操作點都有用途明確的實體設備');
      if(task.kind==='escort')assert(op.crew.length===2&&op.crew.every(s=>s.root.parent===G.scene),E.id+' 兩名救援工程兵實際出現');
      let steps=0;
      if(task.kind==='console')win.dispatchEvent(new win.KeyboardEvent('keydown',{code:'KeyE'}));
      while(!task.done&&steps++<3000){
        const p=task.point;G.player.reset(new T.Vector3(p[0],p.y||0,p[1]),0);
        if(!E.operation.bypass)kill();step(1);
      }
      win.dispatchEvent(new win.KeyboardEvent('keyup',{code:'KeyE'}));
      assert(task.done,E.id+' 到場操作／分區防守／實際護送完成');
      if(task.kind==='console')assert(map.operationProps[E.id].every(h=>h.installed),E.id+' 操作完成保留設備與完成指示');
      if(E.operation.crossing)assert(map.operationProps[E.id].every(h=>h.installed)&&steps<30,'三道感應門依序通過並亮燈，無須按鍵或原地等待');
      if(task.kind==='escort')assert(op.crew.every(s=>Math.hypot(s.pos.x-task.pos[0],s.pos.z-task.pos[1])<1.2),E.id+' 人物抵達護送終點');

    }
    if(!E.operation?.bypass) {
      for(let n=0;n<1200&&!win.__flow.done.includes(E.id);n++){kill();step(1);assertSilent(G.enemies.filter(e=>!e.dead).length<=24,'駐守模型與增援上限');}
    }
    step(4);
    if(E.operation?.bypass)assert(bypassFoes.some(e=>!e.dead)&&bypassFoes.some(e=>G.enemies.includes(e)),E.id+' 巡邏隊繼續存在，不必清光也能離開');
    assert(win.__flow.done.includes(E.id), `${E.id} 擊倒／目標／互動／守點完成` + (win.__flow.done.includes(E.id)?'':JSON.stringify({sub:G.objSub,player:G.player.pos.toArray(),residents:G.patrols.group(E).map(r=>({key:r.key,dead:r.dead,state:r.state,pos:r.pos.toArray(),loaded:!!r.actor})),alive:G.enemies.filter(e=>!e.dead).map(e=>({group:e.resident?.E.id,state:e.state,pos:e.pos.toArray()}))})));
    if(E.id==='B5'){G.player.reset(new T.Vector3(-180,0,-134),0);step(3);renderer.render=render;await save('lastline-rescue');renderer.render=()=>{};frame.focus();}
    if (E.id === 'C7' || E.id === 'D3') {
      const p = E.mark; G.player.reset(new T.Vector3(p.x, 0, p.z), 0); step(4);
      assert(win.__flow.chapter === E.ch + 1, `自然銜接第 ${E.ch + 1} 章`);
    }
  }
  assert(G.hud.obj?.route?.length === S.HATCH_ROUTE.length, '機庫完成後出現完整登機路線');
  // 用正式人物移動爬樓梯，不能只把玩家傳送到登機平台。
  G.player.reset(new T.Vector3(S.HATCH_ROUTE[0][0], 0, S.HATCH_ROUTE[0][1]), 0);
  for (const [x, z, y = 0] of S.HATCH_ROUTE.slice(1)) {
    let n = 0;
    while (Math.hypot(G.player.pos.x - x, G.player.pos.z - z) > .16 && n++ < 1600) {
      G.player.yaw = Math.atan2(x - G.player.pos.x, z - G.player.pos.z);
      G.player.update(1 / 60, { mx: 0, my: 1, lookX: 0, lookY: 0 });
    }
    assert(n < 1600 && Math.abs(G.player.pos.y - y) < .2, `實際步行登機路線 ${x},${z},${y}`);
  }
  const saved = JSON.parse(win.localStorage.getItem('lastline.checkpoint'));
  assert(saved.foot.done.includes('G2') && saved.chapter === 3, '步兵檢查點保存完成遭遇與章節');
  const footChecks = result;
  await load('/game/mech/lastline/index.html', '?mute&god&all&fps=0'); result = footChecks;
  win.document.querySelector('#campaignResume').click(); win.__step(2);
  assert(win.__flow.chapter === 3 && win.__flow.done.includes('G2'), '重新載入後保留步兵進度，不必重打一整章');
  G = win.__G; T = win.__T; map = win.__map; S = win.__S; renderer = win.__renderer;
  assert(Object.values(map.operationProps).flat().every(h=>h.installed),'讀檔恢復已完成 E 設備的實體狀態');
  render = renderer.render.bind(renderer); renderer.render = () => {}; T.Clock.prototype.getDelta = () => .05;
  assert(G.hud.obj?.route?.length === S.HATCH_ROUTE.length, '續玩恢復登機路線與互動');
  // 沿實際胸前平台觸發艙門，再用正式互動進入機甲。
  const hp = win.__hero.bones.torso.localToWorld(win.__hero.cockpitLocal.clone());
  G.player.reset(new T.Vector3(hp.x, map.marks.hatch.y, map.marks.hatch.z), 0); step(58);
  assert(G.hud.prompt?.includes('駕駛艙'), '艙門開啟與胸前平台互動'); key('KeyE'); step(130);
  renderer.render = render; await wait(() => win.__m6); win.__step(3);
  assert(win.__flow.chapter === 4 && win.__m6.mission, '步兵結尾實際交接續作車隊章');
  assert(errors.length === 0, '完整步兵遭遇到機甲交接沒有執行錯誤');
  report.textContent = JSON.stringify({ checks: result, errors }, null, 2); state.textContent = '步兵全流程通過';
}
async function campaignMech(chapter = 4, choice = 'rescue') {
  await load('/game/mech/lastline/index.html', `?mute&ch=${chapter}&all&fps=0`);
  await wait(() => win.__m6); win.__step(200);
  const M = win.__m6, T = win.__T, mission = M.mission;
  renderer = win.__renderer; post = { render: () => win.__step(1) };
  assert(!!mission && mission.truck.triangles < 4000, `兩輛車共享 ${mission.truck.triangles} 三角形／6 個網格，無新貼圖光源`);
  assert(M.combat.rifle.mag === 40, '機甲沿用 40 發彈匣');
  assert(M.combat.enemies.filter(e=>!e.dead).length <= 7, '車隊章同時單位預算受限');
  for (const q of [0, 2, 1]) { win.document.querySelector(`[data-q="${q}"]`).click(); win.__step(2); assert(errors.length === 0, `第 ${chapter} 章畫質 ${q} 渲染正常`); }
  await save(`lastline-convoy-${chapter}`);
  if(chapter===6){
    const warning=win.__scene.getObjectByName('lastline-salvo-warning'),op=mission.operation;
    M.player.pos.set(op.point[0],0,op.point[1]);const hp=M.player.ap;
    for(let i=0;i<320;i++)mission.tick(.05);
    if(choice==='artillery')assert(!warning.visible&&M.player.ap===hp,'壓制砲陣分支取消遠程落點砲擊');
    else {
      assert(M.player.ap<hp,'砲擊落點具有實際傷害');
      for(let i=0;i<300&&!warning.visible;i++)mission.tick(.05);
      assert(warning.visible,'下一發先出現紅色地面預警');M.player.pos.x+=30;const dodgeHp=M.player.ap;
      for(let i=0;i<120;i++)mission.tick(.05);
      assert(M.player.ap===dodgeHp,'離開預警落點可避開砲擊傷害');
      M.player.pos.y=win.__world.height(M.player.pos.x,M.player.pos.z)+100;const airHp=M.player.ap;
      for(let i=0;i<600;i++)mission.tick(.05);
      assert(M.player.ap===airHp,'空中一百公尺不受地面砲擊落點隔空傷害');M.player.pos.y=0;
    }
  }
  const memory = { ...renderer.info.memory }, render = renderer.render.bind(renderer); renderer.render = () => {};
  // 戰鬥傷害命中、敵機退場與正式波次控制皆執行；自動檢查隔離玩家受傷。
  M.combat.hurt = () => {};
  const step = n => { win.__scene.updateMatrixWorld(true); for (let i = 0; i < n; i++) M.tick(.05); };
  const kill = () => { for (const e of M.combat.enemies) if (!e.dead) M.combat.damageEnemy(e, 100000, 1000, e.pos.clone(), new T.Vector3(0, 1, 0), true); };
  let chosen = false;
  let ops=0, towers=0, passes=0;
  for (let i = 0; i < 6000 && !M.ending; i++) {
    M.player.ap = M.player.apMax;
    if (!mission.panel.hidden && mission.panel.querySelector('[data-choice]')) { mission.panel.querySelector(`[data-choice="${choice}"]`).click(); chosen = true; }
    const task=mission.operation,p=task&&!task.done?task.point:mission.convoy.pos;
    const flying=!!(task?.def.flyby&&!task.done);
    if(flying&&task.index===passes)passes++;
    M.player.flying=flying; M.player.flightAltitude=flying?p.altitude:0;
    M.player.pos.set(p[0]-(task&&!task.done?0:18),M.player.flightAltitude,p[1]);M.player.vel.set(0,0,0);
    if(chapter>=6)for(const box of win.__world.boxes) {
      const tower=box.bld;
      if(!tower?.body?.visible||!tower.label||tower.dead)continue;
      const hit=tower.body.position.clone().setY(tower.gy+10);
      win.__world.hitBuilding(hit,6,new T.Vector3(0,1,0));
      assert(tower.dead&&box.top<0,tower.label+' 破壞後移除實體碰撞');
      towers++;
    }
    if(task&&!task.done) {win.dispatchEvent(new win.KeyboardEvent('keydown',{code:'KeyB'}));ops++;}
    else win.dispatchEvent(new win.KeyboardEvent('keyup',{code:'KeyB'}));
    kill(); step(1);
    assertSilent(M.combat.enemies.filter(e=>!e.dead&&!e.gone).length<=7,'機甲同時活動敵人最多七個');
    assertSilent(M.player.pos.toArray().every(Number.isFinite) && mission.truck.trucks.every(r => r.position.toArray().every(Number.isFinite)), '車隊與護衛位置');
    if (!mission.panel.hidden && mission.panel.querySelector('[data-retry]')) throw Error('自動流程意外失敗：' + mission.panel.textContent);
  }
  assert(!!M.ending, `第 ${chapter} 章所有戰鬥與車隊路段通關`);
  assert(mission.convoy.index === mission.convoy.route.length - 1, '車隊實際抵達終點，無跳過運送');
  if(chapter===5)assert(passes===3,'實際飛過三處轉播空域');
  if(chapter>=6)assert(towers===(chapter===6?6:2),'全部追蹤塔／護盾塔已摧毀');
  assert(ops>0,'機甲通關必須完成現場任務，清敵不能直接跳過');
  if (chapter === 4) {
    assert(chosen && mission.convoy.choice === choice, `分支選擇 ${choice} 正確保存`);
  }
  if(chapter<7){
    step(550);await wait(()=>win.__m6&&win.__flow.chapter===chapter+1);
    assert(win.__m6.mission.convoy.choice===choice,'自然銜接下一章，保留選擇與車隊狀態');
  }
  renderer.render = render; M.tick(.05);
  if (chapter === 7) {
    step(170); renderer.render = render; M.tick(.05);
    assert(mission.evacGate.beam.rotation.z > 1.5 && mission.truck.trucks[1].position.x > 602 && Math.abs(mission.truck.trucks[1].position.z+520)<1, '閘門打開，兩輛車實際通過救援站');
    await save('lastline-evacuation');
    renderer.render = () => {}; step(380); renderer.render = render;
    assert(!mission.panel.hidden && mission.panel.textContent.includes('全篇完'), '自然進入完整結局、統計、重玩與大廳入口');
    assert(mission.panel.textContent.includes(choice === 'rescue' ? '誰也沒有被留下' : '沉默的砲台'), '結局對應已保存的救援選擇');
  }
  report.textContent = JSON.stringify({ checks: result, memory, choice: mission.convoy.choice, hp: mission.convoy.hp, errors }, null, 2);
  state.textContent = '機甲全流程通過';
}
async function campaignEdges() {
  await load('/game/mech/lastline/index.html', '?mute&ch=4&all&fps=0'); await wait(() => win.__m6); win.__step(200);
  let M = win.__m6, mission = M.mission;
  let saved = JSON.parse(win.localStorage.getItem('lastline.checkpoint'));
  for(let i=0;i<180&&!M.combat.enemies.some(e=>!e.vehicle);i++) M.tick(.05);
  const enemy = M.combat.enemies.find(e => !e.vehicle);
  assert(!!enemy,'首波機甲實際進場');
  enemy.pos.set(mission.convoy.pos[0] + 60, 0, mission.convoy.pos[1]);
  const hp = mission.convoy.hp;
  for (let i = 0; i < 220; i++) mission.tick(.05);
  assert(mission.convoy.hp < hp, '遠程標定後的實際射線命中車隊');
  const damaged = mission.convoy.hp;
  enemy.dead = true;
  for (const e of M.combat.enemies) e.dead = true;
  for (let i = 0; i < 220; i++) { for (const e of M.combat.enemies) e.dead = true; mission.tick(.05); }
  assert(mission.convoy.hp === damaged, '預警期間擊倒標定敵人，取消射擊');
  const op=mission.operation,at=op.point;M.player.pos.set(at[0],0,at[1]);
  win.dispatchEvent(new win.KeyboardEvent('keydown',{code:'KeyB'}));for(let i=0;i<90;i++)mission.tick(.05);
  win.dispatchEvent(new win.KeyboardEvent('keyup',{code:'KeyB'}));
  assert(op.done,'按住 B 接通設施，檢查點保留完成站');
  saved=JSON.parse(win.localStorage.getItem('lastline.checkpoint'));
  const before = mission.convoy.snapshot(); win.dispatchEvent(new win.Event('blur')); win.__step(100);
  assert(JSON.stringify(mission.convoy.snapshot()) === JSON.stringify(before), '失焦暫停不推進車隊與計時');
  win.document.querySelector('#resume').click();
  mission.convoy.damage(1000); mission.tick(.05);
  assert(!mission.panel.hidden && mission.panel.textContent.includes('失去行動能力'), '車隊耗盡耐久顯示失敗與重試');
  mission.panel.querySelector('[data-retry]').click(); win.__step(4);
  assert(mission.convoy.hp === saved.convoy.hp && M.wave === saved.wave, '重試恢復安全路口、耐久與波次');
  assert(mission.operation.done,'戰敗重試保留已接通的控制站');
  M.player.qbT = 0; M.combat.hurt(100000, M.player.pos.clone());
  for (let i = 0; i < 70; i++) M.tick(.05);
  assert(!mission.panel.hidden && mission.panel.textContent.includes('蒼焰失去戰力'), '玩家戰敗也使用相同檢查點重試');
  mission.panel.querySelector('[data-retry]').click(); win.__step(4);
  const edgeChecks = result;
  await load('/game/mech/lastline/index.html', '?mute&all&fps=0'); result = edgeChecks;
  assert(!win.document.querySelector('#campaignResume').hidden, '重載標題保留檢查點入口');
  win.document.querySelector('#campaignResume').click(); await wait(() => win.__m6); win.__step(200);
  M = win.__m6; mission = M.mission;
  assert(win.__flow.chapter === 4 && M.wave === saved.wave && mission.convoy.hp === saved.convoy.hp, '重載後從檢查點啟動正確章節');
  assert(mission.operation.done,'重載檢查點保留完成的現場作業');
  assert(errors.length === 0, '存檔／暫停／兩種戰敗沒有執行錯誤');
  report.textContent = JSON.stringify({ checks: result, errors }, null, 2); state.textContent = '續作邊界檢查通過';
}
const assertSilent = (ok, text) => { if (!ok) throw Error(text); };

const FIELD_BASE = {
  zero: {B:2,B2:3,C:6,C2:0,C3:0,D0:5,D:7,D1:3,D2:6,D3:5,H1:7,H3:5,H2:4,I0:3,I1:5,KEY:0,I2:5,J1:9,J3:2,J4:2,J2:5,E0:3,E:8,F:6,F2:3,G1:8,G3:5,G4:3,G2:6},
  lastline: {B:2,B2:3,B3:2,B4:1,B5:2,C:4,C2:0,C4:0,C3:0,C5:2,C6:2,C7:0,D0:3,D:4,D1:3,D2:2,D2B:2,D2C:1,H2:2,I0:0,KEY:0,KEY2:1,D3:3,F:4,F2:2,F3:2,G1:4,G3:2,G3B:2,G4:3,G4B:1,G2:4}
};
async function fieldAudit() {
  const audits=[];
  for(const path of ['zero','lastline']) {
    await load('/game/mech/'+path+'/index.html','?mute&god&ch=1&all&fps=0');
    const G=win.__G,S=win.__S,T=win.__T,solid=G.solid,bad=[],routes=[];
    const clear=(x,z,y=0)=>{const p=new T.Vector3(x,y,z);const f=solid.floorAt(x,z,y+.5);p.y=f;return Math.abs(f-y)<.6&&!solid.pushOut(p,.36,f,f+1.8,.45);};
    let checked=0;
    for(const E of [...S.ENCOUNTERS,...S.OUTPOSTS]) for(const [i,d] of E.enemies.entries()) {
      if(i<(FIELD_BASE[path][E.id]??0)||d.type==='drone')continue;
      checked++; const y=d.y||0;
      if(!clear(d.x,d.z,y)) {
        const near=[];
        for(let r=1;r<=6&&near.length<6;r++)for(let a=0;a<16;a++){const x=+(d.x+r*Math.cos(a*Math.PI/8)).toFixed(1),z=+(d.z+r*Math.sin(a*Math.PI/8)).toFixed(1);if(clear(x,z,y))near.push([x,z,y]);}
        bad.push({id:E.id,index:i,at:[d.x,d.z,y],near:near.slice(0,6)});
      }
      if(d.patrol) for(let n=0;n<d.patrol.length;n++) {
        const a=d.patrol[n],b=d.patrol[(n+1)%d.patrol.length],len=Math.hypot(a[0]-b[0],a[1]-b[1]);
        for(let j=0;j<=Math.ceil(len/.4);j++){const t=j/Math.max(1,Math.ceil(len/.4));if(!clear(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,y)){routes.push({id:E.id,index:i,segment:[a,b]});break;}}
      }
    }
    // Ground routes from the actual start; diagonals cannot cut wall corners.
    const [x0,x1,z0,z1]=S.FIELD_BOUNDS,h=.5,cols=Math.floor((x1-x0)/h)+1,rows=Math.floor((z1-z0)/h)+1,walk=new Uint8Array(cols*rows),seen=new Uint8Array(cols*rows);
    for(let z=0;z<rows;z++)for(let x=0;x<cols;x++)walk[z*cols+x]=+clear(x0+x*h,z0+z*h);
    const st=win.__map.marks.start,sx=Math.round((st.x-x0)/h),sz=Math.round((st.z-z0)/h),queue=[sz*cols+sx];seen[queue[0]]=1;
    for(let q=0;q<queue.length;q++){const id=queue[q],x=id%cols,z=Math.floor(id/cols);for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,nz=z+dz,ni=nz*cols+nx;if(nx<0||nx>=cols||nz<0||nz>=rows||seen[ni]||!walk[ni])continue;seen[ni]=1;queue.push(ni);}}
    const supplies=S.OUTPOSTS.map(o=>{const p=G.field.position(o);let approach=null;for(const id of queue){const x=x0+id%cols*h,z=z0+Math.floor(id/cols)*h;if(Math.hypot(p.x-x,p.z-z)<2.1&&solid.sees(new T.Vector3(x,1.6,z),p)){approach=[x,z];break;}}return {id:o.id,at:p.toArray(),approach};});
    audits.push({path,checked,bad,routes,supplies,reachable:queue.length,start:st.toArray(),resident:G.patrols.records.length,humans:G.patrols.records.filter(r=>r.type!=='drone').length,models:G.enemies.filter(e=>!e.dead).length});
  }
  report.textContent=JSON.stringify({audits,errors},null,2);state.textContent=audits.every(a=>!a.bad.length&&!a.routes.length&&a.supplies.every(s=>s.approach))?'配置通過':'配置需要修正';
}
async function fieldOps() {
  const checks=[],metrics=[];
  for(const path of ['zero','lastline']) {
    await load('/game/mech/'+path+'/index.html','?mute&god&ch=1&all&fps=0');result=checks;
    const G=win.__G,T=win.__T,F=G.field;renderer=win.__renderer;post={render:()=>win.__step(1)};
    win.document.querySelector('#resume').click();
    const key=(code)=>{win.dispatchEvent(new win.KeyboardEvent('keydown',{code}));win.__step(1);win.dispatchEvent(new win.KeyboardEvent('keyup',{code}));win.__step(1);};
    const flow=JSON.stringify(win.__flow.done),obj=G.objText,t=G.t;
    key('KeyM');assert(!win.document.querySelector('#fieldMap').hidden,path+' M 打開戰術地圖');
    win.__step(60);assert(G.t===t+.05||G.t===t+1/60,path+' 戰術地圖暫停世界更新');
    assert(win.document.querySelectorAll('#fieldMap [data-site]').length===5,path+' 主線、北野觀景路標與三個獨立哨站');
    win.document.querySelector('#fieldMap [data-site="__kitano"]').click();
    assert(F.waypoint()===G.scenicWaypoint&&G.objText===obj&&JSON.stringify(win.__flow.done)===flow,path+' 北野觀景路標不改主線與哨站進度');
    win.document.querySelector('#fieldMap [data-site="'+F.outposts[0].id+'"]').click();
    assert(F.selected===F.outposts[0].id&&G.objText===obj&&JSON.stringify(win.__flow.done)===flow,path+' 選支線保留主線進度與劇情');
    // Save the actual paused 2D tactical map through the normal capture path.
    const cv=win.document.querySelector('#fieldMap canvas'),data=cv.toDataURL('image/png'),name=path+'-field-map';
    const a=document.createElement('a');a.href=data;a.download=name+'.png';a.textContent=name;document.querySelector('#captures').append(a);
    key('Escape');assert(win.document.querySelector('#fieldMap').hidden,path+' Esc 關閉地圖');
    const live=G.t;win.__step(2);assert(G.t>live,path+' 關閉地圖繼續遊戲');
    const o=F.outposts[0],group=G.patrols.group(o);assert(group.length===4&&!F.secured(o),path+' 支線守軍在攻略前已存在');
    const p=F.position(o);G.player.reset(p.clone().add(new T.Vector3(1, -.4, 0)),Math.PI);G.patrols.update(0,true);win.__step(3);
    const loaded=group.filter(r=>r.actor);assert(loaded.length>0,path+' 靠近哨站才建立守軍模型');
    const guard=loaded[0].actor;guard.alert(G.player.pos.clone(),1);win.__step(2);assert(guard.state==='combat',path+' 守軍接敵進入既有包抄戰術');
    for(const r of group){if(r.actor)r.actor.damage(10000,new T.Vector3(0,0,1),'body',G.player.pos);else r.data.dead=true;}
    assert(F.secured(o),path+' 已載入與遠處守軍共同判斷清場');
    G.player.hp=40;G.nadeN=1;G.scout.destroyed=true;G.scout.cooldown=30;key('KeyE');
    assert(F.claimed.has(o.id)&&G.player.hp===75&&G.nadeN===3,path+' 親自按 E 領哨站補給');
    assert(G.scout.destroyed&&G.scout.cooldown>29,path+' 補給不跳過無人機擊落整備');
    assert(JSON.stringify(win.__flow.done)===flow,path+' 清支線不完成主線任務');
    key('KeyE');assert(G.player.hp===75&&G.nadeN===3,path+' 不可重複領取');
    win.document.querySelector('#cont').click();win.__step(1);
    assert(F.claimed.has(o.id)&&F.secured(o),path+' 死亡重試保留支線清除與補給記錄');
    let peak=0;const render=renderer.render.bind(renderer);renderer.render=()=>{};
    for(const site of F.outposts){G.player.reset(F.position(site).clone().add(new T.Vector3(1,-.4,0)),0);win.__step(90);peak=Math.max(peak,G.enemies.filter(e=>!e.dead).length);}
    renderer.render=render;assert(peak<=24,path+' 增加守軍後同時啟用模型仍不超過 24');
    metrics.push({path,resident:G.patrols.records.length,humans:G.patrols.records.filter(r=>r.type!=='drone').length,peak});assert(errors.length===0,path+' 開放戰區沒有執行錯誤');
    if(path==='lastline') {
      const saved=JSON.parse(win.localStorage.getItem('lastline.checkpoint'));
      assert(saved.foot.field.claimed.includes(o.id),'失落防線存檔包含已領取哨站');
      await load('/game/mech/lastline/index.html','?mute&god&all&fps=0');result=checks;
      win.document.querySelector('#campaignResume').click();win.__step(2);
      const restored=win.__G.field,site=restored.outposts.find(s=>s.id===o.id);
      assert(restored.claimed.has(o.id)&&restored.secured(site),'關閉重載並續玩後，哨站與駐軍死亡狀態仍保留');
      assert(errors.length===0,'失落防線支線續玩沒有執行錯誤');
      win.document.querySelector('#resume').click();
      win.dispatchEvent(new win.KeyboardEvent('keydown',{code:'KeyM'}));win.__step(1);win.dispatchEvent(new win.KeyboardEvent('keyup',{code:'KeyM'}));
    }
  }
  report.textContent=JSON.stringify({checks,metrics,errors},null,2);state.textContent='開放戰區通過';
}

for (const [id, fn] of [['groundVehicles', groundVehicles], ['historyReader', historyReaderCheck], ['groundEdges', groundEdges], ['scenicMusic', scenicMusicCheck], ['prequelBrightness', prequelBrightness], ['kitanoArt', kitanoArt], ['missionPropsArt', missionPropsArt], ['carArt', carArt], ['realismArt', realismArt], ['autumnArt', autumnArt], ['japanStreets', japanStreets], ['flightArt', flightArt], ['flight', flight], ['kobeArt', kobeArt], ['fieldAudit', fieldAudit], ['fieldOps', fieldOps], ['scoutCombat', scoutCombat], ['reconControls', reconControls], ['prequelFoot', prequelFoot], ['openingPace', openingPace], ['patrolWorld', patrolWorld], ['japaneseSigns', japaneseSigns], ['harborArt', harborArt], ['campaignFoot', campaignFoot], ['campaign4', () => campaignMech(4)], ['campaign5', () => campaignMech(5)], ['campaign6', () => campaignMech(6)], ['campaign7', () => campaignMech(7)], ['campaign6Artillery', async()=>{localStorage.setItem('lastline.choice',JSON.stringify('artillery'));await campaignMech(6,'artillery');}], ['campaignArtillery', async () => { localStorage.setItem('lastline.choice', JSON.stringify('artillery')); await campaignMech(7, 'artillery'); }], ['campaignEdges', campaignEdges], ['mech', mech], ['fields', battlefields], ['enemyMotion', enemyMotion], ['zero', zero], ['tactics', tactics], ['prequelMechCampaign', prequelMechCampaign], ['campaignMain', campaignMain], ['enemyPressure', enemyPressure], ['enemyHandling', enemyHandling], ['infantry', infantry], ['art', art], ['hero', hero], ['city', city], ['mountains', mountains], ['weapons', weapons], ['save', save]]) document.querySelector('#' + id).onclick = () => fn().catch(e => { state.textContent = '失敗'; report.textContent += '\n' + e.stack; });

async function harborArt() {
  await load('/game/mech/lastline/index.html', '?mute&god&ch=1&all&fps=0');
  renderer = win.__renderer; post = { render: () => win.__step(1) };
  win.__G.player.reset(new win.__T.Vector3(-180, 0, -193), 0); win.__step(3);
  const map=win.__map, shelves=win.__solid.list.filter(b=>b.x1<100 && b.y1>2.8 && b.y1<3.2 && b.x1-b.x0<2 && b.z1-b.z0<1);
  assert(shelves.length===12,'十二座掃描貨架為三公尺高，海關、冷藏站和修船棚沒有穿出屋頂的大貨架');
  assert(map.baseTriangles<130000 && map.kitano.triangles<44000 && map.meshes.length<=14,'原港區低於十三萬；新北野低於四萬四，合併網格最多十五個');
  const backdropTriangles=win.__world.kobeBackdrop.meshes.reduce((n,m)=>n+m.geometry.index.count/3,0);
  assert(backdropTriangles<70000&&win.__world.kobeBackdrop.meshes.length===5,'紅磚倉庫、信號所與客船仍併入五個背景網格，低於七萬三角形');
  await save('lastline-customs', true);
  const footChecks=[...result];
  await load('/game/mech/lastline/index.html', '?mute&ch=4&all&fps=0'); await wait(() => win.__m6); win.__step(200);
  result.unshift(...footChecks);
  const M = win.__m6, C = M.combat, camera = C.camera, world = win.__world;
  renderer = win.__renderer; post = { render: () => C.post.render(1) };
  M.player.pos.set(610, 0, 90); M.player.yaw = -.6; M.player.vel.set(0, 0, 0); M.hero.legYaw = M.player.yaw; M.hero.motion.yawPrev = null; M.tick(.016);
  win.__see.a.value = 0; win.__see.c.value.w = win.__see.t.value.w = 0;
  win.__scene.updateMatrixWorld(true);
  camera.position.set(601, 12, 111); camera.lookAt(615, 10, 86); world.followShadow(camera.position);
  await save('lastline-harbor', true);
  camera.position.set(550, 36, -300); camera.lookAt(650, 14, -450); world.followShadow(camera.position);
  await save('lastline-breakwater', true);
  for(const [name,eye,target] of [
    ['kobe-passenger-berth',[722,5,-456],[694,4,-430]],
    ['kobe-harbor-office',[568,6,225],[521,10,257]],
    ['kobe-brick-warehouses',[615,3.5,298],[615,3.8,344]],
    ['kobe-signal-station',[691,5,248],[664,14,268]],
    ['kobe-harbor-panorama',[825,125,500],[605,20,290]],
  ]) {
    camera.position.set(...eye);camera.lookAt(...target);world.followShadow(camera.position);world.sun.shadow.needsUpdate=true;
    await save(name,true);
  }
  assert(errors.length === 0, '海關、港區與防波堤實際畫面沒有渲染錯誤');
  report.textContent = JSON.stringify({ checks: result, staticTriangles:map.triangles, staticMeshes:map.meshes.length, backdropTriangles, memory: renderer.info.memory, errors }, null, 2); state.textContent = '神戶港美術通過';
}

async function japaneseSigns() {
  const checks = [];
  for (const [name, path, query, size] of [
    ['main', '/game/mech/index.html', '?mute&nobrief&fps=0', [1024, 512]],
    ['prequel', '/game/mech/zero/index.html', '?mute&god&ch=1&all&fps=0', [1024, 512]],
    ['harbor', '/game/mech/lastline/index.html', '?mute&god&ch=1&all&fps=0', [512, 256]],
  ]) {
    await load(path, query); result = checks;
    const labels = name === 'harbor' ? PORT_LABELS : SHOP_LABELS.concat(SHOP_SUBTITLES, CIVIC_LABELS);
    const faces = await win.document.fonts.load('700 45px "Noto Sans JP"', labels.join(''));
    assert(faces.length > 0 && win.document.fonts.check('700 45px "Noto Sans JP"', labels.join('')), name + ' 正確日文字型載入，沒有缺字替代');
    let cv;
    (win.__game?.world.scene || win.__scene).traverse(o => {
      const c = o.material?.map?.image;
      if (c?.tagName === 'CANVAS' && o.material.map.name === (name === 'harbor' ? 'port-signs' : 'shop-signs')) cv = c;
    });
    assert(!!cv, name + ' 真實場景共用招牌貼圖存在');
    const cx = cv.getContext('2d'); cx.font = 'bold 45px ' + JAPANESE_FONT;
    const shopFits = SHOP_LABELS.every((label,i) => { cx.font = 'bold ' + (i === 4 || i === 5 ? 76 : 34) + 'px ' + JAPANESE_FONT; return (i === 4 || i === 5 ? [...label] : [label]).every(t=>cx.measureText(t).width <= 236); });
    assert(name === 'harbor' ? PORT_LABELS.every((label,i) => { cx.font = [48,32,24][i] + 'px ' + JAPANESE_FONT; return cx.measureText(label).width <= 496; }) : shopFits && SHOP_SUBTITLES.every(label=>{cx.font='14px '+JAPANESE_FONT;return cx.measureText(label).width<=236;}), name + ' 招牌文字留在版面內');

    const data = cv.toDataURL('image/png');
    const a = document.createElement('a'); a.href = data; a.download = 'japanese-' + name + '-signs.png'; a.textContent = '招牌圖集 ' + name;
    const img = document.createElement('img'); img.src = data; img.style.width = '512px'; a.append(img); document.querySelector('#captures').append(a);
    assert(errors.length === 0, name + ' 招牌顯示沒有執行錯誤');
  }
  report.textContent = JSON.stringify({ checks, shops: SHOP_LABELS, subtitles: SHOP_SUBTITLES, port: PORT_LABELS }, null, 2);
  state.textContent = '三款招牌通過';
}

async function kobeArt() {
  await load('/game/mech/index.html','?mute&free&x=0&y=16&z=650&yaw=0&pitch=0&fps=0');
  renderer=win.__renderer;post=win.__post; const W=win.__world,checks=[];
  assert(W.japanSites.tower && W.scene.children.some(o=>o.name==='kobe-landmarks'),'本篇使用神戶港塔與神社地標');
  const [x,z]=W.japanSites.tower;
  win.__cam.set(x+95,35,z+150,Math.atan2(95,150),-.08);W.followShadow(new win.__T.Vector3(x+95,35,z+150));W.sun.shadow.needsUpdate=true;win.__step(2);await save('kobe-port-tower',true);
  const shop=W.blds.find(b=>b.H<25&&b.seg.length===3&&b.cx< -120);
  win.__cam.set(shop.cx+12,3,shop.z1+24,Math.atan2(12,24),.04);W.followShadow(new win.__T.Vector3(shop.cx+12,3,shop.z1+24));W.sun.shadow.needsUpdate=true;win.__step(2);await save('kobe-residential',true);
  assert([2,3,4].every(i=>W.A.fac[i].every(t=>t.image.width===512&&t.name.startsWith('city-japanese-'))),'日式立面的色彩、法線與粗糙度均為 512 貼圖');
  win.__cam.set(x+90,42,980,Math.atan2(140,250),-.08);W.followShadow(new win.__T.Vector3(x+90,42,980));win.__step(2);await save('kobe-waterfront',true);
  for(const [name,view] of [
    ['kobe-complete-coast',[-430,92,1420,Math.atan2(-270,620),.06]],
    ['kobe-city-station',[-140,W.height(-140,-780)+11,-780,-Math.PI/2,-.02]],
    ['kobe-city-hillside',[-1100,W.height(-1100,-1600)+55,-1600,Math.PI,.08]],
  ]) {win.__cam.set(...view);W.followShadow(new win.__T.Vector3(...view.slice(0,3)));W.sun.shadow.needsUpdate=true;win.__step(2);await save(name,true);}
  assert(W.kobeBackdrop.blocks.length>900&&W.kobeBackdrop.meshes.length===5,'港景、鐵道與完整街廓沿用五個靜態材質網格');
  const stats={main:renderer.info.memory};checks.push(...result);
  await load('/game/mech/zero/index.html','?mute&god&ch=3&all&fps=0');renderer=win.__renderer;post={render:()=>win.__step(1)};
  win.__G.player.reset(new win.__T.Vector3(-56,0,-1),Math.PI/2);win.__G.player.pitch=-.03;win.__step(3);await save('kobe-motomachi',true);
  assert(win.__map.japanSites.arcade&&win.__map.japanSites.shrine,'前傳有元町式商店街拱棚與院落神社');
  stats.prequel=renderer.info.memory;checks.push(...result);
  win.__G.player.reset(new win.__T.Vector3(-7.6,0,19),0);win.__step(3);await save('kobe-shrine',true);
  await load('/game/mech/lastline/index.html','?mute&god&ch=1&all&fps=0');renderer=win.__renderer;post={render:()=>win.__step(1)};
  win.__G.player.reset(new win.__T.Vector3(600,0,280),Math.atan2(5,125));win.__G.player.pitch=.3;win.__step(60);await save('kobe-harbor-landmarks',true);
  assert(win.__world.A.relief instanceof win.Uint16Array && win.__world.terrain.source(-4500,0)>350 && win.__world.height(600,-500)===0,'港區使用真實山脊，任務道路維持平整');
  assert(win.__world.kobeBackdrop.harbor&&win.__world.kobeBackdrop.blocks.length>700,'港區西側與山麓補上神戶市街，保留任務區');
  const backdropTriangles=win.__world.kobeBackdrop.meshes.reduce((n,m)=>n+m.geometry.index.count/3,0);
  assert(backdropTriangles<70000&&win.__world.kobeBackdrop.meshes.length===5,`港區新增市景 ${backdropTriangles} 三角形，控制在七萬、五個靜態網格內`);
  assert(win.__map.baseTriangles<130000&&win.__map.kitano.triangles<44000&&win.__map.meshes.length<=15,'原港區含汽車維持十三萬內；北野另有四萬四預算與共用草地與歷史漆面桶');
  stats.harbor={triangles:win.__map.triangles,meshes:win.__map.meshes.length,backdropTriangles,memory:renderer.info.memory};checks.push(...result);
  assert(errors.length===0,'神戶城市、商店街與港灣沒有渲染錯誤');
  report.textContent=JSON.stringify({checks,stats,errors},null,2);state.textContent='神戶場景通過';
}

async function japanStreets() {
  const checks=[],stats={};
  await load('/game/mech/index.html','?mute&free&fps=0');renderer=win.__renderer;post=win.__post;
  const W=win.__world,[x0,x1,z]=W.japanSites.arcade;
  assert(W.japanSites.shops.length===2,'本篇空地改成兩側窄店屋的商店街，主戰鬥道路保留');
  win.__cam.set(x0-9,2.8,z,-Math.PI/2,.03);W.followShadow(new win.__T.Vector3(x0-9,2.8,z));W.sun.shadow.needsUpdate=true;win.__step(2);await save('japan-mech-arcade',true);
  win.__cam.set((x0+x1)/2,10,z+30,0,.04);W.followShadow(new win.__T.Vector3((x0+x1)/2,10,z+30));win.__step(2);await save('japan-mech-shops',true);
  win.__cam.set(-120,3,-90,0,.12);W.followShadow(new win.__T.Vector3(-120,3,-90));win.__step(2);await save('japan-mech-crossing',true);
  stats.main={textures:renderer.info.memory.textures,farTriangles:W.kobeBackdrop.meshes.reduce((n,m)=>n+m.geometry.index.count/3,0)};
  assert(stats.main.farTriangles<70000,'日本山麓與外圍住宅仍在七萬三角形內');checks.push(...result);
  await load('/game/mech/zero/index.html','?mute&god&ch=3&all&fps=0');renderer=win.__renderer;post={render:()=>win.__step(1)};
  const G=win.__G;
  assert(win.__map.b.mats.jpconcrete.name==='japanese-ceramic','前傳外圍住宅與街屋換成小口磁磚立面，共用既有掃描圖');
  G.player.reset(new win.__T.Vector3(-36,0,-1),0);G.player.pitch=.07;win.__step(3);await save('japan-zero-shops',true);
  G.player.reset(new win.__T.Vector3(-43,0,-40.8),Math.PI/2);G.player.pitch=.12;win.__step(3);await save('japan-zero-crossing',true);
  stats.prequel={textures:renderer.info.memory.textures,mapMeshes:win.__map.meshes.length};checks.push(...result);
  await load('/game/mech/lastline/index.html','?mute&god&ch=1&all&fps=0');renderer=win.__renderer;post={render:()=>win.__step(1)};
  win.__G.player.reset(new win.__T.Vector3(-189,0,-236),Math.PI);win.__G.player.pitch=.13;win.__step(3);await save('japan-lastline-street',true);
  assert(win.__map.baseTriangles<130000&&win.__map.kitano.triangles<44000&&win.__map.meshes.length<=15,'原港區街屋含汽車低於十三萬；北野另列預算，結構網格最多十五個');
  stats.lastline={triangles:win.__map.triangles,mapMeshes:win.__map.meshes.length,textures:renderer.info.memory.textures};checks.push(...result);
  assert(errors.length===0,'三款日本街景沒有渲染錯誤');report.textContent=JSON.stringify({checks,stats,errors},null,2);state.textContent='日本街景通過';
}


async function autumnArt() {
  const checks=[],stats={};
  await load('/game/mech/index.html','?mute&free&fps=0');renderer=win.__renderer;post=win.__post;
  const W=win.__world;
  for(const [name,view]of [
    ['autumn-mech-avenue',[-120,5,-90,0,.045]],
    ['autumn-mech-waterfront',[-260,10,800,Math.PI/2,.02]],
    ['autumn-rokko-panorama',[0,155,650,0,-.01]],
    ['autumn-rokko-foothills',[-600,95,-850,0,-.005]],
  ]){win.__cam.set(...view);W.followShadow(new win.__T.Vector3(...view.slice(0,3)));W.sun.shadow.needsUpdate=true;win.__step(3);await save(name,true);}
  assert(W.autumnStreet.count>=20,'本篇市街與港邊有固定秋季行道樹與落葉');
  assert(W.cityTreeMeshes.every(m=>m.material.map.name==='kobe-autumn-leaves'&&m.material.map.image.width===512),'本篇行道樹與周邊林木共用 512 楓葉剪影');
  assert([0,1,2,3,4].every(i=>W.A.fac[i].every(t=>t.image.width===512)),'住宅、石造和玻璃商辦全改用 512 立面');
  assert(W.autumnStreet.count<=160&&W.autumnStreet.meshes.length===3,'本篇楓樹街道維持兩個實例批次與一個落葉網格');
  assert(W.terrainMesh.material.userData.canopy.value.image.width===512,'六甲林冠細節只有一張 512 圖，沒有建立遠山樹群');
  assert(!win.performance.getEntriesByType('resource').some(r=>/\/fac_[^/]+_(col|nor|arm)\.(jpg|webp)/.test(r.name)),'開局不用再下載十五張舊立面貼圖');
  stats.main={trees:W.autumnStreet.count,memory:{...renderer.info.memory},newStaticMeshes:W.autumnStreet.meshes.length};checks.push(...result);
  await load('/game/mech/zero/index.html','?mute&god&ch=3&all&fps=0');renderer=win.__renderer;post={render:()=>win.__step(1)};win.__step(60);
  for(const [name,p,yaw,pitch]of [
    ['autumn-zero-street',[-43,0,-40.8],Math.PI/2,.11],
    ['autumn-zero-shrine',[-7.6,0,17],0,.08],
    ['autumn-zero-motomachi',[-56,0,-1],Math.PI/2,.11],
  ]){win.__G.player.reset(new win.__T.Vector3(...p),yaw);win.__G.player.pitch=pitch;win.__step(3);await save(name,true);}
  assert(win.__map.autumn.count===10+win.__map.kitano.treePoints.length&&win.__map.autumn.meshes.length===3,'前傳十棵街樹與北野植栽合併為三個固定網格');
  stats.prequel={trees:win.__map.autumn.count,memory:{...renderer.info.memory},newStaticMeshes:win.__map.autumn.meshes.length};checks.push(...result);
  await load('/game/mech/lastline/index.html','?mute&god&ch=1&all&fps=0');renderer=win.__renderer;post={render:()=>win.__step(1)};win.__step(60);
  for(const [name,p,yaw,pitch]of [
    ['autumn-lastline-street',[-218,0,-240],Math.PI/2,.035],
    ['autumn-lastline-promenade',[548,0,323],Math.atan2(92,77),.075],
    ['autumn-lastline-coast',[625,0,475],Math.atan2(-180,-75),.07],
  ]){win.__G.player.reset(new win.__T.Vector3(...p),yaw);win.__G.player.pitch=pitch;win.__step(3);await save(name,true);}
  assert(win.__map.autumn.count===15+win.__map.kitano.treePoints.length&&win.__map.autumn.meshes.length===3,'續作十五棵街樹與北野植栽合併為三個固定網格');
  assert(win.__map.baseTriangles<130000&&win.__map.kitano.triangles<44000&&win.__map.meshes.length<=15,'續作原街層含汽車低於十三萬；北野另列預算，結構材質桶最多十五個');
  const farTriangles=win.__world.kobeBackdrop.meshes.reduce((n,m)=>n+m.geometry.index.count/3,0);
  assert(farTriangles<70000,'續作的市景遠樓仍低於七萬三角形');
  stats.lastline={trees:win.__map.autumn.count,triangles:win.__map.triangles,farTriangles,memory:{...renderer.info.memory},newStaticMeshes:win.__map.autumn.meshes.length};checks.push(...result);
  assert(errors.length===0,'三款秋季神戶景色沒有執行或渲染錯誤');
  report.textContent=JSON.stringify({checks,stats,errors},null,2);state.textContent='三款秋季場景通過';
}

async function realismArt() {
  const checks=[],stats={};
  const audit=(key,W)=>{
    const sc=W.sun.shadow.camera,u=W.skyDome.material.uniforms;
    assert(u.sunDir.value.distanceTo(W.lightDir)<.00001,'天空太陽與真實投影日照方向一致');
    const photograph=W.lightDir.clone().applyMatrix3(u.skyRotation.value);
    assert(photograph.distanceTo(W.sunDir)<.00001,'天空照片的亮部旋轉至投影日照方向');
    assert(W.scene.environment===W.envMap&&W.cityEnvTarget.texture===W.envMap,'玻璃反射由目前可見天空一次烘焙');
    assert(Math.abs(W.sun.shadow.bias)*(sc.far-sc.near)<.05&&W.sun.shadow.normalBias<=.035,'陰影深度與法線偏移保持五公分內');
    stats[key]={shadow:{size:W.sun.shadow.mapSize.x,extent:sc.right,biasMeters:Math.abs(W.sun.shadow.bias)*(sc.far-sc.near),normalBias:W.sun.shadow.normalBias},memory:{...renderer.info.memory},lights:W.scene.children.filter(o=>o.isLight).length};
    assert(errors.length===0,'沒有執行或材質編譯錯誤');checks.push(...result);
  };
  await load('/game/mech/index.html','?mute&free&quality=1&fps=0');renderer=win.__renderer;post=win.__post;
  const W=win.__world;
  assert(!post.gtao.enabled&&W.sun.shadow.mapSize.x===2048,'中畫質保留 2048 陰影，不新增整場景 AO 通道');
  assert(post.bloom.strength<=.35&&post.bloom.threshold>=1.8,'光暈收斂，日照亮部保留建築材質');
  for(const [name,view]of [
    ['realism-mech-avenue',[-120,5,-90,0,.045]],
    ['realism-mech-waterfront',[-260,10,800,Math.PI/2,.02]],
    ['realism-mech-close',[-120,3,-145,Math.PI/2,.06]],
  ]){win.__cam.set(...view);W.followShadow(new win.__T.Vector3(...view.slice(0,3)));W.sun.shadow.needsUpdate=true;win.__step(3);await save(name,true);}
  const [x0,x1,z]=W.japanSites.arcade;
  win.__cam.set(x0-9,2.8,z,-Math.PI/2,.03);W.followShadow(new win.__T.Vector3(x0-9,2.8,z));W.sun.shadow.needsUpdate=true;win.__step(3);await save('realism-mech-arcade',true);
  win.__cam.set(x0+18,1.85,z+1,0,.08);W.followShadow(new win.__T.Vector3(x0+18,1.85,z+1));W.sun.shadow.needsUpdate=true;win.__step(3);await save('city-mech-storefront',true);
  assert(W.streetDetails.frontages===12&&W.streetDetails.triangles<9000,'本篇十二段街緣、店街單車與住宅植槽合併到原地標桶，新增幾何低於九千三角形');
  stats.streetsMain=W.streetDetails;
  const office=W.blds.find(b=>b.H>70&&b.cx>0);
  if(office){win.__cam.set(office.cx,4,office.z1+8,0,.25);W.followShadow(new win.__T.Vector3(office.cx,4,office.z1+8));W.sun.shadow.needsUpdate=true;win.__step(3);await save('realism-mech-office',true);}
  audit('main',W);
  await load('/game/mech/zero/index.html','?mute&god&ch=3&all&fps=0');renderer=win.__renderer;post={render:()=>win.__step(1)};win.document.querySelector('[data-q="1"]').click();win.__step(60);
  assert(win.__map.b.mats.landmarkPaint.normalMap===win.__map.b.mats.concrete.normalMap&&win.__map.b.mats.landmarkPaint.normalScale.x<=.12,'店屋外牆使用細微建材凹凸，沒有防滑金屬紋');
  for(const [name,p,yaw,pitch]of [
    ['realism-zero-street',[-43,0,-40.8],Math.PI/2,.11],
    ['realism-zero-motomachi',[-56,0,-1],Math.PI/2,.11],
    ['realism-zero-shrine',[-7.6,0,17],0,.08],
    ['city-zero-storefront',[-20,0,1],0,.09],
  ]){win.__G.player.reset(new win.__T.Vector3(...p),yaw);win.__G.player.pitch=pitch;win.__step(3);await save(name,true);}
  stats.streetsPrequel=win.__map.streetscape;
  audit('prequel',win.__world);
  await load('/game/mech/lastline/index.html','?mute&god&ch=1&all&fps=0');renderer=win.__renderer;post={render:()=>win.__step(1)};win.document.querySelector('[data-q="1"]').click();win.__step(60);
  assert(win.__map.b.mats.landmarkPaint.normalMap===win.__map.b.mats.concrete.normalMap&&win.__map.b.mats.landmarkPaint.normalScale.x<=.12,'港區店屋使用細微牆面凹凸，共用既有貼圖');
  for(const [name,p,yaw,pitch]of [
    ['realism-lastline-street',[-218,0,-240],Math.PI/2,.035],
    ['realism-lastline-promenade',[548,0,323],Math.atan2(92,77),.075],
    ['realism-lastline-coast',[625,0,475],Math.atan2(-180,-75),.07],
    ['city-lastline-storefront',[-198,0,-245],Math.PI,.09],
  ]){win.__G.player.reset(new win.__T.Vector3(...p),yaw);win.__G.player.pitch=pitch;win.__step(3);await save(name,true);}
  stats.streetsLastline=win.__map.streetscape;
  assert(win.__map.baseTriangles<130000&&win.__map.kitano.triangles<44000&&win.__map.meshes.length<=15,'原港區建築含汽車低於十三萬；北野另列預算，結構材質桶最多十五個');
  stats.harborTriangles=win.__map.totalTriangles;audit('lastline',win.__world);
  report.textContent=JSON.stringify({checks,stats,errors},null,2);state.textContent='三款建築光影通過';
}

async function carArt() {
  const checks=[],stats={};
  const carHits=(G,obj,profile)=>{
    const T=win.__T;
    const mesh=new T.Mesh(undefined,new T.MeshBasicMaterial({side:T.DoubleSide}));mesh.matrixAutoUpdate=false;mesh.matrixWorld.copy(obj.handle.mat);
    for(const [point,direction,label]of [[[0,2.2,0],[0,-1,0],'車頂'],[[profile.width/2+.45,profile.wheelRadius,profile.axles[1]],[-1,0,0],'輪胎']]){
      const origin=new T.Vector3(...point).applyMatrix4(obj.handle.mat),dir=new T.Vector3(...direction).transformDirection(obj.handle.mat),ray=new T.Raycaster(origin,dir,0,3);let expected=Infinity;
      for(const geometry of obj.handle.geometries){mesh.geometry=geometry;const h=ray.intersectObject(mesh,false)[0];if(h)expected=Math.min(expected,h.distance);}
      const hit=G.shotRay(origin,dir,3);
      assert(Number.isFinite(expected)&&(hit?.b.obj===obj||hit?.b.geometryHandle===obj.handle)&&Math.abs(hit.t-expected)<.0001,'玩家子彈命中新車實際'+label+'，而非舊覆蓋車模型');
    }
    mesh.material.dispose();
  };
  await load('/game/mech/index.html','?mute&free&quality=1&fps=0');renderer=win.__renderer;post=win.__post;
  const W=win.__world,T=win.__T;
  assert(W.carMeshes.length===3,'本篇三款日系車分成三個實例批次');
  assert(W.carProbeCaptures===1&&W.carEnvTarget.texture.name==='car-street-reflection','本篇所有汽車共用一次烘焙的街道與建築反射');
  assert(W.carEnvTarget.width<=384&&W.carEnvTarget.height<=512,'汽車反射使用 128 立方圖及低解析度 PMREM');
  assert(W.carMeshes.every(m=>m.material.isMeshPhysicalMaterial&&m.material.clearcoat===1&&m.material.envMap===W.carEnvTarget.texture&&!m.material.transmission),'汽車使用雙層烤漆，沿用三批次且不啟用透射額外通道');
  assert(W.trample.filter(o=>o.kind==='car').every(o=>o.mesh[0].geometry.attributes.instanceFinish.getX(o.i)===(o.burnt?0:1)),'金屬烤漆區分完整車與燒毀車，不把黑車誤當殘骸');
  assert(W.carMeshes.every(m=>m.geometry.attributes.carPart&&m.geometry.attributes.position.count/3<=750),'每款遠景汽車保留表面分類且不超過 750 三角形');
  for(let variant=0;variant<3;variant++) {
    const cars=W.trample.filter(o=>o.kind==='car'&&o.variant===variant&&!o.burnt&&Math.abs(o.x)<550&&Math.abs(o.z)<550);
    const c=cars.find(o=>{const paint=new T.Color();o.mesh[0].getColorAt(o.i,paint);return paint.r>.3;})||cars[0];
    assert(!!c,'車型 '+variant+' 在實際街道上有未燒毀車');
    const d=new T.Vector3(3.8,2.05,3.5).applyAxisAngle(new T.Vector3(0,1,0),c.ry);
    win.__cam.set(c.x+d.x,d.y,c.z+d.z,Math.atan2(d.x,d.z),-Math.atan2(d.y-.75,Math.hypot(d.x,d.z)));
    W.followShadow(new T.Vector3(c.x,0,c.z));W.sun.shadow.needsUpdate=true;win.__step(3);await save('cars-mech-'+variant,true);
  }
  const c=W.trample.find(o=>o.kind==='car'&&!o.down&&!o.burnt),matrix=new T.Matrix4();
  W.stomp(c.x,c.z,.1);c.mesh[0].getMatrixAt(c.i,matrix);
  assert(c.down===1&&matrix.elements.every(Number.isFinite),'新版汽車被機甲踩壓後仍正常變形');
  assert(c.mesh[0].geometry.attributes.instanceFinish.getX(c.i)===0,'踩壓後的殘骸不保留完整烤漆光澤');
  const carEnvironment=W.refreshCarEnvironment(new T.Vector3(0,1.25,-45),W.carMeshes.map(m=>m.material));
  assert(carEnvironment===W.carEnvTarget.texture&&W.carProbeCaptures===1,'重新取用汽車反射不新增烘焙或貼圖');
  const geometries=new Set();W.scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);});
  const cityTriangles=[...geometries].reduce((n,g)=>n+(g.index?.count||g.attributes.position.count)/3,0);
  assert(cityTriangles<1400000,'本篇城市與新車共用幾何資料仍低於 140 萬三角形');
  stats.main={cars:W.carMeshes.reduce((n,m)=>n+m.count,0),batches:W.carMeshes.length,triangles:W.carMeshes.map(m=>m.geometry.attributes.position.count/3),instancedCarTriangles:W.carMeshes.reduce((n,m)=>n+m.geometry.attributes.position.count/3*m.count,0),cityTriangles};checks.push(...result);
  await load('/game/mech/zero/index.html','?mute&god&ch=3&all&fps=0');renderer=win.__renderer;post={render:()=>win.__step(1)};win.__step(60);
  const M=win.__map,G=win.__G;
  assert(win.__world.carProbeCaptures===1&&M.meshes.filter(m=>m.material.userData.carSurface).every(m=>m.material.envMap===win.__world.carEnvTarget.texture),'前傳五個汽車表面共用一張街景反射');
  for(const [i,inspiration]of ['Toyota Prius','Honda Fit','Mazda CX-30'].entries()) {
    const car=M.cars.find(c=>!c.covered&&!c.burned&&c.profile.inspiration===inspiration);
    assert(!!car,inspiration+' 出現在前傳實際車輛配置');
    const d=new win.__T.Vector3(3.8,0,4.3).applyAxisAngle(new win.__T.Vector3(0,1,0),car.ry);
    G.player.reset(new win.__T.Vector3(car.x+d.x,car.y,car.z+d.z),Math.atan2(-d.x,-d.z));
    G.player.pitch=-.12;win.__step(3);await save('cars-zero-'+i,true);
  }
  const active=M.cars.filter(c=>!c.covered);
  assert(active.every(c=>c.triangles<=2200),'前傳每輛近景車不超過 2200 三角形');
  assert(active.filter(c=>!c.burned).length>active.filter(c=>c.burned&&c.y===0).length,'前傳街道保留更多看得清車型的完整車輛');
  const testObj=G.destruct.objs.find(o=>o.kind==='car'&&o.handle.geometries&&active.some(c=>!c.burned&&Math.hypot(o.pos.x-c.x,o.pos.z-c.z)<.1)),testCar=active.find(c=>Math.hypot(testObj.pos.x-c.x,testObj.pos.z-c.z)<.1),wrecks=G.destruct.wrecks.length;
  assert(testObj?.hp0===650,'前傳新車保留原有破壞登記');
  carHits(G,testObj,testCar.profile);
  const garage=active.find(c=>Math.hypot(c.x+81.8,c.z+69.6)<.1),garageBox=G.solid.list.find(b=>b.geometryHandle&&Math.hypot(b.geometryHandle.mat.elements[12]-garage.x,b.geometryHandle.mat.elements[14]-garage.z)<.1);
  assert(!!garageBox&&!garageBox.obj,'機庫外原有靜態汽車保留相同破壞設定');carHits(G,{handle:garageBox.geometryHandle},garage.profile);
  G.destruct.hit(testObj,400,testObj.pos,new win.__T.Vector3(0,1,0));
  assert(testObj.fire&&testObj.alive,'前傳新車受損先起火');
  G.destruct.hit(testObj,300,testObj.pos,new win.__T.Vector3(0,1,0));
  const oldBoxes=G.solid.list.filter(b=>b.obj===testObj);
  assert(!testObj.alive&&oldBoxes.length>0&&oldBoxes.every(b=>b.dead)&&G.destruct.wrecks.length===wrecks+1,'前傳新車爆炸後清除全部碰撞盒並生成一個殘骸');
  stats.prequel={cars:M.cars.map(c=>({covered:!!c.covered,burned:!!c.burned,model:c.profile?.inspiration,triangles:c.triangles})),meshes:M.meshes.length};checks.push(...result);
  await load('/game/mech/lastline/index.html','?mute&god&ch=1&all&fps=0');renderer=win.__renderer;post={render:()=>win.__step(1)};win.__step(60);
  const H=win.__map,car=H.cars[0];
  assert(win.__world.carProbeCaptures===1&&car.meshes.every(m=>m.material.envMap===win.__world.carEnvTarget.texture),'港區汽車共用一次烘焙的港務街景反射');
  win.__G.player.reset(new win.__T.Vector3(car.x+3.8,0,car.z+4.3),Math.atan2(-3.8,-4.3));win.__G.player.pitch=-.12;
  win.__step(3);await save('cars-lastline-fit',true);
  assert(H.cars.length===1&&car.profile.inspiration==='Honda Fit','港區原覆蓋車位置換成可辨識的日系掀背車');
  assert(H.totalTriangles===H.triangles+H.carTriangles&&H.baseTriangles<130000&&H.kitano.triangles<44000,'原港區含新汽車低於十三萬；北野另有四萬四預算');
  assert(car.meshes.length===5&&car.meshes.every(m=>!m.material.map&&!m.material.transparent),'車身、車窗與輪圈共用五個材質，不新增貼圖或透明排序');
  const obj=win.__G.destruct.objs.find(o=>o.kind==='car'&&Math.hypot(o.pos.x-car.x,o.pos.z-car.z)<.1);
  assert(obj?.hp0===650,'替換車輛保留既有耐久與破壞登記');
  carHits(win.__G,obj,car.profile);
  const D=win.__G.destruct,oldWrecks=D.wrecks.length;
  D.hit(obj,400,obj.pos,new win.__T.Vector3(0,1,0));assert(obj.fire&&obj.alive,'港區新車受損先起火');
  D.hit(obj,300,obj.pos,new win.__T.Vector3(0,1,0));
  assert(!obj.alive&&obj.box.dead&&car.meshes.every(m=>!m.parent.visible)&&D.wrecks.length===oldWrecks+1,'港區新車爆炸後隱藏五個部件、移除碰撞並生成一個殘骸');
  stats.lastline={triangles:H.totalTriangles,carTriangles:H.carTriangles,meshes:H.totalMeshes};checks.push(...result);
  assert(errors.length===0,'三款汽車沒有執行或材質編譯錯誤');report.textContent=JSON.stringify({checks,stats,errors},null,2);state.textContent='三款日系汽車通過';
}

async function missionPropsArt() {
  const checks=[],stats={};
  for(const [name,path,ch,ids]of [['zero','zero/',1,['radio','codes','smap']],['lastline','lastline/',3,['fuse']]]) {
    await load('/game/mech/'+path+'index.html','?mute&god&ch='+ch+'&all&fps=0');result=checks;
    const G=win.__G,T=win.__T,map=win.__map,W=win.__world;
    renderer=win.__renderer;post={render:()=>win.__step(1)};
    const view=async(it,label)=>{
      const at=it.pin||it.p,dx=it.p.x-at.x,dz=it.p.z-at.z;
      const side=Math.hypot(dx,dz)>.3?new T.Vector3(dx,0,dz).normalize():new T.Vector3(.35,0,-1).normalize();
      const p=at.clone().addScaledVector(side,1.8);p.y=win.__solid.floorAt(p.x,p.z,it.p.y+.5);
      G.player.reset(p,Math.atan2(at.x-p.x,at.z-p.z));G.player.pitch=Math.atan2(at.y-p.y-1.6,1.8);
      W.followShadow(p);W.sun.shadow.needsUpdate=true;win.__step(2);await save(label,true);
    };
    for(const id of ids){const it=map.items[id];assert(it?.h?.visible,id+' 可見實體');await view(it,'mission-'+name+'-'+id);}
    if(name==='lastline') {
      const h=map.operationProps.G3[0];assert(h.body.visible&&!h.installed,'配電箱待安裝外殼存在');
      await view(h,'mission-lastline-fuse-before');h.install();
      assert(h.body.visible&&h.installedPart.visible&&h.installed,'保險絲裝入後外殼保留與綠燈');
      await view(h,'mission-lastline-fuse-after');h.reset();
      await view(map.operationProps.C6[0],'mission-lastline-oxygen');
    }
    stats[name]={triangles:map.totalTriangles||map.meshes.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0),operationPoints:Object.values(map.operationProps||{}).flat().length};
    assert(errors.length===0,name+' 任務模型材質沒有錯誤');
  }
  report.textContent=JSON.stringify({checks,stats,errors},null,2);state.textContent='任務物件畫面通過';
}

async function kitanoArt() {
  const checks=[],stats={};
  for(const [name,path,query]of [['main','','?mute&free&x=-800&y=3&z=-230&fps=0'],['zero','zero/','?mute&god&ch=1&all&fps=0'],['lastline','lastline/','?mute&god&ch=1&all&fps=0']]) {
    await load('/game/mech/'+path+'index.html',query);result=checks;
    const W=win.__world||win.__game?.world,T=win.__T,K=name==='main'?W.kitano:win.__map.kitano;
    renderer=win.__renderer;post=name==='main'?win.__post:{render:()=>win.__step(1)};
    if(name!=='main')win.__G.vm.vScene.visible=false;
    assert(K?.landmarks.length>=4&&K.houses.length>=14,name+' 北野地標與沿坡洋館完整建立');
    if(name==='zero')assert(!W.blds.some(b=>b.x0<K.bounds.x1&&b.x1>K.bounds.x0&&b.z0<K.bounds.z1&&b.z1>K.bounds.z0),'前傳背景高樓不擋入北野坡道與洋館');
    const walk=K.routes.walk;assert(Math.hypot(walk.at(-1)[0]-walk[0][0],walk.at(-1)[2]-walk[0][2])>=270,name+' 北野步道長度至少270公尺');
    assert(K.triangles<44000,name+' 北野街區獨立幾何預算低於44000三角形');
    const eye=(p,target)=>{
      if(name==='main')win.__cam.set(p[0],p[1],p[2],Math.atan2(p[0]-target[0],p[2]-target[2]),-Math.atan2(p[1]-target[1],Math.hypot(p[0]-target[0],p[2]-target[2])));
      else {const G=win.__G;G.player.reset(new T.Vector3(p[0],p[1]-1.6,p[2]),Math.atan2(target[0]-p[0],target[2]-p[2]));const actual=G.player.eye;G.player.pitch=Math.atan2(target[1]-actual.y,Math.hypot(actual.x-target[0],actual.z-target[2]));}
      W.followShadow(new T.Vector3(...p));W.sun.shadow.needsUpdate=true;
    };
    const start=walk[0],next=walk[1];eye([start[0],start[1]+2,start[2]],[next[0],next[1]+2,next[2]]);win.__step(2);await save('kitano-'+name+'-entrance',true);
    const yaw=name==='zero'?Math.PI/2:Math.PI,co=Math.cos(yaw),si=Math.sin(yaw),origin=walk[0];
    const local=(u,y,v)=>[origin[0]+u*co+v*si,K.bounds.y0+y,origin[2]-u*si+v*co];
    for(const [id,u,v,target]of [['moegi',-43.5,65.2,[-32,12.4,75.8]],['kazamidori',-12,76,[-1,16.1,99.5]],['uroko',52,86.4,[43,17.5,100]],['autumn-vista',-2.8,276,[0,22.33,196]]]) {
      const p=local(u,0,v);p[1]=K.heightAt(p[0],p[2])+1.62;
      eye(p,local(...target));win.__step(2);await save('kitano-'+name+'-'+id,true);
    }
    if(name!=='main') {
      const G=win.__G,render=renderer.render.bind(renderer);renderer.render=()=>{};
      for(const [routeName,points]of Object.entries(K.routes)) {
        G.player.reset(new T.Vector3(...points[0]),0);
        for(const [x,y,z]of points.slice(1)) {
          let steps=0,limit=Math.ceil(Math.hypot(G.player.pos.x-x,G.player.pos.z-z)*30)+600;
          while(Math.hypot(G.player.pos.x-x,G.player.pos.z-z)>.18&&steps++<limit){G.player.yaw=Math.atan2(x-G.player.pos.x,z-G.player.pos.z);G.player.update(1/60,{mx:0,my:1,lookX:0,lookY:0,sprint:true});}
          assert(steps<limit&&Math.abs(G.player.pos.y-y)<.35,name+' 正式人物可走 '+routeName+' '+x.toFixed(1)+','+z.toFixed(1));
        }
      }
      renderer.render=render;
      assert(!W.kitano,name+' 步兵沒有重複生成本篇的北野街區');
    }
    let texture;
    W.scene.traverse(o=>{if(o.material?.map?.name==='kitano-fixed-signs')texture=o.material.map;});
    assert(texture?.image.width===512&&texture.image.height===256,name+' 北野日文路牌共用512×256圖集');
    const lawn=name==='main'?W.scene.getObjectByName('kitano-gardens'):win.__map.meshes.find(m=>m.material.name==='kitano-garden-grass');
    assert(lawn?.receiveShadow&&lawn.material.map?.image.width===512&&lawn.material.bumpMap===lawn.material.map,name+' 秋草接收陰影並僅共用一張512草圖與微凹凸');
    const litter=(name==='main'?W.autumnStreet:win.__map.autumn).meshes.find(m=>m.name==='kobe-autumn-litter').geometry.attributes.position;
    for(let i=0;i<litter.count;i+=6){const x=litter.getX(i),z=litter.getZ(i);if(x<K.bounds.x0||x>K.bounds.x1||z<K.bounds.z0||z>K.bounds.z1)continue;let lo=Infinity,hi=-Infinity;for(let k=0;k<6;k++){const y=litter.getY(i+k);lo=Math.min(lo,y);hi=Math.max(hi,y);}assertSilent(hi-lo<2,name+' 庭園落葉跳上洋館屋頂變成垂直薄片');}
    assert(true,name+' 庭園落葉沿坡面鋪設，沒有屋頂高度的垂直薄片');
    stats[name]={houses:K.houses.length,triangles:K.triangles,trees:K.treePoints.length,gardenPlants:K.planting.plants,treeTrianglesMax:K.treePoints.length*352,totalDistrictTrianglesMax:K.triangles+K.treePoints.length*352,routeLength:Math.hypot(walk.at(-1)[0]-walk[0][0],walk.at(-1)[2]-walk[0][2]),memory:renderer.info.memory};
    assert(errors.length===0,name+' 北野建築與植栽沒有渲染錯誤');
  }
  report.textContent=JSON.stringify({checks,stats,errors},null,2);state.textContent='三款秋景北野通過';
}


async function prequelBrightness() {
  const checks=[],stats={};
  await load('/game/mech/zero/index.html','?mute&god&ch=3&all&fps=0');result=checks;
  const W=win.__world,P=win.__post;
  renderer=win.__renderer;post=P;
  const lighting=(old)=>{
    renderer.toneMappingExposure=old?1:1.12;W.scene.environmentIntensity=old ? .72 : .84;
    W.hemi.intensity=old ? .65 : .90;W.hemi.color.setRGB(...(old?[.46,.52,.62]:[.56,.63,.72]));
    W.hemi.groundColor.setRGB(...(old?[.25,.23,.20]:[.34,.31,.27]));P.u.vignette.value=old ? .30 : .20;
  };
  const lightCount=W.scene.children.filter(o=>o.isLight).length;
  const K=win.__map.kitano,entrance=K.routes.walk[0],next=K.routes.walk[1];
  const views=[
    ['street',[-20,0,1],[-20,2,15]],
    ['hospital',[-52,0,10],[-46,1.5,23]],
    ['kitano',[entrance[0],entrance[1],entrance[2]],[next[0],next[1]+2,next[2]]],
  ];
  // 凍結遊戲時間，只移動實際相機，避免傳送玩家觸發巡邏兵、增援與新任務道具。
  const look=([,p,target])=>{
    const camera=P.world.camera;
    camera.position.set(...p);camera.position.y+=win.__G.player.eyeH;
    camera.lookAt(...target);camera.updateMatrixWorld();
    W.followShadow(camera.position);W.sun.shadow.needsUpdate=true;
  };
  // 首次看見各區時 WebGL 才會上傳物件。先巡過舊光照三景，再測同視角切換與重複巡回。
  lighting(true);
  for(const view of views){look(view);P.render(1);}
  const memory={...renderer.info.memory};
  const unchanged=m=>renderer.info.memory.geometries===m.geometries&&renderer.info.memory.textures===m.textures;
  for(let pass=1;pass<=2;pass++) {
    for(const view of views){
      const name=view[0];look(view);
      lighting(true);
      if(pass===1)await save('brightness-zero-'+name+'-before',true);else P.render(1);
      const before={...renderer.info.memory};
      lighting(false);
      if(pass===1)await save('brightness-zero-'+name+'-after',true);else P.render(1);
      assert(unchanged(before),name+' 第 '+pass+' 輪同視角亮度調整未增加幾何或貼圖');
    }
    assert(unchanged(memory),'暖機後第 '+pass+' 輪三區巡回無幾何或貼圖累積');
  }
  assert(W.scene.children.filter(o=>o.isLight).length===lightCount,'前傳亮度調整沒有新增光源');
  stats.prequel={exposure:renderer.toneMappingExposure,environment:W.scene.environmentIntensity,hemisphere:W.hemi.intensity,vignette:P.u.vignette.value,lights:lightCount,memory};
  await load('/game/mech/lastline/index.html','?mute&god&ch=1&all&fps=0');
  // 續作建圖時會套用港區自己的半球光。
  assert(win.__renderer.toneMappingExposure===1&&win.__world.scene.environmentIntensity===.7&&win.__world.hemi.intensity===.68&&win.__post.u.vignette.value===.3,'前傳專用亮度調整保留續作原照明 '+JSON.stringify({exposure:win.__renderer.toneMappingExposure,env:win.__world.scene.environmentIntensity,hemi:win.__world.hemi.intensity,vignette:win.__post.u.vignette.value}));
  assert(errors.length===0,'亮度調整沒有渲染錯誤');
  report.textContent=JSON.stringify({checks,stats,errors},null,2);state.textContent='前傳明暗對照通過';
}


async function scenicMusicCheck() {
  const checks=[],stats={};
  for(const [name,path]of [['main',''],['zero','zero/'],['lastline','lastline/']]) {
    await load('/game/mech/'+path+'index.html','?mute&god&ch=1&all&nobrief&fps=0');result=checks;
    const G=name==='main'?win.__game:win.__G,T=win.__T,W=win.__world||G.world,K=W.kitano||win.__map.kitano;
    renderer=name==='main'?G.post.renderer:win.__renderer;const render=renderer.render.bind(renderer);renderer.render=()=>{};
    if(name==='main'){G.launch(1);G.run(4);}else win.__step(60);
    const p=K.routes.walk.at(-2);G.player.pos.set(...p);G.player.vel.set(0,0,0);
    const step=n=>name==='main'?G.run(n/60):win.__step(n);
    step(660);assert(G.audio._musKey==='kitano',name+' 平靜北野使用秋日和聲配樂 '+JSON.stringify({key:G.audio._musKey,state:G.state,pos:G.player.pos.toArray(),bounds:K.bounds,field:W.battlefield,damage:G.combat?.damageFx,lock:G.combat?.lockAlert}));
    if(name==='main')G.combat.damageFx=1;else G.player.damage(1);
    step(1);assert(G.audio._musKey!=='kitano'&&G.audio._musKey.startsWith('battle'),name+' 受攻擊立即回到原章戰鬥配樂');
    step(120);assert(G.audio._musKey!=='kitano',name+' 停火兩秒不會立刻反覆切曲');
    step(660);assert(G.audio._musKey==='kitano',name+' 停火後恢復北野配樂');
    G.player.pos.x=0;G.player.pos.z=0;step(1);assert(G.audio._musKey!=='kitano',name+' 離開北野恢復章節曲目');
    if(name==='main'){G.toTitle();step(1);assert(G.audio._musKey==='title','本篇標題曲不受景觀切換覆寫');}
    renderer.render=render;stats[name]={key:G.audio._musKey,volume:G.audio._vol};
    assert(errors.length===0,name+' 配樂切換沒有執行錯誤');
  }
  report.textContent=JSON.stringify({checks,stats,errors},null,2);state.textContent='三款景觀配樂切換通過';
}

async function groundVehicles() {
  const checks=[],stats=[];
  for(const [campaign,id,ch,after] of [['zero','zero_patrol',2,'D1'],['zero','zero_kitano',3,'I2'],['lastline','lastline_manifest',1,'B5'],['lastline','lastline_channel',2,'D2C'],['lastline','lastline_shuttle',3,'F3']]) {
    await load('/game/mech/'+campaign+'/index.html',`?mute&god&ch=${ch}&all&fps=0`);result=checks;
    const G=win.__G,T=win.__T,O=G.ground;renderer=win.__renderer;post={render:()=>win.__step(1)};
    T.Clock.prototype.getDelta=()=>.05;const render=renderer.render.bind(renderer);renderer.render=()=>{};
    const step=n=>win.__step(n),key=(code,on)=>win.dispatchEvent(new win.KeyboardEvent(on?'keydown':'keyup',{code})),tap=code=>{key(code,true);step(1);key(code,false);step(1);};
    step(2);O.done.add(after);assert(O.accept(id),id+' 在主線里程碑後接受接駁');
    const v=O.vehicle;assert(v.model.profile.triangles<6500&&v.model.profile.drawCalls<=9,id+' 車模細節保持6500tri/9calls內');
    const beforeDone=[...O.done];let stages=0,driven=0,previous=null;
    while(O.story.current&&stages++<40) {
      const c=O.story.current,token=c.token;assert(c.point.every(Number.isFinite),token+' 有實際三維站點');
      if(c.kind==='drive') {
        if(!v.occupied){G.player.reset(v.pos.clone().add(new T.Vector3(-v.profile.width/2-.65,0,0)),v.yaw);tap('KeyE');if(!v.occupied){v.enter(G.player.pos);G.player.frozen=true;}}
        v.setMode('drive');let n=0;
        while(O.story.current?.token===token&&n++<14000){
          const at=O.story.current.point,dx=at[0]-v.pos.x,dz=at[2]-v.pos.z,L=Math.hypot(dx,dz),a=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(a-v.yaw),Math.cos(a-v.yaw));
          const reverse=Math.abs(delta)>1.7,goal=reverse?Math.atan2(Math.sin(a+Math.PI-v.yaw),Math.cos(a+Math.PI-v.yaw)):delta;win.__botCtl={my:reverse?-.75:Math.abs(goal)>.4?.45:.75,mx:(reverse?1:-1)*Math.max(-1,Math.min(1,goal*2.4)),lookX:0,lookY:0};
          const old=v.pos.clone();step(1);driven+=old.distanceTo(v.pos);assertSilent(G.enemies.filter(e=>!e.dead).length<=24,id+' 活動人物上限');
          if(v.lastBlock&&n>100)throw Error(token+' 行車受阻 '+JSON.stringify({pos:v.pos.toArray(),yaw:v.yaw,target:at,block:v.lastBlock,delta,L}));
        }
        win.__botCtl={};assert(n<14000,token+' 使用真正駕駛控制、轉彎與碰撞抵達'+(n>=14000?' '+JSON.stringify({pos:v.pos.toArray(),yaw:v.yaw,speed:v.speed,occupied:v.occupied,current:O.story.current,flow:win.__flow,dead:G.player.dead}):''));
        v.setMode('gun');step(80);assert(O.leave(),token+' 停車後安全下車');
      } else {
        if(v.occupied){v.speed=0;O.leave();}
        if(c.walkRoute){for(const [x,y,z]of c.walkRoute){let n=0;while(Math.hypot(G.player.pos.x-x,G.player.pos.z-z)>.2&&n++<2500){G.player.yaw=Math.atan2(x-G.player.pos.x,z-G.player.pos.z);G.player.update(1/60,{mx:0,my:1,lookX:0,lookY:0,sprint:true});}assert(n<2500&&Math.abs(G.player.pos.y-y)<.45,token+' 北野使用正式步行坡道');}}
        else G.player.reset(new T.Vector3(...c.point),0);
        step(3);
        assert(O.props.length>0&&O.props.some(m=>m.geometry.attributes.position.count>50),token+' E 站點有設備／物資實體');
        if(!previous){G.player.reset(new T.Vector3(c.point[0]+3,c.point[1],c.point[2]+4),Math.atan2(-3,-4));G.player.pitch=-.12;renderer.render=render;step(1);await save('vehicle-'+id+'-operation',true);renderer.render=()=>{};G.player.reset(new T.Vector3(...c.point),0);step(2);}
        if(c.kind==='clear') {for(let i=0;i<80&&!O.guards.get(token)?.some(r=>r.actor);i++)step(1);const guards=O.guards.get(token);assert(guards?.length===4,token+' 四名守軍預先巡邏');for(const r of guards){r.data.dead=true;if(r.actor)r.actor.damage(10000,new T.Vector3(0,0,1),'head',G.player.pos);}step(3);}
        else {key('KeyE',true);let n=0;while(O.story.current?.token===token&&n++<1400){G.player.hurtT=99;step(1);}key('KeyE',false);assert(n<1400,token+' 下車操作／守點完成');}
      }
      if(!previous){renderer.render=render;G.player.frozen=false;G.player.reset(v.pos.clone().add(new T.Vector3(6,0,7)),Math.atan2(-6,-7));G.player.pitch=-.03;win.__step(1);await save('vehicle-'+id+'-front',true);renderer.render=()=>{};previous=true;}
    }
    assert(stages<40&&O.story.completed.has(id),id+' 完整支線完成');
    assert(beforeDone.every(d=>O.done.has(d))&&O.done.size===beforeDone.length,id+' 支線不代替主線任務');
    assert(!G.player.frozen&&!v.occupied,id+' 結束接駁返回徒步');
    assert(driven>200,id+' 實際駕駛超過200公尺');
    stats.push({id,driven:Math.round(driven),stages,model:v.model.profile,guardRecords:[...O.sidePatrols.values()].reduce((n,p)=>n+p.records.length,0)});
    const saved=O.snapshot();assert(O.restore(saved),id+' 完成支線保存／還原，不重發獎勵');
    assert(O.vehicle?.hp===saved.vehicle.hp&&O.vehicle.ammo===saved.vehicle.ammo&&!O.occupied,id+' 已完成的停放車保留耐久與彈藥');
    assert(O.story.completed.has(id)&&!O.story.current,id+' 完成紀錄保留');
    renderer.render=render;assert(errors.length===0,id+' 無程式／渲染錯誤');
  }
  report.textContent=JSON.stringify({checks,stats,errors},null,2);state.textContent='五段武裝載具支線通過';
}

async function groundEdges() {
  const checks=[];await load('/game/mech/zero/index.html','?mute&ch=2&all&fps=0');result=checks;
  const G=win.__G,O=G.ground,T=win.__T;renderer=win.__renderer;post={render:()=>win.__step(1)};
  const render=renderer.render.bind(renderer);renderer.render=()=>{};T.Clock.prototype.getDelta=()=>.05;O.done.add('D1');win.dispatchEvent(new win.KeyboardEvent('keydown',{code:'KeyK'}));win.__step(1);win.dispatchEvent(new win.KeyboardEvent('keyup',{code:'KeyK'}));assert(!O.menu.hidden,'K 打開接駁選單並暫停');O.menu.querySelector('[data-mission=zero_patrol]').click();win.__step(1);assert(O.menu.hidden&&O.story.current?.missionId==='zero_patrol','實際選單接受支線後回到遊戲');
  const v=O.vehicle;G.player.reset(v.pos.clone().add(new T.Vector3(-1.7,0,0)),v.yaw);v.enter(G.player.pos);G.player.frozen=true;win.__step(1);
  const key=(code,on)=>win.dispatchEvent(new win.KeyboardEvent(on?'keydown':'keyup',{code}));key('KeyN',true);win.__step(1);key('KeyN',false);assert(!G.scout.active,'坐在車內不會同時操控無人機');
  const hp=v.hp;G.bolt(v.pos.clone().add(new T.Vector3(0,1,8)),new T.Vector3(0,0,-1),180,30,null);win.__step(4);assert(v.hp<hp,'敵方實際子彈打到車身會扣耐久');
  v.setMode('gun');v.viewYaw=v.yaw;v.viewPitch=.05;win.__step(2);key('M0',true);win.__step(12);key('M0',false);assert(v.ammo<v.profile.ammo&&G.stats.shots>0,'停車機槍實際開火、扣彈、射擊回饋');
  const saved=O.snapshot();O.restore(saved);assert(O.vehicle.hp===saved.vehicle.hp&&O.vehicle.ammo===saved.vehicle.ammo&&!O.occupied&&!G.player.frozen,'中途還原保留耐久彈藥，車先停妥並返回徒步');
  const cv=O.vehicle;G.player.reset(cv.pos.clone().add(new T.Vector3(-1.7,0,0)),cv.yaw);cv.enter(G.player.pos);G.player.frozen=true;O.damage(10000);assert(!O.occupied&&!G.player.frozen&&!O.story.current&&!G.player.dead,'車毀立即返回安全徒步視角，主線仍可走');
  O.restore({...saved,vehicle:null});assert(!O.story.current&&!O.vehicle,'缺車存檔不會復活滿彈載人車');
  O.restore(saved);key('KeyJ',true);win.__step(1);key('KeyJ',false);assert(O.reader.isOpen&&win.document.querySelector('#pause').style.display==='flex','史實閱讀暫停遊戲');const at=G.t;win.__step(100);assert(G.t===at,'閱讀期間敵人與物理時間停止');
  const article=O.reader.article;assert(article.textContent.includes('一八六八')&&article.querySelector('a').href.startsWith('https://www.city.kobe.lg.jp/'),'史實卡實際显示核對日期與官方來源');O.reader.close();win.__step(2);
  O.story.active=null;O.accept('zero_patrol');const moving=O.vehicle;G.player.reset(moving.pos.clone().add(new T.Vector3(-1.7,0,0)),0);moving.enter(G.player.pos);G.player.frozen=true;moving.speed=3;O.reset();assert(!G.player.frozen&&!O.vehicle,'奔馳中重開也能恢復步兵，沒有凍結軟鎖');
  O.accept('zero_patrol');const photo=O.vehicle;G.player.reset(photo.pos.clone().add(new T.Vector3(-1.7,0,0)),photo.yaw);photo.enter(G.player.pos);G.player.frozen=true;renderer.render=render;win.__step(1);await save('vehicle-patrol-driving');photo.setMode('gun');win.__step(1);await save('vehicle-patrol-gun');O.leave(true);assert(errors.length===0,'載具邊界無程式錯誤');report.textContent=JSON.stringify({checks,errors},null,2);state.textContent='載具傷害與存檔通過';
}

async function historyReaderCheck() {
  const checks=[];
  for(const [name,path]of [['main',''],['zero','zero/'],['lastline','lastline/']]){
    await load('/game/mech/'+path+'index.html','?mute&god&ch=1&all&nobrief&fps=0');result=checks;
    const G=name==='main'?win.__game:win.__G,R=name==='main'?win.__history:G.ground.reader;
    renderer=name==='main'?G.post.renderer:win.__renderer;const render=renderer.render.bind(renderer);renderer.render=()=>{};
    const step=n=>name==='main'?G.run(n/60):win.__step(n);
    if(name==='main'){G.launch(1);step(240);}else step(4);
    win.dispatchEvent(new win.KeyboardEvent('keydown',{code:'KeyJ'}));step(1);win.dispatchEvent(new win.KeyboardEvent('keyup',{code:'KeyJ'}));
    assert(R.isOpen&&win.document.querySelector('#pause').style.display==='flex',name+' J 開啟史實，暫停戰鬥');
    const p=G.player.pos.clone(),at=G.t;step(100);assert(G.player.pos.equals(p)&&(name==='main'||G.t===at),name+' 閱讀期間人物與物理停止');
    for(const [id,b]of R.buttons){b.click();assert(R.selected===id&&R.article.querySelector('a')?.href.startsWith('https://')&&R.article.textContent.includes('官方資料'),name+' '+id+' 正確文章與官方來源');}
    assert(R.read.size===8,name+' 八張史實卡閱讀紀錄');const saved=R.snapshot();assert(R.restore(JSON.parse(JSON.stringify(saved)))&&R.read.size===8,name+' 閱讀存檔可還原');
    R.closeButton.dispatchEvent(new win.KeyboardEvent('keydown',{code:'Escape',bubbles:true}));step(1);assert(!R.isOpen&&win.document.querySelector('#pause').style.display==='none',name+' Esc 關閉史實並恢復遊戲');
    if(name==='main'){
      const plaques=G.world.scene.getObjectByName('kobe-history-plaques');assert(plaques?.visible,'本篇北野有實體史實牌');G.launch(4);assert(!plaques.visible,'切換山區場地不留下城市史實牌');G.launch(1);assert(plaques.visible,'回城市恢復史實牌');
    }else{
      for(const it of G.ground.historyPlaques.items){
        G.player.reset(new win.__T.Vector3(...it.base),0);step(2);G.hud.prompt='';
        win.dispatchEvent(new win.KeyboardEvent('keydown',{code:'KeyE'}));step(1);win.dispatchEvent(new win.KeyboardEvent('keyup',{code:'KeyE'}));
        assert(R.isOpen&&R.selected===it.id,name+' '+it.id+' 實體牌 E 打開對應歷史');R.close();step(2);
      }
      G.ground.reader.open('moegi');renderer.render=render;win.__step(1);renderer.render=()=>{};
    }
    renderer.render=render;assert(errors.length===0,name+' 史實閱讀沒有執行錯誤');
  }
  report.textContent=JSON.stringify({checks,errors},null,2);state.textContent='三款史實圖鑑通過';
}

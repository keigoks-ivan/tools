import * as THREE from 'three';
import { PropBatch } from './front-scenery.mjs';

export const CODA_START = { x: 0, z: -66, yaw: 0 };
export const CODA_STOPS = [
  { step: 'archive', x: 0, z: -30, height: 0, radius: 13, name: '查閱停火交接站', action: '讀取交接紀錄' },
  { step: 'relay', x: 0, z: 88, height: 31, radius: 18, name: '飛抵上空中繼天線', action: '接收待處理訊號' },
  { step: 'backup', x: 0, z: 160, height: 0, radius: 13, name: '降落到備援中繼台', action: '切換港務醫療線' },
];
export const CODA_BYPASS = [
  { ...CODA_STOPS[2], step: 'isolate', name: '降落到受損的備援中繼台', action: '拉開手動斷電扳桿' },
  { step: 'bypass', x: 0, z: 196, height: 0, radius: 12, name: '前往路邊維修箱', action: '接通港務醫療旁路' },
];
// 航標沿 120 m 街廓的開放路口佈設，沿線腳下仍可降落回復能量。
export const CODA_CHASE = [
  { name: '東區樓谷', x: 120, z: 120, height: 40, radius: 22,
    line: '他們沿著港務頻道追蹤你。飛過第一座航標，我能讓攔截機暫時失去導引。',
    patrol: [['grunt', 120, 251, 68], ['grunt', 120, 5, 46]] },
  { name: '港務高塔', x: 120, z: 360, height: 85, radius: 23,
    line: '灰翅從塔頂下來了。爬升到高層天線，別和它留在街道裡。',
    patrol: [['ace', 0, 360, 118], ['grunt', 120, 380, 67]] },
  { name: '西側港道', x: -120, z: 360, height: 37, radius: 21,
    line: '最後一組訊號在西側。從樓頂降下去，讓我看清楚是誰下的命令。',
    patrol: [['grunt', -120, 246, 46], ['grunt', -120, 376, 91]] },
];

const cabinetOffset = (stop) => stop.step === 'bypass' ? -10 : 10;

export function codaStationPoint(stop, world) {
  const x = stop.x + cabinetOffset(stop), z = stop.z;
  return new THREE.Vector3(x, world.height(x, z) + (stop.height ? 24.5 : stop.step === 'bypass' ? 2.85 : 2.4), z);
}

export const CODA_ARCHIVE = [['交接站', '市區停火，港區列為已清空。登記待撤：零人。'], ['白鷺', '天線還收到兩組短訊號。飛上去聽一下。']];
export const CODA_SCENES = {
  intercept: { title: '訊號遭截', lines: [['米拉', '港務醫療線呼叫。兩輛醫療車，還有六十──'], ['聯邦指揮部', '回報封存。攔截隊，帶蒼焰回來。']] },
  boss: { title: '封港指揮機・夜鷺', lines: [['白鷺', '那是聯邦的識別碼……不是獵犬。'], ['夜鷺', '蒼焰，立即降落。港區沒有活人。']] },
  reveal: { title: '隼留下的線路', lines: [['米拉', '兩輛醫療車，六十四人。我一個個點過了。'], ['白鷺', '兩份命令的簽章一樣。攔截我們的人，也下令封港。']] },
};

export function codaApproach(stop, player, ground) {
  const p = player.pos, distance = Math.hypot(p.x - stop.x, p.z - stop.z);
  const near = distance <= stop.radius && (stop.height ? Math.abs(p.y - ground - stop.height) <= 10 : player.grounded && Math.abs(p.y - ground) <= 4);
  return { distance, near };
}

// 尾聲道具只建一次；維修箱和斷電扳桿沿用同一組幾何與材質。
export function codaStations(scene, world) {
  const root = new THREE.Group(), cube = new THREE.BoxGeometry(), lamp = new THREE.SphereGeometry(1, 8, 6);
  const frame = new THREE.MeshStandardMaterial({ color: 0x303f44, metalness: .68, roughness: .49 });
  const shell = new THREE.MeshStandardMaterial({ color: 0x6d7471, metalness: .4, roughness: .58 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x182226, metalness: .3, roughness: .7 });
  const glow = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const amber = glow(0xff9c40), cold = glow(0x76eeff), dark = glow(0x9d3830);
  const ring = new THREE.RingGeometry(.94, 1, 44).rotateX(-Math.PI / 2);
  const marker = new THREE.MeshBasicMaterial({ color: 0x8ef3ff, transparent: true, opacity: .74, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  // 轉播塔在街角，中心的航道保持淨空。三座塔合併繪製，活動航標共用原本的環形網格。
  const towerMat=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.4,roughness:.53,normalMap:world.A?.wearN??null,normalScale:new THREE.Vector2(.21,.21)});
  const towers = new PropBatch({mast:towerMat});
  const dish=new THREE.LatheGeometry([new THREE.Vector2(.04,.02),new THREE.Vector2(1,.13),new THREE.Vector2(2,.42),
    new THREE.Vector2(3.4,1.17),new THREE.Vector2(3.45,.98),new THREE.Vector2(2,.21),new THREE.Vector2(1,-.15),new THREE.Vector2(.04,-.21)],24);
  const rim=new THREE.TorusGeometry(3.4,.12,5,24).rotateX(Math.PI/2);
  const mast = (x,y,z,w,h,d,tint,rz=0,rx=0) => towers.box('mast',x,y,z,w,h,d,rx,0,rz,tint);
  for (const stop of CODA_CHASE) {
    const x=stop.x+Math.sign(stop.x)*12, z=stop.z-11, base=world.height(x,z), h=stop.height-9;
    const steel=0x657782, light=0xe0e7df, safety=0xe05b26;
    mast(x,base+.39,z,6.6,.78,6.6,0x41494b);
    mast(x,base+2.05,z,5.64,3.1,5.64,steel);
    mast(x,base+3.68,z,6,.44,6,light);
    const r=y=>2.34-y/h;
    for(const side of [-1,1]){
      mast(x+side*1.6,base+h+2.6,z,.25,6,.28,light);
      mast(x+side*1.6,base+h+5.4,z,.44,.68,.44,safety);
      mast(x,base+2,z+side*2.82,3.7,1.85,.13,0x27373d);
      for(const t of [-1,1]){
        mast(x+side*r(h/2),base+h/2,z+t*r(h/2),.45,h,.45,steel,side/h,-t/h);
        mast(x+side*2.68,base+h-.18,z+t*2.26,.16,1.54,.16,light);
      }
      mast(x,base+h+.48,z+side*2.26,5.62,.18,.18,light);
      mast(x+side*2.68,base+h+.48,z,.18,.18,4.5,light);
    }
    // 四面錐形桁架沿塔身收束。斜撐端點跟著立柱，不會從側面看成懸空的橫桿。
    const spans=Math.ceil((h-5)/4.8), rise=(h-5)/spans;
    for(let i=0;i<spans;i++){
      const y=3.92+(i+.5)*rise,u=r(y),angle=(i%2?-1:1)*Math.atan2(2*u,rise);
      const length=Math.hypot(2*u,rise), tint=i%4<2?safety:light;
      for(const side of [-1,1]){
        mast(x,base+y,z+side*u,.21,length,.26,tint,angle,-side/h);
        mast(x+side*u,base+y,z,.26,length,.21,tint,side/h,angle);
      }
    }
    mast(x,base+h-1,z,6.8,1,5.3,safety);
    mast(x,base+h-.35,z,6.94,.32,5.42,steel);
    mast(x,base+h+1.25,z-1.32,1.18,3.44,1.21,steel);
    const tilt=-.85, originY=base+h+2.86,originZ=z-2.08;
    const dishPart=(g,u,v,tint)=>towers.add('mast',g,x,originY+Math.cos(tilt)*u,originZ+Math.sin(tilt)*u,v,v,v,tilt,0,0,tint);
    dishPart(dish,0,1,light);dishPart(rim,1.13,1,steel);
    for(const side of [-1,1])mast(x+side*1.13,originY+1.28,originZ-1.48,.14,3.11,.14,steel,side*.81,tilt);
    mast(x,originY+2.02,originZ-2.32,.72,.76,.72,safety,0,tilt);
  }
  towers.finish(root);dish.dispose();rim.dispose();
  // 航道只留薄環與四組外側刻度，避免面向逆光時堵住追擊目標。
  const guideGeometry=new THREE.RingGeometry(.976,1,64).rotateX(-Math.PI/2);
  const guideRing=new THREE.Mesh(guideGeometry,marker);
  const ticks=new THREE.InstancedMesh(new THREE.RingGeometry(1.027,1.057,10,1,0,.48).rotateX(-Math.PI/2),marker,4);
  const pivot=new THREE.Matrix4();
  for(let i=0;i<4;i++)ticks.setMatrixAt(i,pivot.makeRotationY(Math.PI*i/2-.24));
  ticks.userData.noAO=true;guideRing.add(ticks);
  root.add(guideRing);
  guideRing.visible=false;guideRing.userData.noAO=true;
  const part = (group, mat, x, y, z, w, h, d, geo = cube) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.scale.set(w, h, d); group.add(m); return m;
  };
  const stations = [...CODA_STOPS, CODA_BYPASS[1]].map((o) => {
    const g = new THREE.Group(), p = new THREE.Vector3(o.x, world.height(o.x, o.z), o.z);
    g.name = `harbor-coda-${o.step}`;
    g.position.copy(p); root.add(g);
    const x = cabinetOffset(o), baseY = world.height(o.x + x, o.z) - p.y;
    let housing, broken = null, antenna = null, disconnect = null, light;
    if (o.step === 'bypass') {
      part(g, frame, x, baseY + .18, 0, 4.2, .36, 2.9);
      housing = part(g, shell, x, baseY + 1.88, 0, 3.4, 3.08, 1.9);
      part(g, frame, x, baseY + 3.53, 0, 3.65, .22, 2.1);
      part(g, trim, x + 1.72, baseY + 2.25, 0, .14, 1.7, 1.52);
      part(g, amber, x + 1.82, baseY + 1.76, 0, .12, .17, 1.04);
      light = part(g, dark, x + 1.84, baseY + 2.85, 0, .2, .23, .36, lamp);
    } else {
      part(g, frame, x, baseY + .34, 0, 7.3, .68, 4.7);
      housing = part(g, shell, x, baseY + 2.4, 0, 6.1, 3.5, 3.4);
      part(g, frame, x, baseY + 4.23, 0, 6.5, .36, 3.8);
      part(g, trim, x - 3.1, baseY + 2.85, -.15, .14, 1.23, 2.5);
      part(g, frame, x - 3.2, baseY + 1.7, 1.05, .21, .16, .72);
      light = part(g, dark, x - 3.25, baseY + (o.height ? 24.5 : 3.08), 0, .3, .26, .43, lamp);
    }
    if (o.height) {
      for (const dx of [-1.6, 1.6]) part(g, frame, x + dx, baseY + 14, 0, .34, 20, .34);
      for (const y of [9, 15, 21, 23.5]) part(g, shell, x, baseY + y, 0, 3.6, .3, .33);
      part(g, trim, x, baseY + 24.5, 0, 3.9, 1.3, 2.1);
    } else if (o.step === 'backup') {
      antenna = new THREE.Group(); antenna.position.set(x + 1.6, baseY + 4.1, 0); g.add(antenna);
      part(antenna, frame, 0, 1, 0, .27, 2, .27);
      part(antenna, shell, 0, 2.1, 0, 2.2, .28, .24);
      broken = new THREE.Group(); g.add(broken);
      part(broken, frame, x - 3.1, baseY + 1.91, -.73, .25, 1.46, 1.2);
      part(broken, shell, x - 3.65, baseY + 1.9, -.35, .15, 1.45, .92).rotation.y = -.69;
      disconnect = part(broken, amber, x - 3.31, baseY + 1.85, -.87, .15, .68, .23);
    }
    const zone = part(g, marker, 0, o.height || .28, 0, o.radius * .65, 1, o.radius * .65, ring);
    zone.userData.noAO = true;
    return { g, housing, antenna, broken, disconnect, light, zone };
  });
  let index = -1, guide = false, damaged = false;
  function refresh() {
    const backup = stations[2];
    backup.housing.material = damaged ? trim : shell;
    backup.broken.visible = damaged;
    backup.antenna.rotation.z = damaged ? -.95 : 0;
    backup.disconnect.rotation.x = index > 2 ? .55 : -.55;
    stations[3].g.visible = damaged;
    stations.forEach(({ light, zone }, i) => {
      light.material = i === 2 && damaged ? dark : i === index ? amber : i < index && i !== 1 ? cold : dark;
      zone.visible = guide && i === index;
    });
  }
  refresh();
  root.visible = false; scene.add(root);
  return {
    hide() { root.visible = guideRing.visible = false; },
    track(stop,player) {
      guideRing.visible = !!stop;
      if (!stop) return;
      guideRing.position.set(stop.x,world.height(stop.x,stop.z)+stop.height,stop.z);
      guideRing.scale.setScalar(stop.radius);
      guideRing.rotation.set(Math.PI/2,Math.atan2(player.pos.x-stop.x,player.pos.z-stop.z),0,'YXZ');
    },
    show(step, withGuide = true) {
      index = step; guide = withGuide;
      guideRing.visible = false; root.visible = true; refresh();
    },
    setBackupDamaged(value) { damaged = !!value; refresh(); },
  };
}

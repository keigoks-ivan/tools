import * as THREE from 'three';

// 以 70° 座艙鏡頭的設計稿座標排版，原點在上緣正中。兩側向駕駛員包覆，
// 用逆深度插值，讓玻璃、框與絲印在同一斜面。z 是往駕駛員方向的浮雕高度。
const focal = 405 / Math.tan(35 * Math.PI / 180);
function point([x, y, z]) {
  const d = 1 / (0.91 + Math.max(305, Math.abs(x)) * 0.00058 + z * 0.002);
  return [x * d / focal, (405 - y) * d / focal, -d];
}

function batch() {
  const pos = [], color = [], uv = [], c = new THREE.Color();
  function vertex(p, tint) {
    pos.push(...point(p));
    c.setHex(tint).multiplyScalar(p[3] ?? 1);
    color.push(c.r, c.g, c.b);
    uv.push(p[4] ?? p[0] / 240, p[5] ?? p[1] / 240);
  }
  function face(tint, a, b, c, d) {
    // 左右鏡像時也讓法線朝內
    if ((b[0]-a[0])*(c[1]-a[1]) > (b[1]-a[1])*(c[0]-a[0])) [a,c] = [c,a];
    vertex(a,tint); vertex(b,tint); vertex(c,tint);
    if (d) { vertex(a,tint); vertex(c,tint); vertex(d,tint); }
  }
  function build(parent, material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, material);
    parent.add(m);
    return m;
  }
  return { face, build };
}

const seal = 0x0e1218, recess = 0x05080c, carbon = 0x242b34, steel = 0x586573, edge = 0x98a5ae;
const trims = [
  { paint: 0x45596e, trim: 0xe6772b, light: 0x65dfff, crest: [[0,26],[226,26],[375,43],[492,88],[604,206],[679,397]] },
  { paint: 0xb7d0cb, trim: 0x299b99, light: 0x53ffdd, crest: [[0,18],[167,19],[289,27],[373,41],[451,65],[525,106],[601,180],[676,378]] },
  { paint: 0x494a50, trim: 0xca9e59, light: 0xffc373, crest: [[0,42],[158,42],[198,24],[341,24],[388,55],[510,75],[602,201],[686,416]] },
];

// 只有跨過版面分界才重建三組靜態幾何。觸控時讓出右下操作區，手機兩頁都收在左上。
export function buildCockpitShell(cab) {
  const grunge = cab.M.frame.roughnessMap;
  const metal = new THREE.MeshStandardMaterial({
    vertexColors:true, color:new THREE.Color().setScalar(1.79), map:grunge,
    roughness:.67, metalness:.32, roughnessMap:grunge, bumpMap:grunge, bumpScale:.00048,
  });
  const leds = new THREE.MeshBasicMaterial({vertexColors:true});
  const group = new THREE.Group();
  const finish = trims[cab.ikaruga ? 2 : cab.falcon ? 1 : 0];
  cab.holoRoot.add(group);
  let mode, ratio;
  const active = new Set();
  function fit(aspect, height, touch) {
    const next = !touch ? 'full' : height < 700 ? 'compact' : 'tablet';
    const scale = aspect < 1.5 ? .75 : aspect > 2 ? 1.2 : 1;
    if (next === mode && scale === ratio) return;
    mode = next; ratio = scale;
    for (const m of group.children) m.geometry.dispose();
    group.clear();
    active.clear();
    const { body, marks, lamps } = model(cab, active, mode, ratio, finish);
    body.build(group, metal);
    marks.build(group, cab.M.label);
    lamps.build(group, leds);
    for (const h of cab.holos) h.mesh.parent.visible = active.has(h.k);
    cab.screenT = 0;
  }
  return { leds, fit, active, light: finish.light };
}

function model(cab, active, mode, ratio, finish) {
  const compact = mode === 'compact', full = mode === 'full';
  const { paint, trim, light, crest } = finish;
  const body = batch(), lamps = batch(), marks = batch(), face = body.face;

  // 沿折線掃出一組相連的斷面。每一層依序給寬度、高度、顏色及槽底遮蔽。
  function rail(path, profile, target = body) {
    let prev;
    for (let i = 0; i < path.length; i++) {
      const [x,y,z] = path[i], a = path[i-1] || path[i], b = path[i+1] || path[i];
      const dx = b[0]-a[0], dy = b[1]-a[1], len = Math.hypot(dx,dy);
      const line = profile.map(([w,h,,ao]) => [x + w*dy/len, y - w*dx/len, z+h, ao]);
      if (i) for (let j = 1; j < line.length; j++) {
        target.face(profile[j][2], prev[j-1], prev[j], line[j], line[j-1]);
      }
      prev = line;
    }
  }

  function rim(a,b,tint) {
    for (let i=0, j=a.length-1; i<a.length; j=i++) face(tint,a[j],a[i],b[i],b[j]);
  }
  function fill(outline,tint) {
    for (let i=2; i<outline.length; i++) face(tint,outline[0],outline[i-1],outline[i]);
  }
  function box(x,y,z,w,h,tint,bevel=2,cut=4,tilt=0) {
    // 切角機箱，外緣與槽底明暗分層
    function ring(inset, depth, ao) {
      const a=w/2-inset, b=h/2-inset, k=Math.min(cut,a,b);
      return [[-a+k,-b],[a-k,-b],[a,-b+k],[a,b-k],[a-k,b],[-a+k,b],[-a,b-k],[-a,-b+k]]
        .map(([u,v])=>[x+u,y+v+u*tilt,z+depth,ao*(1-v/h*.34)]);
    }
    const top=ring(0,0,1);
    if (bevel) {
      const mid=ring(-bevel,-bevel*.6,.65);
      rim(mid,top,tint); rim(ring(-bevel*2,-bevel*2,.18),mid,carbon);
    }
    fill(top,tint);
  }
  function strip(x,y,z,w,h,tint,tilt=0,target=body) {
    const v=w*tilt;
    target.face(tint,[x,y,z],[x+w,y+v,z],[x+w,y+v+h,z,.65],[x,y+h,z,.65]);
  }
  function legend(name,x,y,z,h,tilt=0) {
    const {rect,W,H}=cab.labels, [u,v,w,b]=rect[name], a=h*w/b/2;
    const corner=(s,t)=>[x+s*a,y+t*h/2+s*a*tilt,z,1,(u+(s+1)*w/2)/W,1-(v+(t+1)*b/2)/H];
    marks.face(0xffffff,corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1));
  }
  function stud(x,y,z,r=4) {
    const ring=(radius,d,ao)=>Array.from({length:8},(_,i)=>{
      const a=i*Math.PI/4+.39;
      return [x+radius*Math.cos(a),y+radius*Math.sin(a),z+d,ao*(1-.32*Math.sin(a))];
    });
    const seat=ring(r*.72,.2,.35), head=ring(r*.55,1.2,1);
    rim(ring(r,0,.65),seat,recess); rim(seat,head,edge); fill(head,steel);
    strip(x-r*.32,y-r*.2,z+1.5,r*.64,r*.28,seal,.25);
  }

  function dial(x,y,z) {
    const ring=(r,h,n=32)=>Array.from({length:n},(_,j)=>{
      const t=j*2*Math.PI/n;
      return [x+r*Math.cos(t),y+r*Math.sin(t),z+h,1-.48*Math.sin(t)];
    });
    const base=ring(25,1), grip=ring(19,6), lid=ring(16,12);
    rim(base,grip,seal); rim(grip,lid,steel); fill(lid,carbon);
    for(let j=0;j<32;j+=2) face(seal,grip[j],grip[j+1],lid[j+1],lid[j]);
    const a=ring(29,1), b=ring(26,1);
    for(let j=2;j<31;j+=2) if(j<6||j>10) face(edge,a[j],a[j+1],b[j+1],b[j]);
    strip(x-2,y-14,z+13,4,10,trim);
  }

  // 上緣是壓住透明罩的多層密封圈，從中央連到兩側承力樑
  const arch = crest.slice(1).reverse().map(([x,y])=>[-x,y,0]).concat(crest.map(([x,y])=>[x,y,0]));
  rail(arch,[[0,0],[3,0,seal],[5,3,steel],[7,4,edge],[10,4,carbon],[15,9,seal],
    [18,13,steel],[23,12,paint],[26,10,recess],[31,16,carbon],[49,20,paint],[53,17,steel],[57,16,seal],[180,18,carbon]]);
  box(0,1,28,212,60,steel,4,14);
  box(0,9,34,112,30,seal,2,6);
  legend('M-07',0,10,36,22);
  for (const side of [-1,1]) {
    const s=side;
    // 頂角閉合板與通風百葉
    box(s*689,18,2,222,191,carbon,4,25);
    box(s*639,2,23,168,80,paint,5,15,-s*.24);
    box(s*633,2,31,133,54,seal,3,10,-s*.24);
    for (let j=0;j<4;j++) {
      strip(s*580,-8+j*11,33,s*107,5,steel,-s*.24);
      strip(s*580,-5+j*11,34,s*107,3,carbon,-s*.24);
    }
    stud(s*562,24,28,5);
    strip(s*588,58,27,s*91,4,trim,-s*.24);
    // 上方補強蓋、鉸鏈及識別燈
    box(s*76,8,32,25,18,steel,2,4);
    stud(s*76,8,33,6);
    const rib = (points,profile,target) => rail(points.map(([x,y,z])=>[s*x,y,z]),profile.map(([w,...p])=>[s*w,...p]),target);
    rib([[110,15,21],[134,10,21],[231,10,21]], [[0,0],[3,2,seal],[7,3,light],[10,2,carbon]],lamps);
    const knee=cab.falcon ? [[304,18,23],[368,28,23],[459,55,23],[520,90,23]]
      : cab.ikaruga ? [[361,11,23],[395,40,23],[517,60,23],[556,110,23]] : [[342,24,23],[382,31,23],[498,76,23],[546,125,23]];
    rib(knee,[[0,0],[3,1,seal],[8,5,steel],[10,6,edge],[29,7,paint],[32,8,trim],[38,5,seal],[49,2,carbon]]);
    const [,a,b] = knee;
    const angle=(b[1]-a[1])/(b[0]-a[0]);
    for(let j=0;j<7;j++) strip(s*(a[0]+20+8*j),a[1]-20+(20+8*j)*angle,32,s*4,10,seal,angle*s);
    for (const [x,y] of [a,b]) stud(s*(x+6),y-17,32,5);
    rib([[727,50,7],[693,216,7],[692,532,7],[613,704,7]],[[0,0],[6,5,seal],[9,8,edge],[16,7,steel],[19,4,seal],[29,9,paint],[80,4,carbon]]);
    // 側樑接頭：白隼沿弧頂延伸翼形飾板，斑鳩是雙軌，蒼焰是工業橙的鎖扣。
    if(cab.falcon) {
      rib([[406,56,37],[461,75,37],[520,112,37],[555,158,37]], [[0,0],[2,2,steel],[6,5,trim],[17,7,paint],[21,1,carbon]]);
      for(let i=0;i<3;i++) strip(s*(474+i*11),71+7*i,45,s*6,8,trim,.61*s);
    } else if(cab.ikaruga) {
      const brace=[[404,48,32],[505,64,32],[555,128,32]];
      rib(brace,[[0,1],[4,2,trim],[8,0,seal],[15,3,paint],[18,1,trim],[21,0,carbon]]);
      for(let i=0;i<4;i++) strip(s*(427+i*15),39+i*2.5,37,s*8,6,light,.15*s,lamps);
    } else {
      rib([[457,70,34],[501,88,34],[535,124,34]],[[0,0],[4,1,carbon],[7,3,steel],[22,6,trim],[26,1,carbon]]);
      for(let i=0;i<4;i++) strip(s*(477+i*7),64+3*i,42,s*3,13,seal,.46*s);
      stud(s*524,92,42,5);
    }
    // 斜置側台、下方防眩罩
    rib([[216,811,2],[336,717,2],[484,648,2],[590,586,2],[754,578,2]],
      [[0,0],[-4,1,seal],[-8,4,edge],[-12,6,paint],[-15,5,seal],[-20,9,steel],[-27,13,paint],[-32,13,trim],[-39,10,carbon],[-47,11,seal],[-79,5,carbon],[-276,3,seal]]);
    rib([[348,746,4],[474,686,4],[580,629,4],[740,621,4]],
      [[0,10],[-3,11,seal],[-6,14,light],[-7,12,carbon]],lamps);
    box(s*589,760,29,342,160,carbon,5,26,-.23*s);
    box(s*616,741,37,180,106,paint,4,13,-.23*s);
    box(s*616,742,40,147,84,seal,3,8,-.23*s);
    for (let j=0;j<6;j++) {
      const y=708+j*13;
      strip(s*555,y+15,43,s*122,7,steel,-.23*s);
      strip(s*555,y+20,44,s*122,4,carbon,-.23*s);
    }
    for (const x of [536,696]) for(const y of [703,779]) stud(s*x,y-(x-616)*.23,38);
    // 系統電源與飛行儀表背後的承座
    if(!full) {
      // 觸控版側軌和下緣接合，遮住兩層飾條的交叉處
      box(s*705,619,26,86,73,carbon,4,15);
      box(s*704,620,32,55,45,steel,3,9);
      stud(s*699,620,34,13);
    }
    const bottom = full ? 653 : compact ? 396 : s < 0 ? 579 : 374;
    if(!compact || s<0) {
      box(s*681,(bottom+80)/2,21,201,bottom-80,carbon,6,31);
      if(full || (!compact && s<0)) {
        const join = full ? 445 : 396;
        box(s*591,join,31,168,108,carbon,3,14);
        for(let j=-1;j<=1;j++) strip(s*522,join+j*10,36,s*136,4,steel);
      }
      box(s*631,(bottom+108)/2,25,160,bottom-108,seal,3,14);
      if(!compact) {
        const mid=full ? 223 : 193;
        box(s*612,mid,29,154,62,steel,4,13);
        box(s*612,mid,35,126,42,seal,2,8);
        for(let j=0;j<3;j++) {
          box(s*(570+41*j),mid+3,39,33,14,carbon,1,2);
          strip(s*(563+41*j),mid+2,41,s*14,2,j<2?light:steel,0,lamps);
        }
      }
    }
    // 右側回報燈與模式旋鈕
    if(full && s>0) {
      box(610,616,28,212,79,carbon,5,13,.074);
      box(593,617,33,121,44,seal,2,7,.074);
      legend('FCS',559,608,36,15,.074);
      legend('LINK',616,612,36,14,.074);
      for(let j=0;j<6;j++) {
        box(548+17*j,622+j*1.2,36,10,7,carbon,1,1);
        strip(544+17*j,620+j*1.2,38,8,4,j<4?light:steel,.074,lamps);
      }
      dial(680,623,34);
    }
  }
  box(0,795,24,627,218,carbon,6,43);
  box(0,789,30,574,190,recess,3,26);
  for(const s of [-1,1]) {
    stud(s*246,699,31,5);
    box(s*297,770,35,16,104,steel,2,5);
    for(let j=0;j<6;j++) strip(s*292,734+12*j,36,s*10,6,seal,-.32*s);
    box(s*448,807,38,105,123,steel,4,14,-s*.23);
    box(s*453,808,46,84,105,carbon,2,10,-s*.23);
    legend(s<0?'HYD':'VENT',s*454,775,49,14,-.23*s);
    dial(s*456,811,50);
    for(let i=0;i<5;i++) strip(s*(160+14*i),686,32,s*9,3,i<3?light:steel,0,lamps);
  }

  // 液晶玻璃與外框共用同一基準面。切換右側攝影機時沿用同一個開口。
  function display(key,x,y,w,h,lean,main=false) {
    const s=Math.sign(x), tilt=s*lean, z=55;
    const unit=cab.holos.find(o=>o.k===key);
    const edgeY=(u,v)=>y+u*tilt+v;
    const margin=main?28:15;
    box(x,y,z-9,w+margin+8,h+margin+10,paint,4,main?18:10,tilt);
    box(x,y,z-5,w+margin,h+margin+2,carbon,3,main?14:7,tilt);
    box(x,y,z-2,w+10,h+10,steel,1.8,6,tilt);
    box(x,y,z-1,w+7,h+7,recess,1,5,tilt);
    if(main) {
      const a=w/2+10;
      for(const i of [-1,1]) {
        for(const j of [-1,1]) stud(x+i*a,edgeY(i*a,j*(h/2-7)),z-4,3.5);
        for(let j=-2;j<=2;j++) {
          const u=j*(w/5.6);
          box(x+u,edgeY(u,i*(h/2+11)),z-1,w/7,5,steel,1.3,1,tilt);
        }
      }
      strip(x+s*(a+4),edgeY(s*(a+4),-36),z-3,s*4,72,trim);
      // 機體識別色延伸到玻璃內緣的把手
      const tab = x-s*(a+10);
      box(tab,y,40,12,119,paint,2,5);
      box(tab,y,44,8,84,seal,1,2);
      for (const k of [-1,1]) stud(tab,y+k*51,42,3.5);
      for(let j=0;j<3;j++) strip(tab-2,y-27+j*19,z-2,4,14,light,0,lamps);
    }
    active.add(key);
    const g=unit.mesh.parent;
    g.position.set(...point([x,y,z]));
    for(const mesh of g.children) {
      const pos=mesh.geometry.attributes.position;
      for(let i=0;i<4;i++) {
        const u=i%2?w/2:-w/2, v=i<2?-h/2:h/2;
        const [px,py,pz]=point([x+u,edgeY(u,v),z]);
        pos.setXYZ(i,px-g.position.x,py-g.position.y,pz-g.position.z);
      }
      pos.needsUpdate = true;
      mesh.geometry.computeBoundingSphere();
    }
  }
  if (compact) {
    display('radar',-593,122,Math.min(200,176/ratio),176,-.045);
    display('arms',-590,316,202,148,-.025,true);
  } else {
    const deck = full ? 336 : 301;
    const aux = full ? 147 : 117;
    const size = ratio < 1 ? 132 : ratio > 1 ? 100 : 115;
    display('sys',-627,aux,size,size*ratio,-.095);
    display('gauge',627,aux,size,size*ratio,-.095);
    display('status',-590,deck,202,ratio < 1 ? 135 : 151.5,-.035,true);
    display('arms',590,deck,202,ratio < 1 ? 135 : 151.5,-.035,true);
    const radar = ratio < 1 ? 188 : ratio > 1 ? 145 : 170;
    display('radar',-586,full ? 555 : 501,radar,radar*ratio,.055);
    if (full) {
      display('spd',535,522,87,87*ratio,.065);
      display('alt',643,529,87,87*ratio,.065);
    }
  }
  return {body, marks, lamps};
}

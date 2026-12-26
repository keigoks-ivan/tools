import * as THREE from 'three';
import { cockpitLook, glassPane } from './cockpit-model.mjs';

// 以 70° 座艙鏡頭的設計稿座標排版，原點在上緣正中。兩側向駕駛員包覆，
// 用逆深度插值，讓玻璃、框與絲印在同一斜面。z 是往駕駛員方向的浮雕高度。
const focal = 405 / Math.tan(35 * Math.PI / 180);
function point([x, y, z]) {
  const d = 1 / (0.81 + Math.max(305, Math.abs(x)) * 0.00067 + z * 0.0032 + (y-300)*.00034);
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

const seal = 0x151919, recess = 0x060a0d, carbon = 0x343b3d, steel = 0x636c6e, edge = 0xb5b8af;
const trims = [
  { paint: 0x48504e, trim: 0xd88a36, crest: [[0,26],[226,26],[375,43],[492,88],[604,206],[679,397]] },
  { paint: 0x77918b, trim: 0x299b99, crest: [[0,18],[167,19],[289,27],[373,41],[451,65],[525,106],[601,180],[676,378]] },
  { paint: 0x494a50, trim: 0xca9e59, crest: [[0,42],[158,42],[198,24],[341,24],[388,55],[510,75],[602,201],[686,416]] },
];

// 全景：兩側各一片弧形玻璃，投影頁貼在玻璃前。每頁朝向眼睛，寬高比與觸控避讓分開處理。
// 玻璃範圍 [內側方位, 外側方位, 下緣, 上緣]（度）；模型裡的鋁槽支架只配 full 版面
const PANES = { full: [[31.6, 50.2, -20.4, 17.4], [31.6, 50.2, -20.4, 17.4]], tablet: [[31.6, 50.2, -20.4, 11], [31.6, 50.2, -3.6, 11]], compact: [[35.4, 49.6, -5.2, 24.4], null] };
function panorama(cab,active,mode,ratio) {
  const compact=mode==='compact', full=mode==='full';
  function page(key,azimuth,elevation,distance,width,height) {
    const a=azimuth*Math.PI/180, e=elevation*Math.PI/180;
    const g=cab.holos.find(h=>h.k===key).mesh.parent;
    g.position.set(distance*Math.cos(e)*Math.sin(a),distance*Math.sin(e),-distance*Math.cos(e)*Math.cos(a));
    const facing=new THREE.Matrix4().lookAt(new THREE.Vector3(),g.position,new THREE.Vector3(0,1,0));
    const corner=new THREE.Vector3();
    for(const m of g.children) {
      const pos=m.geometry.attributes.position;
      for(let i=0;i<4;i++){
        corner.set((i%2?1:-1)*width*.5,(i<2?1:-1)*height*.5,0).applyMatrix4(facing);
        pos.setXYZ(i,corner.x,corner.y,corner.z);
      }
      pos.needsUpdate=true;
      m.geometry.computeBoundingSphere();
    }
    active.add(key);
  }
  if(compact){
    page('radar',-43,18,1,.165,.18);
    page('arms',-42,1,1,.213,.16);
    return;
  }
  page('status',-41,4,1,.25,.1875);
  page('arms',41,4,1,.25,.1875);
  page('radar',-40,-12.1,1,.2,.246*ratio);
  if(full){
    page('sys',-41,13.5,1,.25,.056);
    page('gauge',41,13.5,1,.25,.056);
    page('spd',37,-12.3,1,.112,.134*ratio);
    page('alt',44.2,-12.3,1,.112,.134*ratio);
  }
}

// 切換視野或跨過版面分界才更新。
export function buildCockpitShell(cab) {
  const grunge = cab.M.frame.roughnessMap;
  const metal = new THREE.MeshStandardMaterial({
    vertexColors:true, color:new THREE.Color().setScalar(1.79), map:grunge,
    roughness:.86, metalness:.46, roughnessMap:grunge, bumpMap:grunge, bumpScale:.00092,
  });
  // 漆膜在稜線處較薄。以同一張磨耗貼圖的灰階取樣，避免每格再算雜訊。
  metal.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        float patina = texture2D(map,vMapUv).g;
        float nick = smoothstep(.636,.727,patina) * smoothstep(.045,.22,diffuseColor.g);
        diffuseColor.rgb = mix(diffuseColor.rgb * (.17+.72*patina), vec3(.30,.31,.30), nick*.55);
      #endif`);
  };
  const leds = new THREE.MeshBasicMaterial({vertexColors:true});
  // 左右兩片夾層玻璃合併。側台上只有這一層反光，亮帶由艙內既有太陽方向驅動。
  const coating = new THREE.ShaderMaterial({
    uniforms:{ sunlight:cab.dome?.material.uniforms.sunDir ?? {value:new THREE.Vector3()},
      power:cab.dome?.material.uniforms.pane ?? {value:0} },
    transparent:true, depthWrite:false, premultipliedAlpha:true,
    vertexShader:`varying vec2 st; varying float side;
      void main(){st=uv; side=sign(position.x); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st; varying float side; uniform vec3 sunlight; uniform float power;
      void main(){
        float facing = clamp(.43+sunlight.x*side*.56+sunlight.y*.27,.06,1.);
        float line = st.y + .33*st.x - .19*facing;
        float skylight = (1.-smoothstep(.07,.42,line))*.049;
        float stripe = smoothstep(.39,.45,line)*(1.-smoothstep(.45,.46,line))*.018;
        float shade = (1.-smoothstep(.0,.09,st.y))*.36;
        float rim = 1.-smoothstep(.0,.017,min(min(st.x,1.-st.x),min(st.y,1.-st.y)));
        gl_FragColor=vec4(vec3(.62,.81,.96)*power*facing*(skylight+stripe+.035*rim),shade+.11*rim);
      }`,
  });
  const group = new THREE.Group();
  const finish = trims[cab.ikaruga ? 2 : cab.falcon ? 1 : 0];
  cab.holoRoot.add(group);
  let mode, ratio, open;
  const active = new Set();
  function fit(aspect, height, touch) {
    const next = !touch ? 'full' : height < 700 ? 'compact' : 'tablet';
    const scale = aspect < 1.5 ? .75 : aspect > 2 ? 1.2 : 1;
    if (next === mode && scale === ratio && open === cab.panorama) return;
    mode = next; ratio = scale; open = cab.panorama;
    for (const m of group.children) m.geometry.dispose();
    group.clear();
    active.clear();
    // 模型只配桌面版面；觸控版面的側螢幕矮一截，用下面的程式幾何
    const solid = !open && mode === 'full';
    if (cab.pane) for (const p of cab.pane) p.visible = open && mode === 'full';
    if (cab.frame) for (const p of cab.frame) p.visible = solid;
    if (cab.dash) cab.dash.visible = open || solid;
    if(open) {
      panorama(cab,active,mode,ratio);
      if (cab.paneGlass) PANES[mode].forEach((span, i) => { if (span) group.add(glassPane(i ? 1 : -1, span, cab.paneGlass)); });
    }
    else {
      const { body, marks, lamps, glass } = model(cab, active, mode, ratio, finish);
      body.build(group, metal).receiveShadow = true;
      marks.build(group, cab.M.label);
      lamps.build(group, leds);
      glass.build(group, coating).renderOrder = 3;
    }
    for (const h of cab.holos) h.mesh.parent.visible = active.has(h.k);
    cab.screenT = 0;
  }
  return { leds, fit, active, light: cockpitLook(cab).light };
}

function model(cab, active, mode, ratio, finish) {
  const compact = mode === 'compact', full = mode === 'full';
  const { paint, trim, crest } = finish, { light } = cockpitLook(cab);
  const body = batch(), lamps = batch(), marks = batch(), glass = batch(), face = body.face;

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
      // 上緣吃光，下緣落入墊片的陰影。倒角留露出基材的窄邊。
      for(const p of mid)p[3]*=Math.max(.18,1-(p[1]-y)*1.5/h);
      rim(mid,top,tint===seal?carbon:tint===recess?seal:steel);
      rim(ring(-bevel*2,-bevel*2,.21),mid,carbon);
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

  if (cab.frame && full) {
    legend('M-07',0,20,34,13);
    for (const s of [-1,1]) {
      const tilt=s*-.145, at=(u,v)=>[s*(583+(u-.5)*236),344+v*394+(u-.5)*236*tilt*s,59,1,u,v];
      glass.face(0xffffff,at(0,0),at(1,0),at(1,1),at(0,1));
    }
    displays(438,-.145);
    return {body, marks, lamps, glass};
  }

  // 上緣是壓住透明罩的多層密封圈，從中央連到兩側承力樑
  const arch = crest.slice(1).reverse().map(([x,y])=>[-x,y,0]).concat(crest.map(([x,y])=>[x,y,0]));
  rail(arch,[[0,0],[3,0,seal],[5,3,steel],[7,4,edge],[10,4,carbon],[15,9,seal],
    [18,13,steel],[23,12,paint],[26,10,recess],[31,16,carbon],[49,20,paint],[53,17,steel],[57,16,seal],[180,18,carbon]]);
  box(0,1,28,212,60,steel,4,14);
  box(0,9,34,112,30,seal,2,6);
  legend('M-07',0,10,36,22);
  const deck=full?438:302, lean=-.145;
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
    for(let j=0;j<9;j++)strip(s*(127+j*12),6,24,s*7,5,seal);
    stud(s*253,9,22,4);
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
    // 艙蓋滑軌和油壓桿沿窗角向下，管路收進儀表座。用同一批次的弧形剖面表現亮暗。
    const strut=[[537,75,19],[591,134,19],[636,231,19],[666,358,19]];
    rib(strut,[[0,0],[3,2,seal],[8,6,steel],[13,8,carbon],[27,8,paint],[32,4,seal],[39,6,carbon],[44,1,seal]]);
    for(let i=0;i<2;i++){
      const u=i*11;
      rib([[554+u,66,30],[613+u,128,30],[661+u,219,30],[686+u,320,30]],
        [[0,0],[2,3,seal],[5,5,i?steel:carbon],[7,4,i?carbon:seal],[9,0,recess]]);
    }
    rib([[567,126,35],[639,290,35]],[[0,0],[2,2,recess],[5,6,steel],[7,7,edge],[10,6,steel],[14,1,carbon],[17,0,seal]]);
    for(const [x,y] of [[563,115],[617,240]]){
      rib([[x,y,42],[x+14,y+32,42]],[[-5,0],[-1,4,seal],[4,8,carbon],[12,9,paint],[18,6,carbon],[22,2,recess]]);
      for(const k of [4,25])rib([[x+k*.44,y+k,51],[x+(k+3)*.44,y+k+3,51]],[[-3,0],[20,1,steel]]);
    }
    box(s*560,114,52,24,26,carbon,2,6);
    stud(s*560,114,53,9);

    // 防眩罩由前窗下緣折回駕駛側，主儀表真正嵌入斜台。右下角留給觸控按鍵。
    rib([[244,751,0],[352,690,0],[466,627,0],[552,552,0],[755,504,0]],
      [[0,0],[-4,4,seal],[-7,6,steel],[-11,5,seal],[-15,7,carbon],[-21,11,paint],[-25,12,steel],[-30,10,seal],[-44,8,carbon],[-302,2,seal]]);
    if(compact && s>0) continue;
    // 每側是一塊連續玻璃。觸控版將右下半片讓給操控區，窄螢幕的兩頁都移到左側。
    const tilt=compact?0:s*lean, x=s*583;
    const top=compact?20:deck-94, bottom=compact?406:full?738:s<0?584:399;
    const mid=(top+bottom)*.5, h=bottom-top;
    box(x,mid+31,12,283,h+111,carbon,5,21,tilt);
    box(x,mid,28,265,h+24,paint,3,18,tilt);
    box(x,mid,37,252,h+12,seal,2,13,tilt);
    box(x,mid,48,239,h+3,recess,2,7,tilt);
    // 一體成型的遮光唇與固定座
    rib([[437,top+38,30],[459,top+14,30],[696,top-21,30],[735,top-20,30]],
      [[0,0],[3,1,recess],[6,2,seal],[9,4,steel],[14,7,paint],[16,8,carbon],[24,10,seal],[27,9,steel],[31,6,carbon],[38,1,seal]]);
    if(!compact){
      for(let j=0;j<8;j++)strip(s*(528+12*j),top-12-1.74*j,42,s*8,5,seal,tilt);
      strip(s*474,top-1,44,s*36,2,light,tilt,lamps);
      for(let i=0;i<2;i++)stud(453*s,top+64+i*(h-92),36,4);
      const y=deck+86;
      strip(s*476,y+15,54,s*214,1,steel,tilt);
      if (full) strip(s*476,bottom-37,54,s*214,1,steel,tilt);
    }
    // 保留少量戴手套也能摸到的實體控制件
    if (full) {
      box(s*624,782,33,211,56,seal,3,8,tilt);
      dial(s*671,775,38);
      legend(s<0?'BRT':'COMM',s*607,772,37,14,tilt);
      for(let j=0;j<4;j++){
        const u=540+26*j,v=797-3.77*j;
        box(s*u,v,39,20,14,carbon,1,3,tilt);
        strip(s*(u-5),v,41,s*10,2,j===0?light:steel,tilt,lamps);
      }
    }
    const pane=(u,v)=>[x+s*(u-.5)*236,top+v*h+(u-.5)*236*tilt*s,59,1,u,v];
    glass.face(0xffffff,pane(0,0),pane(1,0),pane(1,1),pane(0,1));
  }
  box(0,795,24,627,218,carbon,6,43);
  box(0,789,30,574,190,recess,3,26);
  box(0,754,32,561,115,0x0d2025,1,16);
  for(let j=-9;j<=9;j++)strip(j*27-11,802,34,22,4,seal);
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
  function display(key,x,y,w,h,lean) {
    const s=Math.sign(x), tilt=s*lean, z=55;
    const unit=cab.holos.find(o=>o.k===key);
    const edgeY=(u,v)=>y+u*tilt+v;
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
  displays(deck,lean);
  function displays(deck,lean) {
  if (compact) {
    display('radar',-583,122,Math.min(210,176/ratio),176,0);
    display('arms',-583,311,216,162,0);
  } else {
    display('status',-583,deck,220,ratio < 1 ? 145 : 163,lean);
    display('arms',583,deck,220,ratio < 1 ? 145 : 163,lean);
    const radar = ratio < 1 ? 212 : ratio > 1 ? 137 : 164;
    display('radar',-583,deck+174,radar,radar*ratio,lean);
    if (full) {
      display('spd',528,deck+179,106,106*ratio,lean);
      display('alt',638,deck+163,106,106*ratio,lean);
      display('sys',-583,711,216,49,lean);
      display('gauge',583,711,216,49,lean);
    }
  }
  }
  return {body, marks, lamps, glass};
}

// 共用日文招牌圖集；介面與劇情仍由各遊戲使用繁體中文。
import * as THREE from 'three';
import { paintTownSigns } from './town-signs.mjs';
export const SHOP_LABELS = ['パン屋', '喫茶店', '青果店', '理容室', '食堂', '薬局', 'さくら旅館', '自転車店'];

export const SHOP_SUBTITLES = ['焼きたてパン', '自家焙煎珈琲', '新鮮な野菜', 'カット・シェービング', '', '', '素泊まり歓迎', '修理承ります'];
export const PORT_LABELS = ['神戸港', '避難経路', '税関倉庫・貨物埠頭・防波堤'];
export const CIVIC_LABELS = ['止まれ', '三宮駅', '元町商店街', '稲荷神社', '神戸港', '避難場所', '30', '横断歩道'];
export const JAPANESE_FONT = '"Noto Sans JP", "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif';

// 店窗與港務窗共用天空反射；頂點色代表玻璃／室內，不再乘第二層深藍底色。
export function streetGlassFragment(world='vWindowWorld',normal='vWindowNormal') {
  return `
    float sgAlong=abs(${normal}.x)>.5?${world}.z:${world}.x;
    vec2 sgCellP=vec2(sgAlong/2.7,${world}.y/3.2),sgCell=floor(sgCellP),sgLocal=fract(sgCellP);
    float sgPane=fract(sin(dot(sgCell,vec2(127.1,311.7)))*43758.5453);
    vec3 sgView=normalize(cameraPosition-${world});
    float sgFacing=max(abs(dot(sgView,normalize(${normal}))),.35);
    float sgShift=clamp((abs(${normal}.x)>.5?sgView.z:sgView.x)/sgFacing,-1.5,1.5)*.035;
    sgLocal.x=clamp(sgLocal.x+sgShift,.0,1.0);
    float sgCeiling=smoothstep(.69,.78,sgLocal.y)*(1.0-smoothstep(.86,.94,sgLocal.y));
    float sgRear=smoothstep(.14,.26,sgLocal.x)*(1.0-smoothstep(.77,.88,sgLocal.x));
    float sgCurtain=step(.66,sgPane)*(1.0-smoothstep(.30,.50,sgLocal.x));
    float sgBlind=step(.35,sgPane)*(1.0-step(.56,sgPane))*smoothstep(.45,.56,sgLocal.y);
    float sgSlat=1.0-smoothstep(.74,.95,fract(${world}.y/.10));
    vec3 sgRoom=clamp(diffuseColor.rgb*.28+vec3(.040,.047,.047),vec3(.045),vec3(.19));
    sgRoom*=.78+sgPane*.18;sgRoom*=1.0-sgRear*.13;
    sgRoom+=vec3(.028,.026,.019)*sgCeiling;
    vec3 sgFabric=mix(vec3(.115,.128,.124),vec3(.175,.154,.114),step(.84,sgPane));
    sgFabric*=.94+.06*cos(sgAlong*28.0);
    sgRoom=mix(sgRoom,sgFabric,sgCurtain*.68);
    sgRoom=mix(sgRoom,vec3(.14,.145,.132)*(.90+sgSlat*.1),sgBlind*.42);
    vec3 sgReflection=reflect(-sgView,normalize(${normal}));
    float sgSky=smoothstep(-.04,.38,sgReflection.y);
    vec3 sgStreet=mix(vec3(.033,.038,.038),vec3(.21,.29,.36),sgSky);
    float sgFresnel=1.-sgFacing;
    float sgFrame=smoothstep(.0,.08,min(sgLocal.x,1.-sgLocal.x));
    diffuseColor.rgb=mix(sgRoom*(.63+.37*sgFrame),sgStreet,.12+.46*sgFresnel*sgFresnel);`;
}
export function streetGlassMaterial() {
  const material=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.23,metalness:0,envMapIntensity:1.2,vertexColors:true});
  material.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWindowWorld,vWindowNormal;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvWindowWorld=(modelMatrix*vec4(transformed,1.0)).xyz;vWindowNormal=mat3(modelMatrix)*objectNormal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWindowWorld,vWindowNormal;')
      .replace('#include <map_fragment>','#include <map_fragment>'+streetGlassFragment())
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor+=sgPane*.1;');
  };
  material.customProgramCacheKey=()=> 'kobe-street-glass-v4';return material;
}

// 步兵街道共用既有柏油掃描；範圍限定在室外街段，室內地坪沿用原材質。
export function kobeRoadMaterial(source, A, segments) {
  const material=source.clone(),compile=source.onBeforeCompile;
  material.onBeforeCompile=sh=>{
    compile(sh);Object.assign(sh.uniforms,{kobeAsphalt:{value:A.asphD},kobeAsphaltN:{value:A.asphN},kobeRoadTint:{value:source.color.clone()}});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vKobeRoad,vKobeRoadN;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvKobeRoad=(modelMatrix*vec4(transformed,1.0)).xyz;vKobeRoadN=mat3(modelMatrix)*objectNormal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vKobeRoad,vKobeRoadN;uniform sampler2D kobeAsphalt,kobeAsphaltN;uniform vec3 kobeRoadTint;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        float kobeRoad=0.0,kobeWalk=0.0,kobePaint=0.0,kobeWheel=0.0;
        ${segments.map(([x,z,ry,length,width])=>`{
          vec2 offset=vKobeRoad.xz-vec2(${x.toFixed(2)},${z.toFixed(2)});
          vec2 p=vec2(dot(offset,vec2(${Math.cos(ry).toFixed(6)},${(-Math.sin(ry)).toFixed(6)})),dot(offset,vec2(${Math.sin(ry).toFixed(6)},${Math.cos(ry).toFixed(6)})));
          float along=1.0-smoothstep(${(length/2-.2).toFixed(2)},${(length/2).toFixed(2)},abs(p.x));
          float road=along*(1.0-smoothstep(${(width/2-.03).toFixed(2)},${(width/2+.03).toFixed(2)},abs(p.y)));
          float track=abs(abs(p.y)-${(width*.205).toFixed(2)});
          kobeWheel=max(kobeWheel,road*(1.-smoothstep(.14,.42,track)));
          kobeRoad=max(kobeRoad,road);kobeWalk=max(kobeWalk,along*(1.0-road)*(1.0-step(${(width/2+1.8).toFixed(2)},abs(p.y))));
          float edge=abs(abs(p.y)-${(width/2-.55).toFixed(2)}),aa=max(fwidth(edge),.001);
          kobePaint=max(kobePaint,road*(1.0-smoothstep(.06-aa,.06+aa,edge)));
        }`).join('\n')}
        float outdoor=step(.8,vKobeRoadN.y)*(1.0-step(.08,vKobeRoad.y));kobeRoad*=outdoor;kobeWalk*=outdoor;
        vec3 roadScan=mix(texture2D(kobeAsphalt,vKobeRoad.xz/2.8).rgb*.72,vec3(.063,.067,.070),.48);
        float repair=sin(vKobeRoad.x*.14+sin(vKobeRoad.z*.11))*sin(vKobeRoad.z*.25);
        float damp=smoothstep(.12,.63,repair+texture2D(kobeAsphalt,vKobeRoad.zx*.17).g);
        roadScan*=(.96+repair*.11)*(1.-kobeWheel*.19-damp*.16);
        float row=floor(vKobeRoad.z/.3);vec2 block=vec2(vKobeRoad.x+mod(row,2.0)*.3,vKobeRoad.z)/vec2(.6,.3);
        vec2 joint=min(fract(block),1.0-fract(block)),aa=max(fwidth(block),vec2(.001));
        float mortar=1.0-min(smoothstep(.009-aa.x,.009+aa.x,joint.x),smoothstep(.016-aa.y,.016+aa.y,joint.y));
        float tone=fract(sin(dot(floor(block),vec2(127.1,311.7)))*43758.5453);
        vec3 stone=vec3(.25,.245,.225)*(.86+tone*.23)*(1.0-mortar*.23);
        vec3 surface=mix(sampledDiffuseColor.rgb,roadScan,kobeRoad);surface=mix(surface,stone,kobeWalk);
        surface=mix(surface,vec3(.51,.52,.47),kobePaint*outdoor*.7);
        diffuseColor.rgb*=surface/max(sampledDiffuseColor.rgb,vec3(.005));
        // 室外柏油／鋪面已有校準色，不再乘一次室內混凝土地坪的棕灰底色。
        diffuseColor.rgb*=mix(vec3(1.0),1.0/max(kobeRoadTint,vec3(.05)),max(kobeRoad,kobeWalk));`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.89-.29*damp-.07*kobeWheel,kobeRoad);roughnessFactor=mix(roughnessFactor,.8,kobeWalk);')
      .replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;','vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;\nmapN=mix(mapN,(texture2D(kobeAsphaltN,vKobeRoad.xz/2.8).xyz*2.0-1.0)*vec3(.2,.2,1.0),kobeRoad);mapN.xy*=mix(1.0,.14,kobeWalk);');
  };
  material.customProgramCacheKey=()=> 'kobe-street-paving-v3';return material;
}

// 集合住宅的小口磁磚：接縫依世界公尺取樣，共用既有掃描圖，不新增下載或大貼圖。
export function japaneseWall(source) {
  const material=source.clone(),compile=source.onBeforeCompile;
  material.color.set(0xffffff);material.name='japanese-ceramic';
  material.normalScale.set(.22,.22);
  material.onBeforeCompile=sh=>{
    compile(sh);
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vJpWall,vJpNormal;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvJpWall=(modelMatrix*vec4(transformed,1.0)).xyz;vJpNormal=mat3(modelMatrix)*objectNormal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vJpWall,vJpNormal;`)
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec2 tileP=vec2(abs(vJpNormal.x)>.5?vJpWall.z:vJpWall.x,vJpWall.y);
        float row=floor(tileP.y/.06);tileP.x+=mod(row,2.0)*.1135;
        vec2 tileSize=vec2(.227,.06),within=mod(tileP,tileSize),dist=min(within,tileSize-within);
        vec2 aa=max(fwidth(tileP),vec2(.0001));
        float mortar=1.0-min(smoothstep(.001-aa.x,.001+aa.x,dist.x),smoothstep(.001-aa.y,.001+aa.y,dist.y));
        float tileTone=fract(sin(dot(floor(tileP/tileSize),vec2(127.1,311.7)))*43758.5453);
        vec3 ceramic=mix(vec3(.76,.72,.65),vec3(.9,.89,.84),tileTone*.45+.35);
        ceramic=mix(ceramic,vec3(.47,.48,.44),mortar*.42);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb/max(sampledDiffuseColor.rgb,vec3(.01))*ceramic,.9);`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.56,.88,mortar);');
  };
  material.customProgramCacheKey=()=> 'japanese-ceramic-v1';return material;
}

// 小幅交叉波紋與岸邊碎浪，共用天空反射；不建立反射攝影機或水面模擬。
export function harborWater(axis, shore) {
  const material = new THREE.MeshStandardMaterial({ color: 0x2b4449, roughness: .34, metalness: .06, envMapIntensity: .9 });
  const time = { value: 0 }; material.userData.seaTime = time;
  material.onBeforeCompile = sh => {
    sh.uniforms.seaTime = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSea;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSea=(modelMatrix*vec4(transformed,1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vSea; uniform float seaTime;
      float seaNoise(vec2 p){return sin(p.x*1.731+cos(p.y*.713))*sin(p.y*1.137+sin(p.x*.519));}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float a=dot(vSea,vec2(.21,.12))+seaTime*.6+seaNoise(vSea*.017+seaTime*.01)*5.0;
        float b=dot(vSea,vec2(-.11,.34))-seaTime*.43+seaNoise(vSea*.023+16.0)*3.0;
        vec2 slope=vec2(.21,.12)*cos(a)*.14+vec2(-.11,.34)*cos(b)*.045;
        slope+=vec2(.8,.4)*cos(dot(vSea,vec2(.8,.4))+seaTime)*.006;
        float ripple=1.0-smoothstep(.10,.9,max(fwidth(vSea.x),fwidth(vSea.y)));
        if(ripple>0.0) for(int i=0;i<4;i++){
          float k=1.15*pow(1.83,float(i)),t=1.9*float(i*i)+.7; vec2 d=vec2(cos(t),sin(t));
          slope+=d*cos(dot(vSea,d)*k+seaTime*sqrt(9.8*k)*.32+seaNoise(vSea*k*.13+float(i)*7.0)*1.6)*.06*ripple;
        }
        normal=normalize(mat3(viewMatrix)*vec3(-slope.x,1.0,-slope.y));`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float bank=1.0-smoothstep(.1,2.2,abs(vSea.${axis === 'x' ? 'x' : 'y'}-${shore.toFixed(1)}));
        float foam=bank*smoothstep(.55,.92,sin(vSea.x*1.7+vSea.y*2.3+seaTime*.7)*.5+.5);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.44,.43),foam*.24);`);
  };
  material.customProgramCacheKey = () => 'kobe-water-3-' + axis + '-' + shore;
  return material;
}

let shopMap = null;
export function shopMaterial() {
  const material = new THREE.MeshStandardMaterial({ roughness: .78, metalness: .03, vertexColors: true });
  if (typeof document === 'undefined') return material;
  if (shopMap) { material.map = shopMap; return material; }   // 同一張招牌圖只畫一次
  const c = document.createElement('canvas'); c.width = c.height = 2048;   // 上半張：八種店招；下半張：袖看板與屋頂廣告
  const ctx = c.getContext('2d');
  const colors = [['#f3e2b6', '#9a4a1c'], ['#4a2d20', '#f3e2bd'], ['#f6f4e6', '#1c7a3c'], ['#f4f5f1', '#21466f'], ['#a8271d', '#fff1d2'], ['#f5f6f1', '#1b7f4d'], ['#3c2a3e', '#f0dfc2'], ['#1e5c94', '#f7f7ef']];
  const signs = SHOP_LABELS.map((label, i) => [label, ...colors[i]]);
  const draw = () => {
    ctx.setTransform?.(1, 0, 0, 1, 0, 0); if (ctx.setTransform) paintTownSigns(ctx, JAPANESE_FONT); ctx.setTransform?.(2, 0, 0, 2, 0, 0);
    for (let i = 0; i < signs.length; i++) {
      const x = i % 4 * 256, y = Math.floor(i / 4) * 256, [label, bg, ink] = signs[i];
      ctx.fillStyle = bg; ctx.fillRect(x, y, 256, 256);
      const vertical = i === 4 || i === 5;
      // 字先留乾淨的底；褪色與板材紋理畫在字後面，避免把日文字筆畫磨成亂碼。
      const top=vertical?9:99,height=vertical?238:55;
      ctx.strokeStyle='rgba(21,25,19,.13)';ctx.lineWidth=.8;
      for(let k=0;k<12;k++) {
        const yy=y+top+((k*31+i*7)%height);ctx.beginPath();ctx.moveTo(x+9,yy);ctx.lineTo(x+247,yy+.3);ctx.stroke();
      }
      const border=i===0||i===6,strip=i===2||i===5;
      if(border){ctx.strokeStyle=ink;ctx.lineWidth=1.2;ctx.strokeRect(x+10,y+top+2,236,height-4);ctx.strokeRect(x+14,y+top+5,228,height-10);}
      else if(strip){ctx.fillStyle=i===5?'#577465':'#577563';ctx.fillRect(x+9,y+top+1,238,3);ctx.fillRect(x+9,y+top+height-4,238,3);}
      else {ctx.fillStyle='rgba(235,234,216,.30)';ctx.fillRect(x+9,y+top+1,238,1);ctx.fillStyle='rgba(12,20,18,.35)';ctx.fillRect(x+9,y+top+height-2,238,2);}
      if(i===3)for(let k=0;k<3;k++){ctx.fillStyle=['#ad5a48','#d9d9ca','#537481'][k];ctx.fillRect(x+13+k*3,y+top+7,3,height-14);}
      if(vertical){ctx.strokeStyle=ink;ctx.lineWidth=1.2;ctx.strokeRect(x+89,y+11,78,234);}
      if(i===5){ctx.fillStyle='#627c67';ctx.fillRect(x+125,y+16,6,16);ctx.fillRect(x+120,y+21,16,6);}
      ctx.fillStyle = ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const font = JAPANESE_FONT;
      if (i === 4 || i === 5) {
        ctx.font = 'bold 76px ' + font; [...label].forEach((s, j) => ctx.fillText(s, x + 128, y + 76 + j * 108));
      } else {
        ctx.font = (i===1||i===6?'bold 32px ':'bold 33px ') + font;ctx.fillText(label,x+128,y+118,214);
        ctx.font = '13px ' + font;ctx.fillText(SHOP_SUBTITLES[i],x+128,y+144,214);
      }
    }
    // 直排食堂／薬局另有橫排門楣；借用前兩格未採樣的上緣，不增加圖集尺寸。
    for(const id of [4,5]) {
      const x=(id-4)*256,[bg,ink]=colors[id];
      ctx.fillStyle=bg;ctx.fillRect(x+1,14,254,55);
      ctx.strokeStyle=ink;ctx.lineWidth=1.2;ctx.strokeRect(x+10,18,236,47);
      ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 36px '+JAPANESE_FONT;
      ctx.fillText(SHOP_LABELS[id],x+128,41,214);
    }
  }; draw();
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.name = 'shop-signs';
  map.repeat.set(1, .5); map.offset.set(0, .5);   // 店招的 UV（0～1）落在上半張，負的 v 落在下半張
  if (document.fonts) Promise.all([
    document.fonts.load('bold 45px "Noto Sans JP"', SHOP_LABELS.join('') + SHOP_SUBTITLES.join('')),
  ]).then(() => { draw(); map.needsUpdate = true; }).catch(() => {});
  material.map = shopMap = map; return material;
}
export function civicMaterial() {
  const material = new THREE.MeshStandardMaterial({ roughness: .78, metalness: .02, vertexColors: true, alphaTest: .5 });
  material.userData.noCast = true;
  if (typeof document === 'undefined') return material;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const ctx = c.getContext('2d');
  const draw = () => {
    ctx.clearRect(0, 0, 1024, 512);
    CIVIC_LABELS.forEach((label, i) => {
      ctx.save(); ctx.translate(i % 4 * 256, Math.floor(i / 4) * 256);
      ctx.fillStyle = i === 3 ? '#4b3830' : i === 5 ? '#285845' : '#21456a'; ctx.fillRect(0, 0, 256, 256);
      if (i === 0) {
        ctx.clearRect(0, 0, 256, 256); ctx.fillStyle = '#eee9df';
        ctx.beginPath(); ctx.moveTo(8, 8); ctx.lineTo(248, 8); ctx.lineTo(128, 248); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#a73028'; ctx.beginPath(); ctx.moveTo(21, 16); ctx.lineTo(235, 16); ctx.lineTo(128, 230); ctx.closePath(); ctx.fill();
      } else if (i === 6) {
        ctx.clearRect(0, 0, 256, 256); ctx.fillStyle = '#a73028';
        ctx.beginPath(); ctx.arc(128, 128, 116, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#eee9df'; ctx.beginPath(); ctx.arc(128, 128, 92, 0, Math.PI * 2); ctx.fill();
      } else { ctx.strokeStyle = '#d9dedb'; ctx.lineWidth = 4; ctx.strokeRect(10, 10, 236, 236); }
      if (i === 7) {
        // 横断歩道（407-A）：白い三角形と歩行者の図柄。案内板の矢印に置き換えない。
        ctx.fillStyle = '#eee9df';ctx.beginPath();ctx.moveTo(128,20);ctx.lineTo(232,218);ctx.lineTo(24,218);ctx.closePath();ctx.fill();
        ctx.fillStyle = '#21456a';
        for(let x=53;x<209;x+=30)ctx.fillRect(x,191,19,17);
        ctx.fillStyle = '#152638';ctx.beginPath();ctx.arc(134,85,12,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle = '#152638';ctx.lineWidth = 14;ctx.lineCap = 'round';
        for(const pts of [[[132,106],[116,137],[92,151]],[[125,123],[155,139],[171,133]],[[116,139],[139,161],[150,187]],[[118,138],[98,165],[86,184]]]) {
          ctx.beginPath();ctx.moveTo(...pts[0]);ctx.lineTo(...pts[1]);ctx.lineTo(...pts[2]);ctx.stroke();
        }
        ctx.restore();return;
      }
      ctx.fillStyle = i === 6 ? '#233342' : '#eee9df'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold ' + (i === 0 ? 51 : i === 2 ? 35 : i === 6 ? 92 : 42) + 'px ' + JAPANESE_FONT;
      ctx.fillText(label, 128, i === 0 ? 72 : i === 2 ? 128 : i === 6 ? 130 : 99);
      if (i !== 0 && i !== 3 && i !== 6) {
        const dy=i===2?18:0;
        ctx.beginPath(); ctx.moveTo(70, 158+dy); ctx.lineTo(160, 158+dy); ctx.lineTo(160, 145+dy); ctx.lineTo(187, 171+dy); ctx.lineTo(160, 197+dy); ctx.lineTo(160, 184+dy); ctx.lineTo(70, 184+dy); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    });
  }; draw();
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.name = 'civic-signs';
  document.fonts?.load('bold 42px "Noto Sans JP"', CIVIC_LABELS.join('')).then(() => { draw(); map.needsUpdate = true; }).catch(() => {});
  material.map = map; return material;
}
export function shopUV(i, horizontal = false) {
  if(horizontal&&(i===4||i===5)) {
    const uv=civicUV(i-4),y=.5;
    uv[0][1]=uv[1][1]=y+(1-69/256)/2;
    uv[2][1]=uv[3][1]=y+(1-14/256)/2;
    return uv;
  }
  const uv = civicUV(i);
  if(i===4||i===5) {
    // 兩個直排字的實際版心是 80×253px；裁掉空白側翼，避免字被橫向壓扁。
    const x=(i%4)*256;uv[0][0]=uv[3][0]=(x+88)/1024;uv[1][0]=uv[2][0]=(x+168)/1024;
  }
  if (i !== 4 && i !== 5) {
    const y = 1 - (Math.floor(i / 4) + 1) / 2;
    uv[0][1] = uv[1][1] = y + (1 - 154 / 256) / 2;
    uv[2][1] = uv[3][1] = y + (1 - 99 / 256) / 2;
  }
  return uv;
}
export function civicUV(i, banner = false) {
  const x = i % 4 / 4, y = 1 - (Math.floor(i / 4) + 1) / 2, pad = 0.003;
  if(banner)return [[x+pad,y+(1-154/256)/2],[x+.25-pad,y+(1-154/256)/2],[x+.25-pad,y+(1-99/256)/2],[x+pad,y+(1-99/256)/2]];
  return [[x + pad, y + pad], [x + 0.25 - pad, y + pad], [x + 0.25 - pad, y + 0.5 - pad], [x + pad, y + 0.5 - pad]];
}

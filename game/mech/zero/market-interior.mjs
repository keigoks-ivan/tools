// 市場東口的便利商店。櫃門、飲料和出口燈箱共用一張小圖集，僅在街角附近繪製。
import { signFont, signKind, onSignType } from '../sign-type.mjs?v=4';
import * as THREE from 'three';

function displayAtlas() {
  const cv=document.createElement('canvas');cv.width=512;cv.height=512;
  const c=cv.getContext('2d');
  const paint=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const gradient=(x,y,w,h,colors)=>{
    const g=c.createLinearGradient(x,y,x+w,y+h);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  };
  paint(0,0,512,512,'#18282d');
  const colors=['#2e91b3','#c58233','#e9bd62','#408473','#ca5843','#ddd8bc','#4e7845'];
  for(let j=0;j<5;j++){
    const y=j*77;
    paint(0,y,512,75,gradient(0,y,0,75,['#abced3','#5b787b','#253434','#172428']));
    for(let i=0;i<27;i++){
      const n=i+27*j, x=2+i*19, col=colors[(Math.floor(i/4)+j*2)%7];
      if((n*23)%19<2)continue;
      const bottle=j===0||j===3,top=y+(bottle?19:24)+(i%3);
      paint(x,top,15,y+65-top,col);
      if(bottle){
        paint(x+3,top-10,9,11,'#cedbdd');paint(x+3,top-12,9,5,col);
        paint(x,top,15,6,'#b1c8c9');paint(x,y+59,15,5,'#b4d1d3');
      }else{
        paint(x,top,15,2,'#d6daca');paint(x,y+62,15,3,'#c8d8de');
      }
      paint(x,top+11,15,5,'#ebefdc');paint(x+5,top+18,6,2,'#f8ddb4');
      paint(x,top,15,y+65-top,gradient(x,top,15,0,['#00101c88','#edffff60','#fff0','#061f2c5c','#0007']));
    }
    paint(0,y+65,512,10,'#20292a');paint(0,y+65,512,2,'#cceeed');
    for(let i=0;i<7;i++)paint(5+i*76,y+68,27,6,i%3?'#dddaca':'#f1b732');
  }
  paint(0,0,512,385,gradient(0,0,245,362,['#bbe9ff65','#d9ffff04','#acd9ff24','#38596b10']));
  const label=(s,y,fg,bg)=>{
    paint(0,y,512,60,bg);c.font=signFont(signKind(s),41,s);
    c.textAlign='center';c.fillStyle=fg;c.fillText(s,256,y+45,498);
  };
  const signs=()=>{
    label('港町ストア',387,'#1c4344','#efeee5');
    label('非常口　↑',449,'#f4fff8','#007252');
    paint(0,449,106,60,'#efeee5');c.fillStyle='#1c4344';c.font=signFont('round',41,'レジ');c.fillText('レジ',53,494,91);
  };
  signs();
  const tex=new THREE.CanvasTexture(cv);
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;onSignType(()=>{signs();tex.needsUpdate=true;});
  return tex;
}

export function marketInterior(scene,map,solid) {
  const root=new THREE.Group();
  root.name='market-east-store';root.visible=false;scene.add(root);
  const batches=[],vertices=[],uv=[];
  const metal=0x415052,steel=0x9ca7a3,dark=0x142329,teal=0x088572,ochre=0xe99331;
  function part(x,y,z,d,h,w,color){batches.push({x,y,z,d,h,w,color});}
  function print(x,y,z,h,w,top,bottom,u=0,v=1){
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      vertices.push(x,y+(b-.5)*h,z+(a-.5)*w);uv.push(u+a*(v-u),1-(b?top:bottom)/512);
    }
  }
  // 滑門旁保留淨空，冷藏櫃有獨立的碰撞面。
  for(const z of [-46.75,-45.02]){
    part(-44.62,1.09,z,.66,2.18,1.69,metal);
    part(-44.975,1.08,z,.055,2.12,1.63,dark);
    print(-45.009,1.17,z,1.78,1.53,2,383,z<-46?0:.44,z<-46?.54:.997);
    for(const side of [-1,0,1])part(-45.02,1.14,z+side*.787,.05,1.96,.037,steel);
    for(const side of [-1,1])part(-45.076,1.12,z+side*.063,.056,.57,.032,metal);
    for(let j=0;j<4;j++)part(-45.011,.087+.031*j,z,.03,.013,1.44,steel);
  }
  solid.add({x0:-45.08,x1:-44.24,z0:-47.61,z1:-44.15,y0:0,y1:2.19,mat:'metal'});
  for(const z of [-46.96,-37.04]){
    part(-44.44,2.72,z,.32,.61,8.03,metal);
    part(-44.62,2.72,z,.05,.51,7.99,teal);
    part(-44.66,2.54,z,.02,.087,8,ochre);
  }
  print(-44.68,2.76,-46.11,.36,2.94,388,445);
  print(-44.68,2.76,-38.72,.36,.68,451,506,.008,.20);
  part(-44.54,2.64,-42,.37,.36,1.35,dark);
  print(-44.74,2.64,-42,.30,1.29,450,508,.21,.79);
  for(const side of [-1,1]){
    part(-44.47,1.2,-42+.973*side,.15,2.4,.083,steel);
    part(-44.56,1.04,-42+.973*side,.055,.22,.095,ochre);
  }
  for(const z of [-45.92,-38.68]){
    part(-47.48,3.21,z,3,.15,.39,steel);
    part(-47.48,3.11,z,2.86,.055,.31,0xf4ffff);
    for(let i=0;i<8;i++)part(-48.8+i*.37,3.08,z,.016,.07,.4,metal);
  }
  // 收銀區與地墊。
  // 收銀機：抽屜、立柱、薄螢幕、鍵盤、刷卡機、發票機
  part(-47.05,1.092,-38.16,.42,.085,.42,dark);part(-47.263,1.092,-38.16,.008,.06,.38,metal);
  part(-46.96,1.24,-38.16,.035,.24,.06,metal);
  part(-47.02,1.44,-38.16,.028,.28,.43,dark);part(-47.036,1.44,-38.16,.004,.25,.39,0x0b5d51);
  for(let i=0;i<4;i++)part(-47.039,1.52-i*.045,-38.2,.002,.014,.26-i*.03,0x9fd6c6);
  part(-47.12,1.143,-38.16,.13,.016,.34,metal);
  part(-46.9,1.1,-37.72,.17,.1,.14,dark);part(-46.9,1.155,-37.72,.05,.012,.09,0xe8e6da);
  part(-47.25,1.085,-38.62,.16,.045,.085,dark);part(-47.27,1.11,-38.62,.07,.004,.065,0x31525a);
  part(-45.5,.055,-42,1.75,.018,2.76,dark);
  for(let i=0;i<14;i++)part(-46.27+.12*i,.067,-42,.015,.008,2.53,metal);
  const boxes=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({roughness:.49,metalness:.32}),batches.length);
  batches.forEach(({x,y,z,d,h,w,color},i)=>{
    boxes.setMatrixAt(i,new THREE.Matrix4().makeScale(d,h,w).setPosition(x,y,z));
    boxes.setColorAt(i,new THREE.Color(color));
  });
  boxes.receiveShadow=true;
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const signs=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:displayAtlas(),color:new THREE.Color(1.22,1.31,1.33)}));
  root.add(boxes,signs);
  for(const [x,y,z,c,i]of [[-46.8,2.93,-45.8,0xc2f6ff,30],[-46.1,2.94,-38.5,0xffe3bc,19],[-44.92,2.51,-42,0x71ffc4,4]]){
    map.lights.push({p:new THREE.Vector3(x,y,z),c,i,d:7});
  }
  return root;
}

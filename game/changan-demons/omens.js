import * as T from 'three';
import { soundtrack } from '../changan/sound.js';

const accents={
  market:[[.38,'gong'],[3.98,'knock1'],[4.69,'swish'],[5.72,'hushCloth']],
  zhuque:[[.56,'cloth'],[3.92,'knock3'],[5.13,'paper'],[6.46,'hushPaper']],
  pingkang:[[1,'qin2'],[2.45,'qin4'],[4.13,'qin1'],[4.91,'qin3'],[5.47,'qin5'],[6.38,'qin2']],
  qujiang:[[.37,'hushWater'],[3.9,'drop'],[5.12,'hushWater'],[6.37,'tileSplash']],
  daming:[[.35,'gate'],[4.05,'hushBell'],[5.73,'glimpse']],
  siege:[[.37,'gate'],[2.6,'drum'],[3.82,'drum'],[4.1,'drum'],[5.12,'drum'],[6.25,'drum'],[6.6,'drum']],
  hanyuan:[[.51,'hushBell'],[3.9,'cloth'],[5.16,'hushCloth'],[6.8,'gong']]
};
const mixers=new WeakMap();
export function foley(audio,id){
  const ctx=audio.context;
  if(!ctx)return ()=>{};
  if(!mixers.has(ctx))mixers.set(ctx,soundtrack(ctx));
  const bus=mixers.get(ctx);
  const track=[...accents[id],[7.21,'warIn'],[8.35,'drum'],[9.61,'drum'],[10.95,'land'],[13.86,'gather'],[17.28,'gong']];
  let last=-1;
  return (t,muted)=>{
    const state=audio.state();
    bus.levels(0,muted||state.muted?0:state.sfx*.86);
    if(!muted)for(const [at,key] of track)if(t>=at&&t-at<.16&&last<at)bus.play(key);
    last=t;
  };
}

function lettering(text,bg,color){
  const page=document.createElement('canvas');
  page.width=256;page.height=512;
  const pen=page.getContext('2d');
  pen.fillStyle=bg;pen.fillRect(0,0,256,512);
  pen.strokeStyle=color;pen.lineWidth=5;
  pen.strokeRect(13,12,230,488);pen.lineWidth=2;pen.strokeRect(22,23,212,466);
  pen.fillStyle=color;pen.textAlign='center';pen.textBaseline='middle';
  pen.font='148px Brush, serif';
  [...text].forEach((s,i)=>pen.fillText(s,128,264+(i-(text.length-1)/2)*160));
  const map=new T.CanvasTexture(page);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function omen(scene,id){
  const root=new T.Group(),motion=[];
  scene.add(root);
  function mesh(shape,material,x,y,z){
    const m=new T.Mesh(shape,material);
    m.position.set(x,y,z);root.add(m);return m;
  }
  const glow=(color,opacity)=>new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,opacity,side:T.DoubleSide,blending:T.AdditiveBlending});
  if(id==='market'){
    for(let n=0;n<5;n++){
      const g=new T.PlaneGeometry(1,1,42,1),p=g.attributes.position;
      const shade=mesh(g,new T.MeshBasicMaterial({color:0x0e0717,transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.68}),4.9,.021+n*.001,17);
      motion.push(t=>{
        const reach=3.6*T.MathUtils.smoothstep(t,.18*n,.18*n+2.83);
        for(let i=0;i<p.count;i++){
          const f=i%43/42;
          const w=.27*(.32+Math.sin(f*Math.PI))*(i<43?1:-1);
          p.setXYZ(i,-reach*f,0,(n-2)*.76*f+.21*Math.sin(f*8+n+t*2)+w);
        }
        p.needsUpdate=true;shade.frustumCulled=false;
      });
    }
  }else if(id==='qujiang'){
    for(let i=0;i<4;i++){
      const ring=mesh(new T.RingGeometry(.98,1,80),glow(0xb5fff6,.8),-9.94,.018,.95);
      ring.rotation.x=-Math.PI/2;
      motion.push(t=>{
        const f=(t*.54+i*.25)%1;
        ring.scale.setScalar(.075+f*1.3);ring.material.opacity=(1-f)*.83;
      });
    }
  }else if(id==='pingkang'){
    for(const [at,key] of accents.pingkang.slice(2)){
      const string=mesh(new T.PlaneGeometry(1.12,.0065),glow(0xffda78,0),-.01,.879,-9.12+(Number(key.at(-1))-3)*.01645);
      string.rotation.x=-1.08;
      motion.push(t=>{
        const x=t+3.7-at;
        string.material.opacity=x<0?0:Math.exp(-x*4);
        string.position.y=.879+string.material.opacity*.014*Math.sin(x*43);
      });
    }
  }else if(id==='daming'){
    const seal=mesh(new T.PlaneGeometry(.204,.31),new T.MeshStandardMaterial({map:lettering('裴','#472816','#fae7a7'),roughness:.6}),0,.076,-9.881);
    seal.rotation.set(-Math.PI/2,0,-.19);
    const light=new T.PointLight(0xffb647,.15,1.1);
    root.add(light);
    motion.push(t=>light.position.set(.32*Math.sin(t*1.8),.18,-9.72));
  }else if(id==='siege'){
    const fire=new T.PointLight(0xff9d46,0,23);
    root.add(fire);fire.position.set(2,5,-28);
    motion.push(t=>fire.intensity=accents.siege.reduce((v,[at])=>{
      const dt=t+3.7-at;
      return dt>0?v+160*Math.exp(-dt*6):v;
    },0));
  }else{
    const banner=id==='hanyuan';
    const tex=lettering(banner?'長安':'軍籍',banner?'#871c12':'#c7a469',banner?'#fbd895':'#2d241a');
    const g=new T.PlaneGeometry(1,1,15,26),pos=g.attributes.position;
    const paper=mesh(g,new T.MeshStandardMaterial({map:tex,side:T.DoubleSide,roughness:.88}),0,0,0);
    if(banner){
      // Hang the top edge from a crossbar while the free hem catches the gusts.
      const bronze=new T.MeshStandardMaterial({color:0x975527});
      mesh(new T.CylinderGeometry(.053,.072,7,12),bronze,49,3.5,17.96);
      mesh(new T.CylinderGeometry(.04,.04,2.34,12),bronze,49,6.56,18).rotation.z=Math.PI/2;
    }
    motion.push(t=>{
      if(banner)paper.position.set(49,6.53,18.09);
      else{
        paper.position.set(-65.16+.18*Math.sin(t*1.9),.31+.29*t+.06*Math.cos(t*3),4.42-.16*t);
        paper.rotation.set(-.44+.27*Math.cos(t*3),.46*Math.sin(t*1.83),-.41+.6*Math.cos(t*2.3));
      }
      for(let i=0;i<pos.count;i++){
        const u=i%16/15,v=Math.floor(i/16)/26;
        const wave=Math.sin(v*6.6-t*4+u*2)+.25*Math.sin(u*15+t*2);
        pos.setXYZ(i,(u-.5)*(banner?1.76:.23),banner?-v*3.31:(.5-v)*.345,v*wave*(banner?.56:.075));
      }
      pos.needsUpdate=true;g.computeVertexNormals();
    });
  }
  return {
    update(t){root.visible=t>=3.7&&t<7.2;if(root.visible)for(const animate of motion)animate(t-3.7)},
    dispose(){
      root.removeFromParent();
      for(const o of root.children){o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()}
    }
  };
}

import * as T from 'three';
import { point } from './director.js';

const {PI,sin,cos,min,max}=Math,tau=PI*2;
const tints={violet:0xb06bff,azure:0x35c4ff,amber:0xff6a24,jade:0x35efb8},gold=0xffcf7a;

function painted(w,h,draw){
  const page=document.createElement('canvas');page.width=w;page.height=h;
  draw(page.getContext('2d'));
  const map=new T.CanvasTexture(page);map.colorSpace=T.SRGBColorSpace;return map;
}
// A thin crescent with a soft halo, for the shadow left behind by a dodge.
const crescent=()=>painted(256,256,c=>{
  const halo=c.createRadialGradient(128,128,20,128,128,126);
  halo.addColorStop(0,'#8a4dff55');halo.addColorStop(1,'#8a4dff00');
  c.fillStyle=halo;c.fillRect(0,0,256,256);
  c.shadowColor='#c79bff';c.shadowBlur=22;c.fillStyle='#fff3ff';
  c.beginPath();c.arc(128,128,88,.35,PI*2-.35);
  c.arc(160,128,70,PI*2-.62,.62,true);c.fill();
});
// Cut paper in the shape of a person, with a red seal on the chest.
const paperMan=()=>painted(160,256,c=>{
  c.fillStyle='#fff6df';c.strokeStyle='#b68a4c';c.lineWidth=3;
  c.beginPath();c.arc(80,44,29,0,7);c.fill();c.stroke();
  c.beginPath();c.moveTo(64,74);c.lineTo(10,104);c.lineTo(16,134);c.lineTo(58,118);c.lineTo(50,176);c.lineTo(32,248);
  c.lineTo(66,248);c.lineTo(80,196);c.lineTo(94,248);c.lineTo(128,248);c.lineTo(110,176);c.lineTo(102,118);c.lineTo(144,134);c.lineTo(150,104);c.lineTo(96,74);
  c.closePath();c.fill();c.stroke();
  c.fillStyle='#b3261a';c.fillRect(64,104,32,38);c.fillStyle='#fff6df';c.font='bold 27px serif';c.textAlign='center';c.fillText('替',80,133);
  c.fillStyle='#2a1c18';for(const x of [69,91]){c.beginPath();c.arc(x,42,3,0,7);c.fill()}
});
const charm=()=>painted(64,128,c=>{
  c.fillStyle='#f6d46a';c.fillRect(4,2,56,124);c.strokeStyle='#b3261a';c.lineWidth=4;c.strokeRect(9,7,46,114);
  c.fillStyle='#b3261a';c.font='bold 34px serif';c.textAlign='center';c.fillText('鎖',32,52);c.fillText('魂',32,94);
});
const flame=()=>painted(64,96,c=>{
  const g=c.createRadialGradient(32,72,1,32,62,38);
  g.addColorStop(0,'#ffe9a0');g.addColorStop(.28,'#ff9a26');g.addColorStop(.7,'#f03a0ccc');g.addColorStop(1,'#ff2a0000');
  c.fillStyle=g;c.beginPath();c.moveTo(32,2);c.bezierCurveTo(44,30,62,44,56,70);c.bezierCurveTo(50,94,14,94,8,70);c.bezierCurveTo(4,48,26,36,32,2);c.fill();
});

export function formArt(small,seal,brush,burst,wave){
  const root=new T.Group(),{cut,line}=brush;
  const board=(map,add)=>new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,...(add?{blending:T.AdditiveBlending}:{})});
  const mesh=(geo,mat)=>{const m=new T.Mesh(geo,mat);m.visible=false;root.add(m);return m};
  const moons=[0,1,2].map(()=>mesh(new T.PlaneGeometry(2.3,2.3).translate(0,1.25,0),board(crescent(),true)));
  const puppet=mesh(new T.PlaneGeometry(1.25,2).translate(0,1,0),board(paperMan()));
  const ward=mesh(new T.PlaneGeometry(2,2).rotateX(-PI/2),new T.MeshBasicMaterial({map:seal,color:tints.azure,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  const halo=mesh(new T.PlaneGeometry(2.6,2.6),board(moons[0].material.map,true));
  const crowd=(map,w,h,add)=>{
    const m=new T.InstancedMesh(new T.PlaneGeometry(w,h),board(map,add),small?30:64);
    m.frustumCulled=false;m.count=0;root.add(m);return m;
  };
  const charms=crowd(charm(),.34,.68),flames=crowd(flame(),.42,.63,true),pose=new T.Object3D();

  function event(e,a){
    const {x,z,radius:r}=e,y=a.world.floor(x,z),color=tints[a.heroProfile.id];
    switch(e.form){
      case 'echo':
        for(const s of [1,-1])cut(x,y+1.05,z,s*1.2,s*.34,r*.82,s*5.3,s>0?color:gold,.24,.46,1,s>0?0:.05);
        wave(x,y+.12,z,r,color,.42);break;
      case 'moonReady':wave(x,y+.14,z,2,color,.5);break;
      case 'moon':
        cut(x,y+.9,z,0,.08,r*.86,6.1,color,.36,.6,1);cut(x,y+1.15,z,2.4,-.1,r*.7,-6.1,gold,.2,.5,1,.04);
        wave(x,y+.12,z,r,gold,.55);break;
      case 'rebound':
        for(let i=0;i<14;i++){const t=i*tau/14;line(x+cos(t),y+.4,z+sin(t),cos(t)*r*.8,.5+.5*(i%3),sin(t)*r*.8,i%3?color:gold,.17,.4,1)}
        wave(x,y+.14,z,r,color,.5);wave(x,y+.14,z,r*.6,gold,.36);burst(x,y+1,z,26);break;
      case 'rift':
        for(let i=0;i<7;i++){const t=i*2.4,d=r*(.2+.12*i);line(x+d*cos(t),y,z+d*sin(t),.25*cos(t),2.1+.9*sin(i*5)**2,.25*sin(t),i%3?color:gold,.2,.5,1,i*.012)}
        wave(x,y+.1,z,r,color,.36);burst(x,y+.5,z,10);break;
      case 'bastionSet':wave(x,y+.14,z,r,gold,.6);break;
      case 'bastion':if(e.hits)wave(x,y+.5,z,r,color,.34);break;
      case 'wildfire':
        for(let i=0;i<9;i++){const t=i*tau/9;line(x,y+.4,z,cos(t)*r*.85,1+.8*(i%3),sin(t)*r*.85,i%3?color:gold,.25,.42,1)}
        wave(x,y+.12,z,r,color,.36);burst(x,y+.9,z,18);break;
      case 'swallow':cut(x,y+1.05,z,e.facing||0,.5,.95,3.3,color,.24,.28);break;
      case 'ember':
        for(let i=0;i<5;i++){const t=i*tau/5;line(x,y+.7,z,cos(t)*r*1.3,1.2,sin(t)*r*1.3,i%2?color:gold,.17,.36,1)}
        burst(x,y+1,z,8);break;
      case 'bind':wave(x,y+.14,z,r,color,.7);wave(x,y+.14,z,r*.55,gold,.5);break;
      case 'flockAim':wave(x,y+.12,z,r,color,.5);break;
      case 'flock':
        for(let i=0;i<9;i++){const t=i*2.4,d=r*Math.sqrt((i+.5)/9);line(x+d*cos(t)-.5,y+5.4,z+d*sin(t),.6,-5.5,0,i%3?color:gold,.1,.32,1,i*.012)}
        wave(x,y+.12,z,r,color,.36);break;
      case 'decoySet':burst(x,y+1,z,8);break;
      case 'decoy':
        for(let i=0;i<12;i++){const t=i*tau/12;line(x,y+1,z,cos(t)*r*.85,.4+.8*(i%3),sin(t)*r*.85,i%2?0xfff0cf:color,.19,.42,1)}
        wave(x,y+.12,z,r,color,.46);burst(x,y+1,z,24);break;
    }
  }
  function place(m,x,y,z,yaw){m.visible=true;m.position.set(x,y,z);m.rotation.set(0,-yaw,0)}
  function swarm(m,list,yaw,lay){
    m.count=min(list.length,small?30:64);
    for(let i=0;i<m.count;i++){pose.rotation.set(0,-yaw,0);pose.scale.setScalar(1);lay(pose,list[i]);pose.updateMatrix();m.setMatrixAt(i,pose.matrix)}
    if(m.count)m.instanceMatrix.needsUpdate=true;
    m.visible=m.count>0;
  }
  function update(a,t,w,warn,yaw){
    const f=a.mastery;
    for(const m of [...moons,puppet,ward,halo])m.visible=false;
    charms.visible=flames.visible=false;
    if(!f?.list.length||a.done)return;
    f.echoes.slice(-3).forEach((q,i)=>{
      const k=(t-q.born)/(q.until-q.born),y=w.floor(q.x,q.z);
      place(moons[i],q.x,y,q.z,yaw);
      moons[i].scale.setScalar(.75+.4*k);moons[i].material.opacity=min(1,k*4);
      warn(q.x,y,q.z,3.3*min(1,.3+k),tints.violet);
    });
    const q=point(a.hero),up=(a.hero.height||0)+(a.mounted?.75:0);
    if(f.ready){
      // Behind the shoulders, so it never hides the blade.
      place(halo,q.x+.45*sin(yaw),q.y+up+1.25,q.z-.45*cos(yaw),yaw);
      halo.material.opacity=.7+.2*sin(t*6);halo.rotation.z=t*.8;
    }
    const d=f.decoy;
    if(d){
      const left=d.until-t,y=w.floor(d.x,d.z);
      place(puppet,d.x,y+.04*Math.abs(sin(t*9)),d.z,yaw);
      puppet.rotation.z=.13*sin(t*(left<.7?34:11));puppet.scale.setScalar(left<.25?1+(.25-left)*2:1);
      warn(d.x,y,d.z,3.2*(1-left/2.4),tints.jade);
    }
    const s=f.ward;
    if(s&&t-s.since>.35&&a.enemies.length){
      const k=s.set?1:min(1,(t-s.since)/1.4);
      ward.visible=true;ward.position.set(s.x,w.floor(s.x,s.z)+.1,s.z);ward.rotation.y=t*.4;ward.scale.setScalar(3*k);
      ward.material.opacity=s.set?.85+.15*sin(t*5):.3*k;
    }
    if(f.has('bind'))swarm(charms,a.enemies.filter(e=>e.bound>t&&e.hp>0),yaw,(p,e)=>{
      const o=point(e);p.position.set(o.x-.42*sin(yaw),o.y+(e.role==='boss'?2.2:1.45),o.z+.42*cos(yaw));p.rotation.z=.08*sin(t*5+e.id);
    });
    if(f.has('ember')){
      // One flame over each head. It grows with every mark.
      swarm(flames,a.enemies.filter(e=>e.flame&&e.hp>0),yaw,(p,e)=>{
        const o=point(e),k=.5+.2*e.flame;
        p.position.set(o.x,o.y+(e.role==='boss'?3:2.1)+.04*sin(t*8+e.id),o.z);
        p.scale.set(k,k*(1.15+.16*sin(t*13+e.id)),1);
      });
    }
  }
  return {root,event,update};
}

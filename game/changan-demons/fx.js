import { armyLimit } from './thousand.js';
import { breeze } from './breeze.js';
import { brocade } from './festival.js';
import { X,Z,point } from './director.js';
import * as T from 'three';
import { arts } from './arts.js';
import { luoArt } from './luo-art.js';
import { jinArt } from './jin-art.js';
import { liangArt } from './liang-art.js';
import { dunArt } from './dun-art.js';
import { formArt } from './forms-art.js';

function cloth(label,blue=false){
  const canvas=document.createElement('canvas');
  canvas.width=192;canvas.height=384;
  const c=canvas.getContext('2d');
  brocade(c,canvas.width,canvas.height,label,blue);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function effects(small){
  const root=new T.Group(),flags=[],effects=[],warnings=[];
  const stage=new T.Group();root.add(stage);
  const techniques=arts(stage,small);
  const props=[luoArt(small),jinArt(small),liangArt(small),dunArt(small)];
  for(const part of props)root.add(part.root);
  const mesh=(geo,mat,parent=root)=>{
    const m=new T.Mesh(geo,mat);parent.add(m);return m;
  };
  const brass=new T.MeshStandardMaterial({color:0xc28a49,metalness:.6,roughness:.42});
  const ring=new T.RingGeometry(.93,1,64).rotateX(-Math.PI/2);
  const flat=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide});
  const third=cloth('參'),safe=cloth('鎮',true);
  const seal=new T.CanvasTexture(sealPattern());
  const medallion=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2);
  const crest=new T.MeshBasicMaterial({map:seal,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  function sealPattern(){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=320;
    const c=canvas.getContext('2d');
    c.translate(160,160);
    c.strokeStyle=c.fillStyle='#ffffff';
    for(const r of [110,115,139,151]){
      c.lineWidth=r===139?4:1.5;
      c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.stroke();
    }
    for(let i=0;i<48;i++){
      c.rotate(Math.PI/24);c.fillRect(-2,-148,4,6);
      c.save();c.translate(0,-127);c.rotate(Math.PI/4);c.strokeRect(-4,-4,8,8);c.restore();
      if(i%4===0){
        c.beginPath();c.moveTo(0,-55);c.bezierCurveTo(-8,-78,-33,-82,0,-106);
        c.bezierCurveTo(33,-82,8,-78,0,-55);c.stroke();
      }
    }
    return canvas;
  }
  for(const label of ['壹','貳','王']){
    const group=new T.Group();root.add(group);
    const mast=mesh(new T.CylinderGeometry(.038,.06,4.6,7),brass,group);mast.position.y=2.3;
    const crown=mesh(new T.OctahedronGeometry(.17),brass,group);crown.scale.y=2;crown.position.y=4.77;
    const flag=mesh(new T.PlaneGeometry(1.14,2.46,12,5).translate(.57,0,0),new T.MeshBasicMaterial({map:cloth(label),side:T.DoubleSide,transparent:true,depthWrite:false}),group);
    flag.position.y=3.01;
    const foot=mesh(medallion,crest.clone(),group);foot.position.y=.085;
    const circle=mesh(ring,flat(0xff6644,.87),group);
    circle.position.y=.08;
    flags.push({group,mast,crown,flag,foot,circle,map:flag.material.map});
  }
  const jewel=mesh(new T.OctahedronGeometry(.42),new T.MeshStandardMaterial({color:0xffd686,emissive:0x996428,metalness:.75}));
  const orbit=mesh(new T.TorusGeometry(.57,.018,5,36),flat(0xffdc88),jewel);
  const coin=mesh(medallion,crest,jewel);coin.rotation.x=Math.PI/2;coin.scale.setScalar(.79);
  crest.color.setHex(0xffc356);crest.side=T.DoubleSide;
  const star=new T.OctahedronGeometry(1),dummy=new T.Object3D();
  const contact=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 q;void main(){gl_FragColor=vec4(.035,.018,.054,.6*pow(max(0.,1.-dot(q,q)),2.));}'}),armyLimit+1);
  contact.frustumCulled=false;root.add(contact);
  // Qujiang's tide: a sheet that climbs the bank and a line showing how far it will reach.
  const columns=64;
  function ribbon(rows,color,opacity){
    const g=new T.BufferGeometry(),index=[];
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(columns*rows*3),3).setUsage(T.DynamicDrawUsage));
    for(let r=0;r<rows-1;r++)for(let i=0;i<columns-1;i++){
      const n=r*columns+i;
      index.push(n,n+columns,n+1,n+1,n+columns,n+columns+1);
    }
    g.setIndex(index);
    const m=mesh(g,flat(color,opacity));
    m.frustumCulled=m.visible=false;
    return m;
  }
  const sheet=ribbon(3,0x2f8294,.72),foam=ribbon(2,0xe9fbff,.85),reach=ribbon(2,0x8fe9ff,.4);
  function water(a,t,w){
    const s=a.tide;
    sheet.visible=foam.visible=!!s&&s.level>.01;
    reach.visible=!!s;
    if(!s)return;
    function lay(m,rows){
      const v=m.geometry.attributes.position;
      for(let i=0;i<columns;i++){
        const at=i*(s.shore.length-1)/(columns-1),k=Math.min(s.shore.length-2,Math.floor(at));
        const x=s.west+at,z=s.shore[k]+(s.shore[k+1]-s.shore[k])*(at-k);
        rows.forEach(([depth,lift],r)=>{
          const edge=z+depth;
          v.setXYZ(r*columns+i,x,w.floor(x,edge)+lift,edge);
        });
      }
      v.needsUpdate=true;
    }
    const edge=s.depth*s.level,roll=.05*Math.sin(t*7);
    if(sheet.visible){
      lay(sheet,[[-2.5,.3],[edge*.6,.4+roll],[edge,.2]]);
      lay(foam,[[edge-.5,.34+roll],[edge,.22]]);
    }
    const width=s.warn?.3+.1*Math.sin(t*12):.12;
    lay(reach,[[s.depth-width,.16],[s.depth,.16]]);
    reach.material.color.setHex(s.warn?0xff5a2e:0x8fe9ff);
    reach.material.opacity=s.warn?.95:.5;
  }
  // The war drum that drives the shield wall.
  const drum=new T.Group(),hide=new T.MeshStandardMaterial({color:0xe8cf9f,roughness:.8});
  const shell=new T.Mesh(new T.CylinderGeometry(.62,.62,.8,20).rotateX(Math.PI/2),new T.MeshStandardMaterial({color:0x9c2a1c,roughness:.55}));
  shell.position.y=1.35;drum.add(shell);
  for(const k of [-1,1]){
    const skin=new T.Mesh(new T.CircleGeometry(.6,20),hide);
    skin.position.set(0,1.35,k*.405);if(k<0)skin.rotation.y=Math.PI;
    const leg=new T.Mesh(new T.BoxGeometry(.11,1.9,.11),new T.MeshStandardMaterial({color:0x56301d}));
    leg.position.set(k*.68,.95,0);drum.add(skin,leg);
  }
  drum.traverse(o=>{if(o.isMesh)o.castShadow=true});
  drum.visible=false;root.add(drum);
  // The same token in a son's hand and a father's.
  const painted=(w,h,draw)=>{
    const page=document.createElement('canvas');page.width=w;page.height=h;
    draw(page.getContext('2d'));
    const map=new T.CanvasTexture(page);map.colorSpace=T.SRGBColorSpace;return map;
  };
  const token=new T.Mesh(new T.BoxGeometry(.4,.62,.05),new T.MeshBasicMaterial({map:painted(128,200,c=>{
    c.fillStyle='#e9b85c';c.fillRect(0,0,128,200);c.strokeStyle='#6f3414';c.lineWidth=8;c.strokeRect(9,9,110,182);
    c.fillStyle='#5a2110';c.font='92px serif';c.textAlign='center';c.textBaseline='middle';c.fillText('令',64,106);
  })}));
  // Tall lacquered shields. They show at a glance which side of the rank is closed.
  const shields=new T.InstancedMesh(new T.BoxGeometry(1.02,1.62,.08),new T.MeshStandardMaterial({roughness:.6,map:painted(128,204,c=>{
    c.fillStyle='#7f2319';c.fillRect(0,0,128,204);c.strokeStyle='#e0ad5b';c.lineWidth=9;c.strokeRect(7,7,114,190);
    c.lineWidth=4;c.strokeRect(20,20,88,164);c.fillStyle='#e0ad5b';
    c.beginPath();c.arc(64,102,25,0,7);c.fill();c.fillStyle='#3c1a12';c.beginPath();c.arc(64,102,12,0,7);c.fill();
    for(const y of [46,158])for(const x of [38,64,90]){c.fillStyle='#e0ad5b';c.beginPath();c.arc(x,y,4,0,7);c.fill()}
  })}),7);
  shields.castShadow=true;shields.frustumCulled=false;root.add(shields);
  token.visible=false;root.add(token);
  // Daybreak: a column that thins as its time runs out.
  const beam=new T.Mesh(new T.CylinderGeometry(.86,1,11,40,1,true).translate(0,5.5,0),new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending,uniforms:{power:{value:0}},
    vertexShader:'varying vec2 q;varying vec3 n,e;void main(){q=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader:'uniform float power;varying vec2 q;varying vec3 n,e;void main(){float edge=abs(dot(normalize(n),normalize(e)));gl_FragColor=vec4(1.,.8,.44,power*.3*edge*pow(1.-q.y,1.5));}'}));
  const pool=new T.Mesh(new T.CircleGeometry(1,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffd684,transparent:true,opacity:.24,depthWrite:false,blending:T.AdditiveBlending}));
  beam.frustumCulled=false;beam.visible=pool.visible=false;root.add(beam,pool);
  // Stones that hold a company's names. Each blow of the beast's own lightning opens them further.
  const slabs=[0,1,2].map(n=>new T.MeshStandardMaterial({roughness:.85,map:painted(192,384,c=>{
    c.fillStyle='#57575c';c.fillRect(0,0,192,384);
    for(let i=0;i<900;i++){c.fillStyle=i%2?'#66666a44':'#3d3d4444';c.fillRect(i*71%192,i*127%384,3,3)}
    c.strokeStyle='#2d2b30';c.lineWidth=7;c.strokeRect(10,10,172,364);
    c.fillStyle='#d8b978';c.font='46px serif';c.textAlign='center';c.fillText('鎖名',96,66);
    c.font='21px serif';c.fillStyle='#c3b69a';
    const names='張王李趙陳劉裴沈崔盧鄭韋杜柳薛';
    for(let x=0;x<5;x++)for(let y=0;y<11;y++)c.fillText(names[(x*4+y*7)%15],34+x*31,106+y*24);
    for(let k=0;k<n;k++){
      const line=[[k?150:40,0]];for(let i=1;i<9;i++)line.push([96+(k?-1:1)*(i*13-56)+(i%2?17:-13),i*48]);
      for(const [w,color] of [[13,'#ff9a3c'],[5,'#fff0b4']]){c.strokeStyle=color;c.lineWidth=w;c.beginPath();line.forEach(([x,y])=>c.lineTo(x,y));c.stroke()}
    }
  })}));
  const block=new T.MeshStandardMaterial({color:0x4b4a4e,roughness:.95});
  const steles=[0,1,2].map(()=>{
    const g=new T.Group(),slab=new T.Mesh(new T.BoxGeometry(1.25,2.5,.34).translate(0,1.25,0),slabs[0]),base=new T.Mesh(new T.BoxGeometry(1.75,.42,.95),block);
    slab.position.y=.4;base.position.y=.2;slab.castShadow=base.castShadow=true;
    const chips=[0,1,2,3,4].map(i=>{const m=new T.Mesh(new T.BoxGeometry(.5+.1*(i%3),.26,.36),block);m.position.set(1.3*Math.cos(i*1.3),.14,1.1*Math.sin(i*1.3));m.rotation.set(.2*i,i,.15);g.add(m);return m});
    g.add(slab,base);g.visible=false;root.add(g);return {g,slab,chips};
  });
  // Pingkang's one honest clue: the true player's shadow has fox ears.
  const shade=mesh(new T.PlaneGeometry(1.9,3.1).translate(0,1.4,0).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({map:foxShadow(),transparent:true,opacity:.82,depthWrite:false}));
  function foxShadow(){
    const canvas=document.createElement('canvas');
    canvas.width=160;canvas.height=256;
    const c=canvas.getContext('2d');
    c.filter='blur(2px)';c.fillStyle='#0b0612';
    c.beginPath();c.moveTo(48,246);c.quadraticCurveTo(50,150,62,104);c.lineTo(98,104);
    c.quadraticCurveTo(110,150,112,246);c.fill();
    c.beginPath();c.ellipse(80,76,23,27,0,0,7);c.fill();
    for(const d of [-1,1]){
      c.beginPath();c.moveTo(80+d*4,56);c.lineTo(80+d*24,14);c.lineTo(80+d*25,74);c.fill();
      c.beginPath();c.moveTo(80+d*26,232);c.quadraticCurveTo(80+d*82,190,80+d*60,116);
      c.quadraticCurveTo(80+d*58,180,80+d*24,200);c.fill();
    }
    return new T.CanvasTexture(canvas);
  }
  // The seven-string qin of Pingkang: on its stand, on the hero's back or dropped.
  const qin=new T.Group();root.add(qin);
  const board=mesh(new T.BoxGeometry(.23,.06,1.18),new T.MeshStandardMaterial({color:0x5b2a1c,roughness:.36}),qin);
  const tail=mesh(new T.BoxGeometry(.17,.062,.24),board.material,qin);tail.position.z=.66;
  const silk=new T.MeshBasicMaterial({color:0xffe9bd});
  const strings=Array.from({length:7},(_,i)=>{
    const s=mesh(new T.BoxGeometry(.006,.008,1.2),silk,qin);
    s.position.set((i-3)*.025,.037,.05);
    return s;
  });
  const studs=new T.InstancedMesh(new T.CylinderGeometry(.008,.008,.01,8),silk,13);qin.add(studs);
  for(let i=0;i<13;i++)studs.setMatrixAt(i,new T.Matrix4().makeTranslation(.1,.034,-.48+i*.08));
  const wind=breeze(root,small);
  const sparks=new T.InstancedMesh(star,flat(0xffcf76),400);
  sparks.frustumCulled=false;root.add(sparks);
  const embers=new T.InstancedMesh(star,flat(0xff9a36,.91),192);
  embers.frustumCulled=false;root.add(embers);
  const trail=[];
  const random=Math.random;
  function burst(x,y,z,n){
    for(let i=0;i<n;i++){
      const a=random()*6.28,s=3+random()*6;
      trail.push({x,y,z,vx:s*Math.sin(a),vy:random()*7-1,vz:s*Math.cos(a),t:0});
    }
    if(trail.length>400)trail.splice(0,trail.length-400);
  }
  function wave(x,y,z,r,color,life){
    const m=mesh(ring,flat(color));
    m.position.set(x,y,z);
    m.material.blending=T.AdditiveBlending;
    effects.push({m,r,t:0,life});
  }
  const masterwork=formArt(small,seal,techniques.brush,burst,wave);
  root.add(masterwork.root);
  function event(e,a){
    if(e.type==='blast'){wave(e.x,a.world.floor(e.x,e.z)+.14,e.z,e.radius,a.area.color,.45);burst(e.x,1,e.z,32);return}
    if(e.type==='aid'){burst(e.target.x,e.target.y+.9,e.target.z,14);return}
    if(e.type==='form'){masterwork.event(e,a);return}
    techniques.event(e,a);
  }
  function update(a,dt,p,yaw){
    techniques.update(a,dt,p,yaw);
    const t=a.time,w=a.world;
    flags.forEach(({group,flag,foot,circle,map},i)=>{
      if(a.road||a.area.capital||a.area.rush){group.visible=false;return}
      const f=a.posts[i]||a.throne;
      flag.material.map=i===2&&a.area.defense?third:f.taken?safe:map;
      group.visible=a.area.defense||(i!==2?!f.hidden:a.posts.every(post=>post.taken)&&!a.mission&&!a.done);
      const local=!a.area.defense&&i<2;
      group.scale.setScalar(local?f.active?.69:.48:1);
      foot.visible=!local||f.active;
      group.position.set(f.x,w.floor(f.x,f.z),f.z);
      flag.material.color.setHex(f.taken?0x5affce:i===2&&!a.area.defense?0xbd89ff:0xffffff);
      circle.material.color.setHex(f.alert?0xff371a:a.area.defense||f.taken?0x6cf2cf:0xf6ad47);
      foot.material.color.copy(circle.material.color);
      foot.rotation.y=t*.37;
      foot.scale.setScalar(1.8+.067*Math.sin(t*3));
      circle.visible=!!f.alert;
      circle.scale.setScalar(1.8+.086*Math.sin(t*7));
      const v=flag.geometry.attributes.position;
      for(let j=0;j<v.count;j++)v.setZ(j,v.getX(j)*.21*Math.sin(6*t-5*v.getX(j)+v.getY(j)));
      v.needsUpdate=true;
    });
    jewel.visible=!!a.relic;
    if(a.relic){
      const {x,z}=a.relic;
      jewel.position.set(x,w.floor(x,z)+1.4+.16*Math.sin(t*3),z);jewel.rotation.y=t;orbit.rotation.x=t*2;
    }
    let count=0;
    function warn(x,y,z,r,color){
      const m=warnings[count]??=mesh(ring,flat(color));
      m.visible=true;m.position.set(x,y+.09,z);m.scale.setScalar(r);m.material.color.setHex(color);count++;
    }
    for(const q of a.bells||[]){
      warn(q.x,0,q.z,4,q.color);
      if(q.sign===a.sequence[0])warn(q.x,0,q.z,3+.6*Math.sin(t*6),0xfff3ba);
    }
    for(const q of a.echoes||[]){
      const c=q.sign==='東'?0xffc15c:0x74e8ff;
      warn(q.x,w.floor(q.x,q.z),q.z,4,c);
      warn(q.x,w.floor(q.x,q.z),q.z,3.5+.25*Math.sin(t*5),c);
    }
    for(const s of a.spots||[])warn(s.x,w.floor(s.x,s.z),s.z,s.radius,s.color);
    for(const e of a.wards||[]){
      const q=point(e);
      warn(q.x,q.y,q.z,1.45,0xffcd4e);
    }
    water(a,t,w);
    drum.visible=!!a.drum;
    if(a.drum){
      const {x,z,beat}=a.drum,f=a.wall.facing,near=Math.max(0,1-(beat-t)/.5),px=x-1.2*Math.sin(f),pz=z+1.2*Math.cos(f);
      drum.position.set(px,w.floor(px,pz),pz);
      drum.rotation.y=Math.PI/2-f;
      drum.scale.setScalar(1+.07*near);
    }
    shields.count=0;
    for(const e of a.wall?.men||[])if(e.hp>0){
      const q=point(e);
      dummy.position.set(q.x+.62*Math.cos(e.facing),q.y+.87,q.z+.62*Math.sin(e.facing));
      dummy.rotation.set(-.07,Math.PI/2-e.facing,0,'YXZ');dummy.scale.setScalar(1);
      dummy.updateMatrix();shields.setMatrixAt(shields.count++,dummy.matrix);
    }
    shields.instanceMatrix.needsUpdate=true;
    const l=a.light;
    beam.visible=pool.visible=!!l;
    if(l){
      const k=Math.min(1,(t-l.from)/.5,(l.until-t)/.8);
      beam.position.set(l.x,l.y,l.z);beam.scale.set(l.radius,1,l.radius);beam.material.uniforms.power.value=Math.max(0,k);
      pool.position.set(l.x,l.y+.06,l.z);pool.scale.setScalar(l.radius);pool.material.opacity=.24*Math.max(0,k);
      if(!a.mission)warn(l.x,l.y,l.z,l.radius,0xffe7a0);
      // Where it will break through next, shown just before it moves.
      if(l.next&&l.until-t<2)warn(l.next.x,l.next.y,l.next.z,l.radius*(.8+.2*Math.sin(t*9)),0xffe7a0);
    }
    steles.forEach(({g,slab,chips},i)=>{
      const s=a.steles?.[i];
      g.visible=!!s;
      if(!s)return;
      const gone=s.cracks>2;
      g.position.set(s.x,w.floor(s.x,s.z),s.z);
      slab.material=slabs[Math.min(2,s.cracks)];
      slab.scale.y=gone?.22:1;slab.rotation.z=gone?.12:.03*s.cracks;
      for(const m of chips)m.visible=gone;
    });
    token.visible=!!a.token;
    if(a.token){
      const q=point(a.hero);
      token.position.set(q.x,q.y+2.35+.05*Math.sin(t*4),q.z);
      token.rotation.y=t*1.6;
    }
    for(const s of a.lost||[])if(s.state==='wait')warn(s.x,s.y,s.z,1.1+.1*Math.sin(t*4),0xbdf3ff);
    shade.visible=false;
    for(const e of a.guises||[]){
      const q=point(e);
      if(e.truth){
        shade.visible=true;
        shade.position.set(q.x,q.y+.07,q.z);
        shade.rotation.y=-1.12+.05*Math.sin(t*1.7);
      }
      warn(q.x,q.y,q.z,1.25,0x8fe6f5);
    }
    qin.visible=!!a.qin;
    if(a.qin){
      const left=a.mission?a.strings:a.notes??a.strings;
      strings.forEach((s,i)=>s.visible=i<left);
      if(a.qin.carried){
        const back=a.hero.facing+Math.PI,q=point(a.hero);
        qin.position.set(q.x+.2*Math.cos(back),q.y+(a.hero.height||0)+(a.mounted?1.98:1.2),q.z+.2*Math.sin(back));
        qin.rotation.set(-1.16,Math.PI/2-a.hero.facing,0,'YXZ');
      }else{
        const {x,z}=a.qin,y=w.floor(x,z);
        qin.position.set(x,y+.38+.04*Math.sin(t*3),z);
        qin.rotation.set(.12,t*.5,0);
        warn(x,y,z,1.1+.15*Math.sin(t*6),0xffd98c);
      }
    }
    if(a.mission)for(const m of [a.mission,a.alternate]){
      if(!m)continue;
      const y=w.floor(m.x,m.z);
      if(!m.active||m.kind==='hold')warn(m.x,y,m.z,m.radius,m.color||0x58ffe0);
      if(m.active&&m.kind==='hold')warn(m.x,y,m.z,m.radius*m.progress/m.goal,0xffdc8b);
      if(m.captain){
        const q=point(m.captain);
        warn(q.x,q.y,q.z,1.3,0xffcf46);
      }
    }
    if(a.cart&&!a.cart.safe){
      const {x:cx=0,z:cz=0}=a.cart,cy=w.floor(cx,cz);
      warn(cx,cy,cz,a.cart.radius,0x58ffe0);
      warn(cx,cy,cz,a.cart.radius*a.cart.progress/100,0xffdc8b);
    }
    embers.count=0;
    for(const zone of a.hazards){
      const {x,z,radius}=zone;
      if(zone.flame){
        const n=small?12:24,y=w.floor(x,z);
        for(let i=0;i<n&&embers.count<192;i++){
          const u=(i*.618+t*1.35)%1,angle=i*2.4+.23*t,r=radius*(.48+.45*Math.sin(i*13)**2);
          dummy.position.set(x+r*Math.cos(angle)+u*.22,y+.12+u*u*1.6,z+r*Math.sin(angle));
          dummy.scale.set(.13*(1-u),(.25+.25*Math.sin(i+t*6)**2)*(1-u),.11*(1-u));
          dummy.rotation.set(.14*Math.sin(angle),angle,-.22);
          dummy.updateMatrix();embers.setMatrixAt(embers.count++,dummy.matrix);
        }
      }
      warn(x,w.floor(x,z),z,radius,0xff2e15);
      warn(x,w.floor(x,z),z,radius*Math.max(.01,1-(zone.until-t)/1.6),0xffb351);
    }
    embers.visible=embers.count>0;
    if(embers.visible)embers.instanceMatrix.needsUpdate=true;
    contact.count=0;
    for(const e of [a.hero,...a.enemies]){
      if(e.guise&&!e.truth)continue;
      const x=X(e.x),z=Z(e.y);
      dummy.position.set(x,e.ground+.055,z);dummy.scale.set(.84,1,.65);
      dummy.rotation.set(0,0,0);dummy.updateMatrix();contact.setMatrixAt(contact.count++,dummy.matrix);
      if(e===a.riposte?.owner)warn(x,e.ground,z,1.12,0xffff88);
      else if(e.action==='telegraph')warn(x,e.ground,z,e.range/60,0xff4422);
    }
    if(a.riposte){
      const {x,z,radius,until,duration}=a.riposte,y=w.floor(x,z);
      warn(x,y,z,radius,0xff4525);
      warn(x,y+.02,z,radius*Math.max(.01,(until-t)/duration),0xffdf69);
    }
    contact.instanceMatrix.needsUpdate=true;
    for(const part of props)part.update(a,t,w,warn,dt,yaw);
    masterwork.update(a,t,w,warn,yaw);
    for(let i=count;i<warnings.length;i++)warnings[i].visible=false;
    for(let i=effects.length-1;i>=0;i--){
      const f=effects[i],v=(f.t+=dt)/f.life,m=f.m;
      if(v>=1){root.remove(m);m.material.dispose();effects.splice(i,1);continue}
      m.material.opacity=(1-v)*.92;m.scale.setScalar(f.r*(.48+.62*Math.sqrt(v)));
    }
    sparks.count=0;
    for(let i=trail.length-1;i>=0;i--){
      const b=trail[i];b.t+=dt;
      if(b.t>.36){trail.splice(i,1);continue}
      b.vy-=21*dt;
      dummy.position.set(b.x+=b.vx*dt,b.y+=b.vy*dt,b.z+=b.vz*dt);
      dummy.scale.set(.025,.025,.21*(1-b.t/.36));
      dummy.lookAt(b.x+b.vx,b.y+b.vy,b.z+b.vz);dummy.updateMatrix();sparks.setMatrixAt(sparks.count++,dummy.matrix);
    }
    sparks.instanceMatrix.needsUpdate=true;
    wind(a.area.rush?'daming':a.area.music||a.area.id,t,p);
  }
  // Fade just the banner between the lens and the hero. The ground
  // marker stays readable while fighting directly beneath a post.
  function sight(eye,p){
    const dx=eye.x-p.x,dz=eye.z-p.z,d=Math.max(.001,Math.hypot(dx,dz));
    for(const {group,mast,crown,flag} of flags){
      if(!group.visible)continue;
      const x=group.position.x-p.x,z=group.position.z-p.z;
      const along=(x*dx+z*dz)/d,across=Math.abs(x*dz-z*dx)/d;
      const cover=T.MathUtils.smoothstep(along,-1.15,.1)*(1-T.MathUtils.smoothstep(across,1,1.9));
      flag.material.opacity=along>d+.9?1:1-.93*cover;
      mast.visible=crown.visible=flag.material.opacity>.24;
    }
  }
  function clear(){
    techniques.clear();
    for(const {m} of effects){root.remove(m);m.material.dispose()}
    trail.length=effects.length=0;
  }
  return {root,stage,update,event,sight,clear,shot:techniques.shot};
}

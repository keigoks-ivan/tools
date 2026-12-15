import * as T from 'three';

// Props and effects for the redesigned Luoyang battle. Every part is built the first
// time its field shows up in the battle object, so other battles pay nothing.
const {PI,sin,cos,hypot,min,max,abs}=Math;
const FONT='Brush, "Kaiti TC", "STKaiti", serif';
const X=x=>(x-640)/60,Z=y=>(y-500)/60;
const UP=new T.Vector3(0,1,0);

function painted(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;
}
const seeded=n=>()=>(n=(n*16807)%2147483647)/2147483647;

export function luoArt(small){
  const root=new T.Group();root.name='luo-art';
  const parts={};
  const cube=new T.BoxGeometry(1,1,1),ball=new T.SphereGeometry(1,14,10),pipe=new T.CylinderGeometry(1,1,1,8);
  const standard=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.82,...extra});
  const mesh=(geo,mat,parent,x=0,y=0,z=0,sx=1,sy=1,sz=1)=>{
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  };
  // A round rod between two points.
  const rod=(parent,mat,a,b,r)=>{
    const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),len=d.length();
    const m=new T.Mesh(pipe,mat);m.scale.set(r,len,r);
    m.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    m.quaternion.setFromUnitVectors(UP,d.normalize());m.castShadow=true;parent.add(m);return m;
  };
  const timber=painted(64,128,(c,w,h)=>{
    c.fillStyle='#7b573b';c.fillRect(0,0,w,h);
    const r=seeded(11);
    for(let i=0;i<70;i++){c.fillStyle=r()>.5?'#5d3f2a66':'#9a73513a';c.fillRect(r()*w,r()*h,1+r()*2,10+r()*50)}
  });
  const wood=standard(0xffffff,{map:timber});
  const stoneMat=standard(0x4f483f,{roughness:.95});
  const bronze=(c=0xd9b878)=>new T.MeshStandardMaterial({color:c,metalness:.5,roughness:.52,side:T.DoubleSide,map:painted(128,128,(g,w,h)=>{
    g.fillStyle='#caa56e';g.fillRect(0,0,w,h);
    const r=seeded(5);
    for(let i=0;i<160;i++){g.fillStyle=r()>.55?'#4f8a7a55':'#3b2a1a55';g.fillRect(r()*w,r()*h,2+r()*5,1+r()*3)}
    g.strokeStyle='#3b2a1a88';g.lineWidth=2;
    for(const y of [40,52]){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()}
    g.beginPath();for(let x=0;x<w;x+=8){g.lineTo(x,46);g.lineTo(x+4,46);g.lineTo(x+4,43);g.lineTo(x+8,43)}g.stroke();
  })});
  // Soft sprite textures shared by flames, smoke and halos.
  const puff=painted(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(.5,'rgba(255,255,255,.22)');g.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  const flameTex=painted(64,128,c=>{
    const g=c.createRadialGradient(32,92,2,32,84,56);
    g.addColorStop(0,'rgba(255,214,130,.95)');g.addColorStop(.35,'rgba(255,140,50,.7)');g.addColorStop(1,'rgba(200,50,10,0)');
    c.fillStyle=g;
    c.beginPath();c.moveTo(10,110);c.bezierCurveTo(0,70,26,56,32,6);c.bezierCurveTo(40,50,64,70,54,110);c.bezierCurveTo(44,128,20,128,10,110);c.fill();
  });

  /* ---- 1. the grain cart ---- */
  function buildCart(){
    const g=new T.Group(),body=new T.Group();g.add(body);
    const dark=standard(0x4d3322),ox=standard(0xe0c8a8,{roughness:.92,map:painted(64,64,(c,w,h)=>{c.fillStyle='#86613f';c.fillRect(0,0,w,h);const q=seeded(4);for(let n=0;n<90;n++){c.fillStyle=q()>.5?'#5a3f2850':'#a8845a50';c.fillRect(q()*w,q()*h,3+q()*8,2+q()*6)}})}),horn=standard(0xb9ad92),hemp=standard(0x7d6a42);
    mesh(cube,wood,body,0,.84,0,1.7,.12,3.1);
    for(const k of [-1,1]){
      mesh(cube,wood,body,k*.85,1.0,0,.07,.28,3.1);
      mesh(cube,wood,body,0,.74,k*.55*2.2/2,1.9,.1,.1);
      rod(body,wood,[k*.52,.86,-1.3],[k*.46,1.27,-3.7],.055);
    }
    mesh(cube,wood,body,0,1.0,1.55,1.7,.28,.07);
    mesh(cube,wood,body,0,1.0,-1.55,1.7,.28,.07);
    mesh(pipe,dark,body,0,.62,.15,.06,2.05,.06).rotation.z=PI/2;
    const wheels=[];
    const rim=new T.TorusGeometry(.62,.07,6,24).rotateY(PI/2),hub=new T.CylinderGeometry(.13,.13,.3,10).rotateZ(PI/2);
    for(const k of [-1,1]){
      const wh=new T.Group();wh.position.set(k*1.03,.62,.15);body.add(wh);
      wh.add(new T.Mesh(rim,dark),new T.Mesh(hub,dark));
      for(let i=0;i<4;i++){const s=mesh(cube,wood,wh,0,0,0,.07,1.2,.07);s.rotation.x=i*PI/4}
      wheels.push(wh);
    }
    // sacks: three layers, drawn bottom first so the top ones vanish first
    const sackMat=standard(0xffffff,{map:painted(128,128,(c,w,h)=>{
      c.fillStyle='#d6c08e';c.fillRect(0,0,w,h);
      const r=seeded(7);
      for(let i=0;i<260;i++){c.fillStyle=r()>.5?'#a8905a66':'#efe0b455';c.fillRect(r()*w,r()*h,r()*10+2,1)}
      for(let i=0;i<30;i++){c.fillStyle='#8f764733';c.fillRect(0,i*4.3,w,1)}
      c.fillStyle='#8c3322';c.font='bold 40px '+FONT;c.textAlign='center';c.textBaseline='middle';c.fillText('糧',w*.25,h*.6);c.fillText('糧',w*.75,h*.6);
    })});
    const spots=[];
    for(const x of [-.4,.4])for(const z of [-1.05,-.35,.35,1.05])spots.push([x,1.12,z]);
    for(const x of [-.4,.4])for(const z of [-.7,0,.7])spots.push([x,1.52,z]);
    for(const x of [-.4,.4])for(const z of [-.35,.35])spots.push([x,1.92,z]);
    const sacks=new T.InstancedMesh(ball,sackMat,spots.length),dummy=new T.Object3D(),shade=[0xffffff,0xf1e4c4,0xe3d3a4,0xfff1d0],r=seeded(3);
    spots.forEach(([x,y,z],i)=>{
      dummy.position.set(x,y,z);dummy.rotation.set(.06*(r()-.5),.3*(r()-.5)+(i%2?0:PI),.06*(r()-.5));
      dummy.scale.set(.5+.05*r(),.24+.03*r(),.36+.04*r());dummy.updateMatrix();
      sacks.setMatrixAt(i,dummy.matrix);sacks.setColorAt(i,new T.Color(shade[i%4]));
    });
    sacks.castShadow=true;sacks.receiveShadow=true;body.add(sacks);
    // the ox
    const yoke=new T.Group();yoke.position.set(0,0,-4.5);body.add(yoke);
    const trunk=mesh(ball,ox,yoke,0,1.2,0,.62,.62,1.15),hump=mesh(ball,ox,yoke,0,1.72,-.55,.4,.3,.4);
    mesh(ball,ox,yoke,0,1.45,-.95,.4,.42,.5);
    const head=new T.Group();head.position.set(0,1.18,-1.45);yoke.add(head);
    mesh(ball,ox,head,0,0,-.08,.25,.27,.38).rotation.x=.35;mesh(ball,standard(0x2d221a),head,0,-.12,-.4,.17,.15,.1);
    const hornGeo=new T.TorusGeometry(.2,.032,5,10,PI*.9);
    for(const k of [-1,1]){
      mesh(ball,ox,head,k*.27,.12,.06,.12,.045,.07);
      const h=mesh(hornGeo,horn,head,k*.24,.24,.02);h.rotation.set(0,0,k>0?-.15:PI+.15);
      mesh(ball,ox,yoke,k*.3,1.2,.4,.14,.5,.2);
    }
    mesh(pipe,dark,yoke,0,1.76,-.35,.06,1.5,.06).rotation.z=PI/2;
    const tail=mesh(pipe,ox,yoke,0,1.35,1.2,.03,.8,.03);tail.rotation.x=.3;
    const legs=[];
    for(const [x,z] of [[-.38,-.7],[.38,-.7],[-.38,.75],[.38,.75]]){
      const pivot=new T.Group();pivot.position.set(x,1.0,z);yoke.add(pivot);
      mesh(pipe,ox,pivot,0,-.5,0,.1,1.0,.1);mesh(cube,dark,pivot,0,-1.0,0,.16,.1,.2);legs.push(pivot);
    }
    root.add(g);
    return {g,body,wheels,sacks,spots,yoke,head,legs,travel:0,lastZ:null,ids:spots.length};
  }
  function updateCart(a,t,w){
    const on=!!a.cart&&a.area?.id==='luoyang';
    if(!on){if(parts.cart)parts.cart.g.visible=false;return}
    const c=parts.cart??=buildCart(),k=a.cart;
    c.g.visible=true;
    if(c.lastZ!==null&&abs(c.lastZ-k.z)<4)c.travel+=c.lastZ-k.z;
    c.lastZ=k.z;
    const y=w.floor(k.x,k.z),rolling=!!k.rolling;
    const bob=rolling?.028*abs(sin(c.travel*2.3)):0;
    c.g.position.set(k.x,y+bob,k.z);
    const swing=c.travel*2.1;
    c.wheels.forEach(wh=>wh.rotation.x=-c.travel/.62);
    c.legs.forEach((leg,i)=>leg.rotation.x=(rolling?.5:.02)*sin(swing+(i%2?0:PI)+(i>1?PI/2:0)));
    c.head.rotation.x=rolling?.1*sin(swing*2)-.05:.12*sin(t*.8)-.12;
    c.yoke.position.y=rolling?.03*sin(swing*2):0;
    c.sacks.count=max(0,min(c.ids,Math.ceil(c.ids*max(0,min(100,k.progress))/100)));
  }

  /* ---- 2. river landings: beacon towers ---- */
  const flagCloth=(label,base,rim,ink,w=128,h=256)=>painted(w,h,(c,W,H)=>{
    c.fillStyle=base;c.fillRect(0,0,W,H);
    c.strokeStyle=rim;c.lineWidth=W*.05;c.strokeRect(W*.05,W*.05,W*.9,H-W*.1);
    c.lineWidth=2;c.strokeRect(W*.12,W*.12,W*.76,H-W*.24);
    c.fillStyle=ink;c.font='bold '+W*.62+'px '+FONT;c.textAlign='center';c.textBaseline='middle';c.fillText(label,W/2,H*.44);
    c.fillStyle='#00000018';for(let y=0;y<H;y+=3)c.fillRect(0,y,W,1);
  });
  const quayCloth=flagCloth('渡','#2d6a60','#d9b160','#f0dfae');
  const smokeMats=[];
  function buildQuay(){
    const g=new T.Group(),pivot=new T.Group(),tower=new T.Group(),mats={wood:wood.clone(),stone:stoneMat.clone(),bronze:bronze()};
    mesh(cube,mats.stone,g,0,.17,0,2.3,.34,2.3);
    pivot.position.set(1.0,.34,0);tower.position.x=-1.0;pivot.add(tower);g.add(pivot);
    for(const [x,z] of [[-.7,-.7],[.7,-.7],[.7,.7],[-.7,.7]])rod(tower,mats.wood,[x,0,z],[x*.62,2.9,z*.62],.1);
    for(const y of [.9,1.8]){
      const s=.7-(y/2.9)*.27;
      for(const k of [-1,1]){mesh(cube,mats.wood,tower,0,y,k*s,2*s,.07,.07);mesh(cube,mats.wood,tower,k*s,y,0,.07,.07,2*s)}
    }
    mesh(cube,mats.wood,tower,0,2.92,0,1.3,.12,1.3);
    mesh(new T.SphereGeometry(1,16,8,0,PI*2,PI/2,PI/2),mats.bronze,tower,0,3.05,0,.52,.4,.52);
    mesh(pipe,mats.bronze,tower,0,2.98,0,.14,.14,.14);
    const coal=new T.Mesh(new T.CircleGeometry(.46,14).rotateX(-PI/2),new T.MeshBasicMaterial({color:0xff6a22}));coal.position.y=3.2;tower.add(coal);
    // a pole carries the banner above the fire
    const pole=rod(tower,mats.wood,[-.6,2.9,-.6],[-.6,4.9,-.6],.06);
    const arm=mesh(cube,mats.wood,tower,-.1,4.84,-.6,1.2,.07,.07);
    const flagGeo=new T.PlaneGeometry(1.0,1.8,5,10).translate(0,-.9,0);
    const flagMat=new T.MeshStandardMaterial({map:quayCloth,side:T.DoubleSide,roughness:.8,emissive:0x112a26});
    const flag=new T.Mesh(flagGeo,flagMat);flag.position.set(-.1,4.82,-.6);flag.castShadow=true;tower.add(flag);
    const base=Float32Array.from(flagGeo.attributes.position.array);
    const flames=[0,1,2].map(i=>{
      const s=new T.Sprite(new T.SpriteMaterial({map:flameTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,color:0xffa24a}));
      tower.add(s);return s;
    });
    const halo=new T.Sprite(new T.SpriteMaterial({map:puff,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,color:0xff8f3a,opacity:.2}));
    tower.add(halo);
    const smoke=[];
    for(let i=0;i<8;i++){
      const s=new T.Sprite(new T.SpriteMaterial({map:puff,transparent:true,depthWrite:false,fog:false,color:0x3a342f,opacity:0}));
      g.add(s);smoke.push(s);
    }
    root.add(g);
    return {g,pivot,tower,mats,flag,flagMat,base,flames,halo,smoke,coal,fall:0,hpSeen:100};
  }
  function updateQuays(a,t,w,warn,dt){
    const list=a.quays;
    if(!list){for(const q of parts.quays||[])q.g.visible=false;return}
    const set=parts.quays??=[];
    for(let i=0;i<list.length&&i<4;i++){
      const d=list[i],q=set[i]??=buildQuay(),u=d.lost?0:max(0,min(1,d.hp/100)),gy=w.floor(d.x,d.z);
      q.g.visible=true;q.g.position.set(d.x,gy,d.z);
      q.g.rotation.y=d.x<0?.3:-.3;
      // falls once, away from the river side
      const target=d.lost?1:0;
      q.fall+=(target-q.fall)*min(1,dt*(d.lost?3.2:6));
      q.pivot.rotation.set(0,0,-1.5*q.fall*(d.x<0?-1:1));
      q.pivot.position.x=(d.x<0?-1:1)*1.0;q.tower.position.x=-(d.x<0?-1:1)*1.0;
      q.mats.wood.color.setScalar(1-.62*q.fall);q.mats.stone.color.setHex(0x4f483f).multiplyScalar(1-.3*q.fall);
      q.mats.bronze.color.setHex(0xd9b878).multiplyScalar(1-.55*q.fall);
      // the fire
      const fire=d.lost?0:.12+.88*u,beat=sin(t*9+i)+.6*sin(t*17+i*3);
      q.coal.visible=!d.lost;
      q.flames.forEach((s,k)=>{
        s.visible=fire>.05;
        const h=(.55+.9*fire)*(1+.12*beat*(1.2-u)*(k+1)/2),wd=.55+.35*fire;
        s.scale.set(wd*(1-.15*k),h*(1-.1*k),1);
        s.position.set(.07*sin(t*7+k*2)*(1.3-u),3.2+h*.45,.07*cos(t*6+k));
        s.material.opacity=min(.7,.3+.35*fire)*(u<.4?(.6+.4*(sin(t*23+k*5)>0?1:.4)):1);
      });
      q.halo.visible=fire>.05;q.halo.position.set(0,3.5,0);q.halo.scale.setScalar(2.4+3.2*fire);q.halo.material.opacity=.07+.13*fire;
      // smoke grows as the beacon fails, and lingers over the fallen frame
      const smokeAmount=d.lost?.4:max(0,(.7-u)/.7);
      q.smoke.forEach((s,k)=>{
        const v=(k/8+t*.07)%1,sc=1.6+v*4.2;
        s.visible=smokeAmount>.02;
        const origin=d.lost?.5:3.1;
        s.position.set(.5*sin(k*5+t*.4)+v*.8,origin+v*5.5,.4*cos(k*3+t*.3));
        s.scale.setScalar(sc);s.material.opacity=smokeAmount*.85*min(1,v*8)*(1-v*v);
      });
      // the banner: full and flying at full strength, shorter, torn and askew as it fails
      const v=q.flag.geometry.attributes.position,shape=.5+.5*u;
      for(let n=0;n<v.count;n++){
        const bx=q.base[n*3],by=q.base[n*3+1],tail=-by/1.8,sway=.55+.55*u;
        v.setXYZ(n,bx,by*shape,tail*(.2*sway*sin(t*3.4*(1.4-.4*u)-bx*3+by*3)+.1*sway*cos(t*6.3+by*5))+tail*tail*(1-u)*.35*bx);
      }
      v.needsUpdate=true;
      q.flag.rotation.z=(1-u)*.42*(d.x<0?1:-1)+(u>0?0:.9*(d.x<0?1:-1));
      q.flagMat.color.setScalar(.45+.55*u);
      q.flagMat.emissiveIntensity=u;
      // ground rings
      const col=d.lost?0x44504d:0x78ffe2;
      warn(d.x,gy,d.z,5,col);
      if(!d.lost)warn(d.x,gy,d.z,max(.2,5*d.hp/100),0x78ffe2);
    }
    for(let i=list.length;i<set.length;i++)set[i].g.visible=false;
  }
  /* ---- 3. standard-bearers' war banners ---- */
  const warCloth=painted(128,288,(c,W,H)=>{
    c.fillStyle='#17141c';c.fillRect(0,0,W,H);
    const g=c.createLinearGradient(0,0,W,0);g.addColorStop(0,'#00000000');g.addColorStop(.5,'#2a2030aa');g.addColorStop(1,'#00000000');c.fillStyle=g;c.fillRect(0,0,W,H);
    c.strokeStyle='#8a2c1f';c.lineWidth=7;c.strokeRect(9,9,W-18,H-18);
    c.strokeStyle='#6b221a';c.lineWidth=2;c.strokeRect(19,19,W-38,H-38);
    c.fillStyle='#d5c49d';c.font='bold 104px '+FONT;c.textAlign='center';c.textBaseline='middle';c.fillText('斷',W/2,H*.4);
    c.fillStyle='#8a2c1f';c.font='28px '+FONT;for(let i=0;i<5;i++)c.fillText('籍',W/2,H*.64+i*0);
    c.fillStyle='#5a1d17';for(let i=0;i<3;i++){c.beginPath();c.arc(W/2,H*.76+i*22,5,0,7);c.fill()}
    // a ragged hem cut out of the alpha
    c.globalCompositeOperation='destination-out';
    const r=seeded(9);
    for(let x=0;x<W;x+=12){c.beginPath();c.moveTo(x,H);c.lineTo(x+6,H-10-r()*26);c.lineTo(x+12,H);c.fill()}
    c.fillRect(0,0,3,H);
  });
  function buildBanner(){
    const g=new T.Group(),pivot=new T.Group();g.add(pivot);
    const lacquer=standard(0x241711,{roughness:.55}),iron=standard(0x3b3c40,{metalness:.6,roughness:.5});
    mesh(pipe,lacquer,pivot,0,2.25,0,.065,4.5,.065);
    mesh(new T.ConeGeometry(.1,.4,6),iron,pivot,0,4.7,0);
    mesh(pipe,iron,pivot,0,4.5,0,.09,.1,.09);
    mesh(cube,lacquer,pivot,.45,4.3,0,1.1,.06,.06);
    for(const k of [-1,1])mesh(cube,stoneMat,pivot,k*.35,.12,0,.5,.24,.5);
    mesh(cube,stoneMat,pivot,0,.14,0,.7,.28,.7);
    const geo=new T.PlaneGeometry(1.05,2.3,6,12).translate(0,-1.15,0);
    const mat=new T.MeshStandardMaterial({map:warCloth,side:T.DoubleSide,alphaTest:.5,roughness:.9,emissive:0x2a0c08,emissiveMap:warCloth,emissiveIntensity:.35});
    const flag=new T.Mesh(geo,mat);flag.position.set(.45,4.27,0);flag.castShadow=true;pivot.add(flag);
    const base=Float32Array.from(geo.attributes.position.array);
    root.add(g);
    return {g,pivot,flag,base,owner:null,state:0,t0:0,stamp:0,x:0,y:0,z:0};
  }
  let bannerStamp=0,lastA=null;
  function updateBanners(a,t,w,dt){
    const slots=parts.banners;
    let any=false;
    if(a.wards)for(const e of a.wards)if(e.banner===true){any=true;break}
    if(!slots&&!any)return;
    const set=parts.banners??=[buildBanner(),buildBanner(),buildBanner(),buildBanner()];
    if(a!==lastA){lastA=a;for(const s of set){s.owner=null;s.state=0;s.g.visible=false}}
    bannerStamp++;
    if(a.wards)for(const e of a.wards){
      if(e.banner!==true)continue;
      let s=null;
      for(const o of set)if(o.owner===e){s=o;break}
      if(!s){
        for(const o of set)if(o.state===0){s=o;break}
        if(!s)for(const o of set)if(o.state===2){s=o;break}
        if(!s)continue;
        s.owner=e;s.state=1;s.pivot.rotation.set(0,0,0);s.g.visible=true;s.flag.visible=true;
      }
      s.stamp=bannerStamp;
      s.x=X(e.x);s.z=Z(e.y)-1.15;s.y=e.ground??w.floor(s.x,s.z);
    }
    for(const s of set){
      if(s.state===1&&s.stamp!==bannerStamp){s.state=2;s.t0=t;s.owner=null}
      if(s.state===0)continue;
      const age=s.state===2?t-s.t0:0;
      if(s.state===2&&age>14){s.state=0;s.g.visible=false;continue}
      s.g.position.set(s.x,s.y,s.z);
      if(s.state===2){
        // the pole drops toward the bridge's south end, bounces once and lies still
        const k=min(1,age/.9),fall=1.52*k*k,bounce=age>.9?.07*sin((age-.9)*11)*max(0,1-(age-.9)/.8):0;
        s.pivot.rotation.set(fall-bounce,0,0);
      }
      const v=s.flag.geometry.attributes.position,lie=s.state===2?min(1,age/.9):0;
      for(let n=0;n<v.count;n++){
        const bx=s.base[n*3],by=s.base[n*3+1],tail=-by/2.3;
        const gust=.5*sin(t*.7+s.x)+.5;
        v.setXYZ(n,bx+tail*.12,by,tail*((.26+.12*gust)*sin(t*4.1-bx*2.6+by*2.2+s.x)+.1*cos(t*7.7+by*5))*(1-.8*lie));
      }
      v.needsUpdate=true;
    }
  }

  /* ---- 4. array eyes and the warden's shell ---- */
  const VIOLET=0xa98bff;
  const glyphTex=painted(192,192,c=>{
    c.textAlign='center';c.textBaseline='middle';c.font='bold 150px '+FONT;
    c.shadowColor='#7b4dff';c.shadowBlur=26;c.fillStyle='#bba4ff';c.fillText('陣',96,100);
    c.shadowBlur=8;c.fillStyle='#d5c8ff';c.fillText('陣',96,100);
    c.shadowBlur=0;c.strokeStyle='#9d82f0';c.lineWidth=3;c.beginPath();c.arc(96,96,88,0,7);c.stroke();
  });
  const lineTex=painted(128,16,(c,W,H)=>{
    const img=c.createImageData(W,H);
    for(let x=0;x<W;x++)for(let y=0;y<H;y++){
      const across=1-abs(y-(H-1)/2)/(H/2),core=across**1.3,pulse=.4+.6*max(0,cos((x/W-.5)*PI*2))**3;
      const v=Math.round(255*core*pulse),i=(y*W+x)*4;
      img.data[i]=img.data[i+1]=img.data[i+2]=255;img.data[i+3]=v;
    }
    c.putImageData(img,0,0);
  });
  lineTex.wrapS=T.RepeatWrapping;lineTex.colorSpace=T.SRGBColorSpace;
  const SEG=28;
  const lineMat=new T.MeshBasicMaterial({map:lineTex,color:0x9873ff,transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.7,fog:false});
  const halfBody=new T.SphereGeometry(.4,18,10,0,PI),halfRim=new T.TorusGeometry(.33,.045,6,18,PI).rotateX(PI/2),ear=new T.TorusGeometry(.1,.03,5,10);
  function buildEye(){
    const g=new T.Group(),inner=new T.Group(),metal=bronze(0xe6c488),metalB=metal.clone();
    inner.scale.setScalar(1.3);g.add(inner);
    mesh(cube,stoneMat,inner,0,.13,0,.95,.26,.95);
    for(let i=0;i<3;i++){const a=i*2.094+.5;rod(inner,metal,[.28*cos(a),.26,.28*sin(a)],[.33*cos(a),.5,.33*sin(a)],.055)}
    const halves=[1,-1].map(side=>{
      const h=new T.Group();h.position.set(0,.5,0);inner.add(h);
      mesh(halfBody,side>0?metal:metalB,h,0,.28,0,1,.82,1);
      const rim=mesh(halfRim,side>0?metal:metalB,h,0,.62,0,1,1,1);
      mesh(ear,side>0?metal:metalB,h,side*.38,.58,0,1,1,1).rotation.y=PI/2;
      if(side<0)h.rotation.y=PI;
      return h;
    });
    const glow=new T.Mesh(new T.CircleGeometry(.31,14).rotateX(-PI/2),new T.MeshBasicMaterial({color:VIOLET,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
    glow.position.y=1.4;g.add(glow);
    const glyph=new T.Sprite(new T.SpriteMaterial({map:glyphTex,transparent:true,depthWrite:false,fog:false,opacity:.9}));
    glyph.scale.set(1.35,1.35,1);g.add(glyph);
    const aura=new T.Sprite(new T.SpriteMaterial({map:puff,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,color:0x7d56ff,opacity:.18}));
    aura.scale.setScalar(3.2);g.add(aura);
    // the trace line
    const geo=new T.BufferGeometry(),idx=[];
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array((SEG+1)*3*3),3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute('uv',new T.BufferAttribute(new Float32Array((SEG+1)*3*2),2).setUsage(T.DynamicDrawUsage));
    for(let i=0;i<SEG;i++){const n=i*3;idx.push(n,n+1,n+3,n+1,n+4,n+3,n+1,n+2,n+4,n+2,n+5,n+4)}
    geo.setIndex(idx);
    const line=new T.Mesh(geo,lineMat);line.frustumCulled=false;line.renderOrder=2;root.add(line);
    root.add(g);
    return {g,halves,glow,glyph,aura,line,metal,metalB,split:0};
  }
  let shell=null;
  function buildShell(){
    shell=new T.Mesh(new T.SphereGeometry(1,24,16),new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.FrontSide,blending:T.AdditiveBlending,uniforms:{power:{value:0},clock:{value:0}},
      vertexShader:'varying vec3 n,e,p;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-m.xyz;p=position;gl_Position=projectionMatrix*m;}',
      fragmentShader:'uniform float power,clock;varying vec3 n,e,p;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(e))),2.4);float band=.65+.35*sin(p.y*7.-clock*1.6);gl_FragColor=vec4(.58,.46,1.,power*.5*f*band);}'}));
    shell.frustumCulled=false;shell.renderOrder=3;root.add(shell);
  }
  function updateEyes(a,t,w,warn,dt){
    const list=a.eyes;
    if(!list){if(parts.eyes){for(const e of parts.eyes)e.g.visible=e.line.visible=false}if(shell)shell.visible=false;return}
    const set=parts.eyes??=[];
    const wd=a.warden,wOk=!!wd&&!(wd.hp<=0),wx=wOk?X(wd.x):0,wz=wOk?Z(wd.y):0;
    let live=0;
    for(let i=0;i<list.length&&i<4;i++){
      const d=list[i],e=set[i]??=buildEye(),gy=w.floor(d.x,d.z),down=!!d.down;
      e.g.visible=true;e.g.position.set(d.x,gy,d.z);
      const frac=down?0:max(0,min(1,d.hp/(d.maxHp||1)));
      if(!down)live++;
      e.split+=((down?1:0)-e.split)*min(1,dt*7);
      const s=e.split;
      e.halves[0].position.set(0,.5-.06*s,.32*s);e.halves[0].rotation.set(.42*s,0,.05*s);
      e.halves[1].position.set(0,.5-.1*s,-.34*s);e.halves[1].rotation.set(-.5*s,PI,-.08*s);
      const c=1-.55*s;e.metal.color.setHex(0xe6c488).multiplyScalar(c);e.metalB.color.copy(e.metal.color);
      e.glow.visible=!down;e.glyph.visible=!down;e.aura.visible=!down;
      if(!down){
        const flick=frac<.35?(sin(t*21+i*4)>-.3?1:.35):1;
        e.glyph.position.set(0,2.8+.12*sin(t*1.7+i),0);
        e.glyph.material.opacity=(.5+.45*frac)*flick;
        e.glyph.material.rotation=.04*sin(t*.9+i);
        e.glow.material.opacity=(.25+.3*frac)*(.85+.15*sin(t*3+i));
        e.aura.position.y=2.8;e.aura.material.opacity=.06+.12*frac;
        warn(d.x,gy,d.z,2,VIOLET);warn(d.x,gy,d.z,max(.15,2*frac),VIOLET);
      }
      // line of light along the ground
      const show=!down&&wOk;
      e.line.visible=show;
      if(show){
        const dx=wx-d.x,dz=wz-d.z,len=hypot(dx,dz)||1,px=-dz/len*.6,pz=dx/len*.6;
        const pos=e.line.geometry.attributes.position,uv=e.line.geometry.attributes.uv,rep=len/5;
        for(let n=0;n<=SEG;n++){
          const u=n/SEG,x=d.x+dx*u,z=d.z+dz*u,y=w.floor(x,z)+.13;
          pos.setXYZ(n*3,x+px,y,z+pz);pos.setXYZ(n*3+1,x,y+.4,z);pos.setXYZ(n*3+2,x-px,y,z-pz);
          uv.setXY(n*3,u*rep,0);uv.setXY(n*3+1,u*rep,.5);uv.setXY(n*3+2,u*rep,1);
        }
        pos.needsUpdate=uv.needsUpdate=true;
      }
    }
    for(let i=list.length;i<set.length;i++)set[i].g.visible=set[i].line.visible=false;
    lineTex.offset.x=-t*.55;
    lineMat.opacity=.72+.18*sin(t*2.2);
    if(wOk&&live>0){
      if(!shell)buildShell();
      shell.visible=true;
      shell.position.set(wx,(wd.ground||0)+1.15,wz);shell.scale.set(1.5,1.9,1.5);
      shell.material.uniforms.power.value=(.35+.65*live/3)*(.85+.15*sin(t*2.6));
      shell.material.uniforms.clock.value=t;
    }else if(shell)shell.visible=false;
  }

  /* ---- 5. the open account book ---- */
  function pageTex(seed,doodles){
    return painted(256,192,(c,W,H)=>{
      c.fillStyle='#e6d2a0';c.fillRect(0,0,W,H);
      const r=seeded(seed);
      for(let i=0;i<220;i++){c.fillStyle=r()>.5?'#b9985a30':'#f6e8c230';c.fillRect(r()*W,r()*H,2+r()*6,2+r()*6)}
      c.strokeStyle='#6b4a28';c.lineWidth=1.5;c.strokeRect(8,8,W-16,H-16);
      const names='張王李趙陳劉裴沈崔盧鄭韋杜柳薛郭曹蕭',given='阿七三郎二大小虎牛石柱福寶春';
      c.fillStyle='#3a2414';c.font='15px '+FONT;c.textAlign='center';c.textBaseline='middle';
      for(let col=0;col<8;col++){
        const x=W-26-col*29;
        c.strokeStyle='#8c6a3a66';c.lineWidth=1;c.beginPath();c.moveTo(x+14,12);c.lineTo(x+14,H-12);c.stroke();
        const n=3+Math.floor(r()*2);
        for(let k=0;k<n;k++)c.fillText(k===0?names[Math.floor(r()*names.length)]:given[Math.floor(r()*given.length)],x,22+k*17);
        if(col%3===1&&doodles){
          // a stick horse in the lower half of the column
          const y0=118+r()*12;c.strokeStyle='#4a2f19';c.lineWidth=1.6;
          c.beginPath();c.moveTo(x-6,y0+40);c.lineTo(x+4,y0);c.stroke();
          c.beginPath();c.moveTo(x+4,y0);c.lineTo(x+13,y0-5);c.lineTo(x+16,y0+1);c.lineTo(x+8,y0+5);c.closePath();c.stroke();
          c.beginPath();c.moveTo(x+4,y0);c.lineTo(x-1,y0-7);c.stroke();
          c.fillStyle='#4a2f19';c.fillRect(x+12,y0-3,1.5,1.5);c.fillStyle='#3a2414';
        }
      }
      c.fillStyle='#a52f1f';c.fillRect(18,H-40,22,22);c.fillStyle='#e6d2a0';c.font='14px '+FONT;c.fillText('籍',29,H-29);
      const sh=c.createLinearGradient(0,0,W,0);sh.addColorStop(seed%2?1:0,'#3a241466');sh.addColorStop(seed%2?.82:.18,'#3a241400');c.fillStyle=sh;c.fillRect(0,0,W,H);
    });
  }
  function buildBook(){
    const g=new T.Group(),tilt=new T.Group();g.add(tilt);
    const cover=standard(0x4a2a1c,{roughness:.7});
    const pageGeo=new T.PlaneGeometry(.6,.45);
    const wings=[-1,1].map(side=>{
      const wing=new T.Group();tilt.add(wing);
      const map=pageTex(side>0?21:22,side>0);
      const page=new T.Mesh(pageGeo.clone().translate(side*.3,0,0),new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffcf8a,emissiveIntensity:.8,roughness:.9,side:T.DoubleSide}));
      page.position.z=.012;wing.add(page);
      const board=mesh(cube,cover,wing,side*.31,0,-.005,.64,.49,.016);
      wing.rotation.y=-side*.32;
      return wing;
    });
    mesh(cube,cover,tilt,0,0,-.01,.04,.5,.03);
    const halo=new T.Sprite(new T.SpriteMaterial({map:puff,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,color:0xffc46e,opacity:.2}));
    halo.scale.setScalar(2);tilt.add(halo);
    root.add(g);
    return {g,tilt,halo,wings};
  }
  function updateBook(a,t,w,yaw){
    if(!a.ledger||!a.hero){if(parts.book)parts.book.g.visible=false;return}
    const b=parts.book??=buildBook(),h=a.hero,y=(h.ground||0)+(h.height||0)+(a.token?3.15:2.65)+.07*sin(t*2.1);
    b.g.visible=true;b.g.position.set(X(h.x),y,Z(h.y));
    b.g.rotation.y=-yaw+.12*sin(t*.8);
    b.tilt.rotation.x=-.3;b.g.scale.setScalar(.8);
    b.wings[0].rotation.y=.32+.05*sin(t*1.9);b.wings[1].rotation.y=-.32-.05*sin(t*1.9);
    b.halo.material.opacity=.14+.05*sin(t*3.1);
  }

  let lastT=0;
  function update(a,t,w,warn=()=>{},dt,yaw=0){
    if(dt===undefined){dt=max(0,min(.1,t-lastT));}
    lastT=t;
    updateCart(a,t,w);
    updateQuays(a,t,w,warn,dt);
    updateBanners(a,t,w,dt);
    updateEyes(a,t,w,warn,dt);
    updateBook(a,t,w,yaw);
  }
  return {root,update};
}

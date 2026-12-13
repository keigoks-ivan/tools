// Tang Chang'an, compressed blocks beyond the playable crossroads. The
// towers use period types, without assigning a real monastery to this site.
export function createHorizon(T,scene,mats) {
  let seed=758;
  const rand=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const {cos,sin,PI,abs,pow,min,max}=Math;
  const turn=PI/2, circle=PI*2;
  const pick=a=>a[Math.floor(rand()*a.length)];
  const batches=new Map();
  const group=new T.Group();
  group.name='Chang’an beyond the market';
  const colour=new T.Color(),edge=new T.Color(0xd2baa6);
  function map(size,draw,wrap=false) {
    const c=document.createElement('canvas');c.width=c.height=size;
    draw(c.getContext('2d'),size);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
    if(wrap)tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.anisotropy=4;return tex;
  }
  // Four cover tiles across one repeat. Filtering the laps with the
  // texture keeps them stable on the distant, nearly horizontal pitches.
  const ceramic=map(256,c=>{
    for(let i=0;i<4;i++) {
      const x=i*64, shading=c.createLinearGradient(x,0,x+64,0);
      for(const [t,s] of [[0,'#433e39'],[.07,'#faf7ed'],[.14,'#d7dadf'],[.22,'#45474d'],[.37,'#706e6b'],[.80,'#acb0b5'],[.96,'#757581'],[1,'#454543']])shading.addColorStop(t,s);
      c.fillStyle=shading;c.fillRect(x,0,64,256);
      for(let j=0;j<4;j++) {
        c.fillStyle='rgba(28,24,27,.53)';c.fillRect(x,64*j,64,7);
        c.fillStyle='rgba(255,240,216,.42)';c.fillRect(x,64*j+60,64,4);
      }
    }
  },true);
  const lattice=map(512,c=>{
    const depth=c.createLinearGradient(0,0,0,512);
    depth.addColorStop(0,'#120e0c');depth.addColorStop(.85,'#7c6241');depth.addColorStop(1,'#423528');
    c.fillStyle=depth;c.fillRect(0,0,512,512);
    for(let i=0;i<8;i++) {
      const u=i*64;
      c.fillStyle='#41231c';c.fillRect(u,0,13,376);
      c.fillStyle='#97694b';c.fillRect(u+6,0,9,376);
    }
    c.fillStyle='#39231b';c.fillRect(0,372,512,140);
    c.fillStyle='#754937';c.fillRect(14,392,483,106);
    c.fillStyle='#aa7653';c.fillRect(0,367,512,10);
    for(let j=0;j<=3;j++){
      c.fillStyle='#44271d';c.fillRect(0,j*113+10,512,12);
      c.fillStyle='#ae7a54';c.fillRect(0,j*113,512,10);
    }
    c.strokeStyle='#38231c';c.lineWidth=19;c.strokeRect(0,0,512,512);
  },true);
  const crown=map(512,c=>{
    c.translate(256,484);c.scale(.665,.824);c.translate(-256,-484);
    function spray(x,y,a,d,depth) {
      const u=x+sin(a)*d,v=y-cos(a)*d;
      c.lineWidth=1+depth*1.25;c.strokeStyle='#514230';
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
      if(depth>0) {
        for(let i=-1;i<=1;i++)spray(u,v,a+i*.54+rand()*.3-.15,d*(.54+rand()*.15),depth-1);
      }else {
        for(let j=0;j<20;j++){
          const angle=circle*rand(), r=rand()*40;
          const px=u+sin(angle)*r,py=v+cos(angle)*r;
          const hue=Math.round(148+rand()*102);
          c.fillStyle='rgb('+hue+','+hue+','+Math.round(.72*hue)+')';
          c.beginPath();c.ellipse(px,py,5+rand()*6,8+rand()*9,angle,0,circle);c.fill();
        }
      }
    }
    for(let k=-3;k<=3;k++)spray(256,483,k*.235,150+rand()*12,3);
  });
  const ember=map(256,c=>{
    for(let i=0;i<130;i++) {
      const t=i/130, w=8+t*59, x=110+sin(t*11)*t*39+rand()*t*16;
      const y=259-t*255;
      const puff=c.createRadialGradient(x,y,0,x,y,w);
      puff.addColorStop(0,'rgba(245,235,217,'+(.091*(1-t)**2)+')');
      puff.addColorStop(1,'rgba(240,228,217,0)');
      c.fillStyle=puff;c.fillRect(x-w,y-w,w*2,w*2);
    }
  });
  const dirt=mats.dust.clone();dirt.map=dirt.bumpMap=dirt.map.clone();
  dirt.map.repeat.setScalar(.31);dirt.vertexColors=true;
  const mat=texture=>new T.MeshLambertMaterial({map:texture,side:T.DoubleSide,vertexColors:true});
  const marks=map(128,c=>{
    for(let x=0;x<128;x++) {
      c.fillStyle='rgba(67,36,16,'+(.235*Math.exp(-(((x-56)/27)**2)))+')';
      c.fillRect(x,0,1,128);
    }
  });
  const materials={
    track:new T.MeshBasicMaterial({map:marks,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true}),
    dirt,roof:mat(ceramic),earth:mat(mats.plaster.map),wood:mat(mats.wood.map),
    lattice:mat(lattice),facade:mat(mats.stone.map),detail:mat(null),
    crown:new T.MeshLambertMaterial({map:crown,alphaTest:.37,side:T.DoubleSide,vertexColors:true}),
    plume:new T.MeshBasicMaterial({map:ember,transparent:true,vertexColors:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}),
    shade:new T.MeshBasicMaterial({map:map(128,c=>{
      const g=c.createRadialGradient(64,64,22,64,64,64);
      g.addColorStop(0,'rgba(26,19,20,.67)');g.addColorStop(1,'rgba(49,31,28,0)');
      c.fillStyle=g;c.fillRect(0,0,128,128);
    }),transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
  };
  let ox=0,oz=0,co=1,si=0;
  function place(x,z,a=0){ox=x;oz=z;co=cos(a);si=sin(a);}
  function quad(key,c,p,q,r,s,w=1,h=1,lo=1,hi=1) {
    if(!batches.has(key))batches.set(key,{pos:[],uv:[],rgb:[],indices:[]});
    const g=batches.get(key),k=g.pos.length/3;
    colour.set(c);
    for (const [i,[x,y,z]] of [p,q,r,s].entries()) {
      let f=i<2?lo:hi;
      if(key==='dirt') {
        const lane=max(0,min(1,(abs(x)-4.6)/3.37));
        colour.set(0xfceee4).lerp(edge,lane);
        f*=.94+.046*cos(z+x*.67)+.052*sin(x*3.16-z*1.13);
      }
      g.pos.push(ox+co*x+si*z,y,oz-si*x+co*z);
      g.rgb.push(colour.r*f,colour.g*f,colour.b*f);
    }
    if(key==='dirt') {
      for(let i=k*3;i<k*3+12;i+=3)g.uv.push(67+g.pos[i],67-g.pos[i+2]);
    }else g.uv.push(0,0,w,0,w,h,0,h);
    g.indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  // Square section tapered courses and projecting bands.
  function course(key,c,y,Y,w,d,W=w,D=d,lo=1,hi=1,cap=false) {
    for(const k of [-1,1]) {
      quad(key,c,[-k*w,y,k*d],[k*w,y,k*d],[k*W,Y,k*D],[-k*W,Y,k*D],2*w,Y-y,lo,hi);
      quad(key,c,[k*w,y,k*d],[k*w,y,-k*d],[k*W,Y,-k*D],[k*W,Y,k*D],2*d,Y-y,lo,hi);
    }
    if(cap)quad(key,c,[-W,Y,D],[W,Y,D],[W,Y,-D],[-W,Y,-D],2*W,2*D,hi,hi);
  }
  function shade(w,d,y=.012) {
    const clear=max(abs(ox),abs(oz))-57.1;
    if((abs(ox)>abs(oz))===(abs(si)>.5))d=min(d,clear);
    else w=min(w,clear);
    quad('shade',0xffffff,[-w,y,d],[w,y,d],[w,y,-d],[-w,y,-d]);
  }
  // Narrow beams also serve as hip caps, branches, and the spire shaft.
  function beam(c,a,b,r,R=r,n=4,key='detail') {
    const [x,y,z]=a,[X,Y,Z]=b;
    const pitch=Math.atan2(Y-y,Math.hypot(X-x,Z-z)),yaw=Math.atan2(X-x,Z-z);
    const point=(p,t,s)=>{
      const u=cos(t)*s,v=sin(t)*s;
      return [p[0]+cos(yaw)*u-sin(yaw)*sin(pitch)*v,p[1]+cos(pitch)*v,p[2]-sin(yaw)*u-cos(yaw)*sin(pitch)*v];
    };
    let p=point(a,.785,r),q=point(b,.785,R);
    for(let i=1;i<=n;i++) {
      const t=.785+circle*i/n,u=point(a,t,r),v=point(b,t,R);
      quad(key,c,p,u,v,q,.14,Math.hypot(X-x,Y-y,Z-z),.74,1);
      p=u;q=v;
    }
  }

  const slates=[0x657078,0x646b75,0x52606d,0x505862,0x626062];
  const ridge=0x4c5155,red=0x8b3924;
  function roof(w,d,y,rise,hip,quality,ceremonial=false) {
    const tile=pick(slates),segments=quality>0?3:2;
    for(let side=0;side<(hip?4:2);side++) {
      const nx=side<2?0:side===2?1:-1,nz=side>=2?0:side===0?1:-1;
      const L=nx?d:w,depth=nx?hip:d,cut=nx?d:hip;
      const p=(u,t,b=0)=>{
        const lift=hip?.234*pow(abs(u),5)*(1-t)**2:0;
        const k=(L-cut*t)*u;
        return [nx*(w-depth*t)+nz*k,y+rise*pow(t,1.39)+lift+b,nz*(d-depth*t)-nx*k];
      };
      const parts=hip?4:1;
      for(let j=0;j<parts;j++) {
        const u=j/parts*2-1,v=u+2/parts;
        for(let i=0;i<segments;i++){
          const t=i/segments,h=(i+1)/segments;
          if(quality>0)quad('wood',0x674837,p(u,t,-.21),p(u,h,-.21),p(v,h,-.21),p(v,t,-.21),depth/segments,L*(v-u),.55,.39);
          quad('roof',tile,p(u,t),p(v,t),p(v,h),p(u,h),Math.max(.18,(L-cut*t)*(v-u)/1.18),depth/segments/1.49,1,1.1);
        }
        quad('detail',ridge,p(u,0,-.22),p(v,0,-.22),p(v,0),p(u,0),1,1,.53,1);

      }
      if(!nx&&quality>=1)for(const s of [-1,1]){
        for(let i=0;i<segments;i++)beam(ridge,p(s,i/segments),p(s,(i+1)/segments),hip?.185:.103);
      }
      if(quality>=2){
        const n=Math.ceil(L*3);
        for(let i=0;i<n;i++) {
          const u=(i+.5)*2/n-1;
          beam(ceremonial?0xbc8760:0x855436,p(u,.018,-.251),p(u,.35,-.21),.078,.078,3);
        }
      }
    }
    const top=y+rise+.031,span=w-hip;
    if(span>.03)beam(ridge,[-span-.145,top,0],[span+.145,top,0],ceremonial?.259:.166);
    if(ceremonial&&span>.2)for(const k of [-1,1]) {
      const tip=[k*(span+.27),top+.625,0];
      beam(0x464e51,[k*(span-.07),top,0],tip,.532,.322,6);
      beam(0x515657,tip,[k*(span+.157),top+1.24,0],.322,.027,6);
    }
  }

  function shop(w,d,y,quality,hall=false) {
    const clay=pick([0xe2caa9,0xe9d7bb,0xcbb191,0xe3c6a6,0xd2ae8b]);
    const wood=hall?0xef966a:0xb99179;
    const rise=d*(.411+rand()*.143);
    const W=w-(hall?1.35:.59),D=d-(hall?1.32:1.04);
    const hip=hall?d*.83:0;
    shade(w*1.71,d*1.61);
    course('earth',clay,-.39,y+.335,W,D,W,D,.81,.62);
    if(quality>0) {
      course('facade',0x706256,-.29,.295,W+.13,D+.13,W+.13,D+.13,.58,1,true);
      course('wood',wood,y-.51,y-.033,W+.18,D+.18,W+.18,D+.18,.67,.58);
      for(const k of [-1,1]){
        if(quality>1) {
          for(const side of [-1,1]) {
            beam(hall?red:0x583428,[k*W,.27,side*D],[k*W,y-.39,side*D],.164);
            if(!hall)beam(0x684338,[k*(W+.036),y,side*d],[k*(W+.036),y+rise*.43,side*d*.443],.125);
          }
        }
        if(!hall){
          const top=y+rise-.158;
          quad('earth',clay,[k*W,y,k*d],[k*W,y,-k*d],[k*W,top,0],[k*W,top,0],2*d,rise,.87,.51);
          beam(0x674637,[k*(W+.023),y-.26,0],[k*(W+.023),top,0],.124);
        }
        if(quality===2||hall){
          for(let i=-1;i<=1;i++) {
            const b=W*k+Math.sign(k)*.03;
            for(const sill of [.88,y-.841])beam(0x654234,[b,sill,i*D*.55-.586],[b,sill,i*D*.55+.586],.062);
            quad('lattice',0xd6c7bc,[b,.91,i*D*.55-.515],[b,.91,i*D*.55+.515],[b,y-.875,i*D*.55+.515],[b,y-.875,i*D*.55-.515],1,y>6?3:1,.9,.58);
          }
        }
      }
    }
    if(quality>0||rand()<.54) {
      const bays=hall?5:3,span=2*W/bays,depth=D+.065,post=hall?red:0x683829;
      for(let i=0;i<bays;i++) {
        const x=-W+i*span,X=x+span;
        const open=i===1||rand()<.35;
        quad(open?'wood':'lattice',open?0x563c36:0xe2cbaf,[x,.251,depth],[X,.251,depth],[X,y-.49,depth],[x,y-.49,depth],3,hall?3:1,1,.57);
        if(quality>1) {
          beam(post,[x,y-.82,depth+.07],[X,y-.82,depth+.07],.107);
          for(let j=0;j<3;j++){
            const e=x+(j+.5)*span/3;
            beam(post,[e,y-.76,depth],[e,y-.31,depth],.053);
          }
          if(open&&!hall&&rand()<.74) {
            const dye=pick([0xac4a29,0xd0a254,0x536565,0x933828,0x515b68]);
            quad('detail',dye,[x,2.29,d+.83],[X,2.29,d+.83],[X,y-.579,depth],[x,y-.579,depth]);
            quad('detail',dye,[x,2.03,d+.83],[X,2.03,d+.83],[X,2.29,d+.83],[x,2.29,d+.83],1,1,.53,.8);
            for(const k of [x,X])beam(0x754328,[k,.02,d+.756],[k,2.32,d+.756],.062);
          }
        }
      }
      for(let i=0;i<=bays;i++){
        const x=i*span-W;
        beam(post,[x,.24,depth+.15],[x,y-.19,depth+.15],hall?.262:.159);
        if(quality>1||hall) {
          beam(post,[x-.51,y-.56,depth+.18],[x+.51,y-.56,depth+.18],.184);
          beam(post,[x,y-.61,depth+.14],[x,y-.32,d-.21],.158);
        }
      }
    }
    if(quality===2&&!hall) {
      const c=pick([0x964730,0xbd883c,0x355152,0x903320,0x3d4359]);
      const u=W-.238;
      // Open ceramic jars and a low trestle left below the awning.
      if(w>4.96){
        for(const k of [-1,1])for(const l of [-1,1]) {
          const x=k*.884,z=d+.042+l*.27;
          beam(0x603720,[x,-.16,z],[x,.713,z],.079);
        }
        const z=d+.042;
        for(const k of [-1,0,1])beam(0x8c5c35,[-1.1,.74,z+k*.265],[1.1,.74,z+k*.265],.188);
        for(let k=0;k<4;k++) {
          const x=k*.47-.697,h=[.41,.56,.39,.28][k],col=[0x914a27,0x6a572e,0x865e3b,0x804428][k];
          beam(col,[x,.856,z],[x,.856+h*.57,z],.116,.213,9);
          beam(col,[x,.856+h*.57,z],[x,.856+h*.88,z],.213,.107,9);
          beam(col,[x,.856+h*.88,z],[x,.856+h,z],.092,.132,9);
        }
      }
      beam(0x684124,[u,y-.54,D],[u,y-.51,d+.76],.055);
      for(let i=0;i<4;i++) {
        const f=(h,v)=>[u+.069*cos(h),y-.627-.39*h,d+.1+v*.57-.028*h];
        quad('detail',c,f(i+1,0),f(i+1,1),f(i,1),f(i,0));
      }
    }
    roof(w,d,y,rise,hip,quality,hall);
  }

  // Two-storey halls break the roof line around the taller temple precincts.
  function pavilion(w,d) {
    shop(w,d,5.63,2,true);
    const upper=5.96;
    for(let side=0;side<4;side++) {
      const nx=sin(side*turn),nz=cos(side*turn);
      const W=side%2?d-2.39:w-2.39,D=side%2?w-2.39:d-2.39;
      const at=(x,y,b=0)=>[nx*(D+b)+nz*x,y,nz*(D+b)-nx*x];
      quad('lattice',0xd7c9b2,at(-W,upper),at(W,upper),at(W,10.05),at(-W,10.05),W*1.8,2,1.4,.78);
      for(let j=0;j<=4;j++){
        const i=W*(j*.5-1);
        beam(red,at(i,upper),at(i,10.22),.19);
        beam(red,at(i-.57,9.74,.18),at(i+.57,9.74,.18),.195);
        beam(0x772a16,at(i,9.69),at(i,10.05,1.27),.174);
      }
      for(const h of [7.27,7.87,9.54,9.97])beam(red,at(-W,h,.15),at(W,h,.15),.129);
    }
    roof(w-.78,d-.78,10.42,(d-.78)*.52,(d-.78)*.83,2,true);
  }

  // On the dense-eaved brick type the corbelled courses are almost flat.
  // The pavilion type has fewer, taller storeys and imitation timber bays.
  function pagoda(x,z,levels,width,storey,dense=false) {
    place(x,z);
    let y=1.46;
    course('facade',0xb39d82,-.24,y,width+1.8,width+1.8,width+1.5,width+1.5,.67,1,true);
    const brick=dense?0xb19881:0xd6bfa6;
    for(let j=0;j<levels;j++) {
      const t=j/levels;
      const w=width*(dense?(1-.625*t*t):(1-.49*t));
      const ht=j===0?(dense?7.8:storey*1.31):storey*(1-.23*t);
      const Y=y+ht-(dense?.72:1.35);
      course('facade',brick,y,Y,w,w,w,w,.96,.61);
      const lip=w+(dense?.8:1.11)*(1-t*.31);
      for(let k=0;k<4;k++) {
        const nx=sin(k*turn),nz=cos(k*turn);
        const at=(x,h,d=.08)=>[nx*(w+d)+nz*x,h,nz*(w+d)-nx*x];
        if(!dense) {
          for(let i=-2;i<=2;i++) {
            const u=i*w*.49;
            if(i!==0) {
              beam(0x986a50,at(u,y),at(u,Y),.189);
              beam(0x91624a,at(u-.43,Y-.31),at(u+.43,Y-.31),.138);
            }
          }
          for(const h of [y+.155,Y-.45])beam(0x855844,at(-w,h),at(w,h),.124);
        }
        if(!dense) {
          for(let i=-4;i<=4;i++){
            const u=i*w*.227;
            beam(0x744839,at(u,Y-.27),at(u,Y+.33,.85),.137);
            beam(0x784e39,at(u-.29,Y+.225,.76),at(u+.29,Y+.225,.76),.107);
          }
          for(const k of [-1,1]) {
            const u=k*w*.728;
            quad('lattice',0x987e68,at(u-.43,y+.63),at(u+.43,y+.63),at(u+.43,Y-.961),at(u-.43,Y-.961),1,1,.89,.58);
          }
        }
        if(dense&&(k%2))continue;
        const r=min((Y-y)*.24,.79)*(1-t*.15),door=Y-(Y-y)*.31;
        quad('detail',0x38271e,at(-r,y+.01),at(r,y+.01),at(r,door),at(-r,door));
        for(let i=0;i<6;i++) {
          const a=i*PI/6,b=(i+1)*PI/6;
          quad('detail',0x38271e,at(r*cos(a),door),at(r*cos(b),door),at(r*cos(b),door+r*sin(b)),at(r*cos(a),door+r*sin(a)));
        }
      }
      for(let j=0;j<4;j++) {
        const r=w+(lip-w)*j*.25,R=w+(lip-w)*(j+1)*.25;
        course('detail',j%2?0x755948:0x8f6e57,Y+j*.097,Y+(j+1)*.097,r,r,R,R,.88,.61);
      }
      course('detail',0x856b52,Y+.39,Y+.56,lip,lip,lip,lip,.89,1,true);
      if(dense)course('detail',0x706052,Y+.56,y+ht,lip,lip,w-.05,w-.05);
      else roof(lip+.165,lip+.165,Y+.59,j===levels-1?1.94:1.33,lip+.165,1);
      y+=ht;
    }
    y+=dense?.025:1.165;
    if(dense)course('facade',0x655b52,y-.36,y+.65,width*.49,width*.49,.61,.61);
    beam(0x554331,[0,y,0],[0,y+4.515,0],.255,.061,8);
    for(let i=0;i<7;i++) {
      const r=1.02-i*.095,h=y+.53+i*.472;
      beam(0x947550,[0,h,0],[0,h+.17,0],r,r*.756,12);
      beam(0x47342d,[0,h,0],[0,h-.11,0],r,.149,12);
    }
    beam(0x957343,[0,y+4.256,0],[0,y+4.57,0],.12,.319,8);
    beam(0xb28e55,[0,y+4.57,0],[0,y+5.29,0],.319,.015,8);
  }

  function tree(x,z,h,close) {
    place(x,z);
    h=min(h,(max(abs(x),abs(z))-57.1)*1.226);
    const age=pick([0xa5ab4b,0x879342,0x647242,0xb69d45,0x77914e,0x788036]);
    const leader=[rand()*.67,h*.70,rand()*.67];
    beam(0x573725,[0,-.32,0],leader,h*.039,h*.011,5);
    shade(h*.53,h*.45);
    const count=close?12:7;
    for(let j=0;j<count;j++) {
      const a=j*2.4+tweak(), t=j/count, r=h*(.136+.184*rand())*(1-.68*t);
      const u=r*sin(a),v=h*(.43+.42*t+.106*rand()),w=r*cos(a);
      const c=rand()<.33?0x87954b:age;
      beam(0x62452c,[leader[0]*.63,h*(.315+t*.31),leader[2]*.63],[u,v+.011,w],h*.015,.029,3);
      const size=h*(.235+rand()*.111);
      for(let k=0;k<3;k++) {
        const b=k*2.09+a;
        const q=(i,top)=>[u+size*(i*cos(b)+.46*(top-.055)*sin(b)),v+size*(1.26*top-.067),w+size*(-i*sin(b)+.46*(top-.055)*cos(b))];
        quad('crown',c,q(-1,0),q(1,0),q(1,1),q(-1,1),1,1,.31+t*.22,.86+t*.53);
      }
    }
  }
  function distantGate() {
    shade(13,6);
    for(const k of [-1,1]) {
      for(const z of [-2.3,2.3]) {
        quad('earth',0xd5c1a2,[k*2.59,-.27,z],[k*7.1,-.27,z],[k*7.1,4.9,z],[k*2.59,4.9,z],5,5,.78,.61);
        for(const x of [2.5,4.8,7]) {
          beam(red,[k*x,-.22,z+.15],[k*x,5.18,z+.15],.249);
          beam(red,[k*x-.64,4.69,z+.33],[k*x+.64,4.69,z+.33],.236);
        }
      }
      quad('wood',0xb57662,[k*2.56,-.2,-2.31],[k*2.56,-.2,2.31],[k*2.56,4.8,2.31],[k*2.56,4.8,-2.31],5,5);
    }
    course('wood',0xf87749,4.34,5.31,7.24,2.53,7.24,2.53,.89,.69,true);
    for(const h of [4.34,4.94])beam(red,[-7.32,h,2.68],[7.32,h,2.68],.171);
    roof(8.1,4.2,5.51,2.4,3.45,2,true);
  }

  function tweak(){return rand()-.5;}

  function woodCart(x,z,a) {
    place(x,z,a);
    shade(2.15,2.56);
    for(const k of [-1,1]) {
      const x=.94*k;
      for(let i=0;i<16;i++) {
        const point=j=>[x,.55+.62*sin(j*PI/8),.62*cos(j*PI/8)];
        beam(0x462b1b,point(i),point(i+1),.068);
        if(i%2===0)beam(0x714328,[x,.55,0],point(i),.033);
      }
      beam(0x654123,[k*.761,.635,-1.04],[k*.76,-.024,3.49],.074);
      for(const j of [-1,1])beam(0x805438,[k*.783,.73,j*1.04],[k*.783,1.53,j*1.04],.064);
      for(let j=0;j<3;j++) {
        const y=.89+.213*j;
        beam(0x925d35,[k*.782,y,-1.02],[k*.782,y,1.02],.092);
        beam(0x83512e,[-.781,y,k*1.02],[.781,y,k*1.02],.092);
      }
    }
    beam(0x523321,[-1.16,.55,0],[1.16,.55,0],.08);
    course('wood',0xb3976d,.65,.83,.819,1.081,.819,1.081,1,1,true);
    for(let j=-1;j<=1;j++) {
      const z=.52*j;
      beam(j===0?0xb68e5b:0xa07b42,[-.757,1.1,z],[.757,1.1,z],.27,.272,10);
      beam(0x79452e,[-.719,1.518,z],[.719,1.518,z],.217,.217,10);
    }
  }
  function smoke(x,z,y) {
    place(x,z);
    const clear=max(abs(x),abs(z))-57.1;
    const w=min(3+rand()*3.6,clear*.56),h=y+9+rand()*9;
    for(const k of [0,turn]) {
      const p=(u,t)=>[u*cos(k)*w+t*min(5.36,clear*.44),y+(h-y)*t,u*sin(k)*w-t*.86];
      quad('plume',0xdcd7ca,p(-1,0),p(1,0),p(1,1),p(-1,1));
    }
  }

  // The broken line of lower courtyard roofs leaves the four main streets
  // open to a long view. Width and spacing change at each successive ring.
  const landmarks=[
    [-12,-103,9],[12,104,8],[111,-29,11],
    [24,-77,10],[-51,-89,10],[-73,-18,10],[-30,78,10],[48,91,10],[77,21,10]
  ];
  for(let face=0;face<4;face++) {
    const a=face*turn,s=Math.round(sin(a)),c=Math.round(cos(a));
    const at=(u,d)=>[c*u-s*d,-s*u-c*d];
    // Continue the playable terrain's UVs out beneath the courtyards.
    place(0,0,a);
    for(let i=0;i<16;i++) {
      const d=66.72+i*6.1,D=d+6.1;
      for(let j=0;j<36;j++) {
        const u=j/18-1,v=u+1/18;
        const p=(t,z)=>[t*z,-.075,-z];
        quad('dirt',0xfceee4,p(u,d),p(v,d),p(v,D),p(u,D));
      }
    }
    for(const rut of [-3.7,-2.35,-.6,.75,2.4,3.75]) {
      const edge=(j,k)=>{
        const d=-60-j*.5,z=s===0?c*d:s*d;
        const lane=rut+1.2*sin(z*.041)+.067*sin(z*.74)+k*.143;
        return [(c||-s)*lane,j<14?.013:-.052,d];
      };
      for(let i=0;i<95;i++)quad('track',0xffffff,edge(i,-1),edge(i,1),edge(i+1,1),edge(i+1,-1));
    }
    for(let row=0;row<7;row++) {
      const layer=64+row*13.71,quality=row===0?2:row<3?1:0;
      for(const k of [-1,1]) {
        for(let offset=14.3;offset<layer-6.36;offset+=11.49) {
          const t=k*(offset+tweak()*.85),depth=layer+tweak()*(row?2.83:1.31);
          const [x,z]=at(t,depth);
          if(landmarks.some(([X,Z,r])=>abs(X-x)<r+5&&abs(Z-z)<r+5))continue;
          const w=4.68+rand()*.858,d=3.81+rand()*.96;
          const tall=row>0&&rand()<.103;
          const h=tall?5.23+2.47*rand():3.26+1.117*rand();
          if(rand()<.115) {
            tree(x,z,8.95+rand()*7.16,row<3);
            continue;
          }
          place(x,z,offset===14.3?a-k*turn:a+(row&&rand()<.32?turn:0));
          shop(w,d,h,quality,tall&&row<3);
          if(rand()<.1&&row<4)smoke(x,z,h+d*.386);
          if(rand()<.44) {
            const pos=at(t+4,depth+(row&&rand()<.5?-5:5.26));
            tree(...pos,6+rand()*7.62,row<2);
          }
        }
        if(row<5)tree(...at(k*(8.2+rand()*1.65),layer+3),8.6+rand()*4.18,row<3);
      }
      tree(...at(layer,layer+1),8.5+rand()*7.8,row<2);
      if(row>=4) {
        place(...at(0,layer),a);
        if(row===4)distantGate();else shop(6.8,4.4,5.33+rand()*2,1);
      }
    }
  }
  for(const [x,z,a] of [[6.11,-74,2.96],[-5.8,73,.13],[-88,5.61,-1.57],[83,-4.91,1.6]])woodCart(x,z,a);
  pagoda(-12,-103,5,5.58,5.85);
  pagoda(12,104,15,4.38,2.07,true);
  pagoda(111,-29,7,6.48,5.37);
  for(const [x,z] of landmarks.slice(3)) {
    place(x,z,abs(x)>abs(z)?-Math.sign(x)*turn:(z>0?PI:0));
    pavilion(8.34,6.33);
    tree(x-8,z+7,10.3,true);
    tree(x+9,z-7,14.66,true);
  }
  for(const [key,g] of batches) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(g.pos,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(g.rgb,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(g.uv,2));
    geo.setIndex(g.indices);geo.computeVertexNormals();
    const material=materials[key];
    // Upper stories catch clearer light above the street dust.
    material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <fog_vertex>',`
        #include <fog_vertex>
        #ifdef USE_FOG
          vFogDepth*=1.-.29*smoothstep(4.,27.,position.y);
        #endif
      `);
    };
    const mesh=new T.Mesh(geo,material);
    mesh.name='Outer wards '+key;
    group.add(mesh);
  }
  scene.add(group);
  return group;
}

import { moonCuts } from './moon-motion.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { PI, sin, cos, min, max, exp } = Math;
const tau = PI*2, clamp = t => min(1,max(0,t));
const ease = t => { t=clamp(t); return t*t*(3-2*t); };

// Fictional light apparitions. The scalloped outline and relief cloud scrolls
// borrow from Tang flower mirrors, but the two forms themselves are invented.
function apparition(T, form) {
  const sun=form==='sun';
  const group = new T.Group();
  group.name = sun ? 'Golden sunbird' : form==='case' ? 'Lacquer' : 'Moon mirror';
  const gold = new T.MeshStandardMaterial({color:0xc89a57,metalness:.63,roughness:.39,emissive:0x4b250a,emissiveIntensity:.19});
  const lacquer = new T.MeshStandardMaterial({color:0x211c19,metalness:.24,roughness:.26});
  const hide = new T.MeshStandardMaterial({color:0x6b3522,roughness:.69});
  const inlay = new T.MeshStandardMaterial({color:0xf0c581,metalness:.42,roughness:.32});
  const silver = new T.MeshStandardMaterial({color:0xe7e3d9,metalness:.52,roughness:.22,emissive:0x29241a});
  const parts = new Map([[gold,[]],[lacquer,[]],[hide,[]],[inlay,[]],[silver,[]]]);
  const vec = a => new T.Vector3(...a);
  function add(m,g,x=0,y=0,z=0) {
    const a = g.index ? g.toNonIndexed() : g;
    if (a!==g) g.dispose();
    parts.get(m).push(a.translate(x,y,z));
  }
  function scroll(m,points,r=.004,segments=14) {
    const path = new T.CatmullRomCurve3(points.map(vec));
    add(m,new T.TubeGeometry(path,segments,r,5));
  }
  function stone(m,x,y,z,w,h,d,a=0) {
    add(m,new T.SphereGeometry(1,9,6).scale(w,h,d).rotateZ(a),x,y,z);
  }
  // A curved relief ribbon with a raised centre and tapered, polished edges.
  function feather(points,width,m,steps=18) {
    const path = new T.CatmullRomCurve3(points.map(vec));
    const p=[], uv=[], idx=[];
    for(let j=0;j<=steps;j++) {
      const t=j/steps, c=path.getPoint(t), f=path.getTangent(t);
      const r=width*(.035+.965*sin(PI*t)**.61);
      for(const [a,b] of [[-1,0],[0,1],[1,0],[0,-1]]) {
        p.push(c.x-f.y*r*a,c.y+f.x*r*a,c.z+b*(r*.41+.001));
        uv.push(t,a);
      }
      if (j===0) continue;
      for(let k=0;k<4;k++) {
        const i=4*(j-1)+k, h=4*(j-1)+(k+1)%4;
        idx.push(i,i+4,h,i+4,h+4,h);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx); g.computeVertexNormals();
    add(m,g);
  }
  // Sun and moon share the same eight-lobed mirror seal.
  add(lacquer,new T.CylinderGeometry(.082,.082,.042,32).rotateX(PI/2));
  for(const side of [-1,1]) {
    for(const r of [.075,.044]) add(gold,new T.TorusGeometry(r,.005,6,28),0,0,.024*side);
    stone(hide,0,0,.032*side,.042,.042,.019);
    stone(inlay,0,0,.043*side,.021,.021,.015);
    for(let j=0;j<8;j++){
      const a=tau*j/8;
      stone(gold,.066*cos(a),.066*sin(a),.021*side,.033,.017,.009,a);
      stone(hide,.079*cos(a),.079*sin(a),.027*side,.013,.01,.005,a);
    }
  }
  if (sun) {
    // A gilt mirror flower stands just above the embossed leather.
    for(const list of parts.values()) for(const g of list)g.scale(.45,.45,.57);
    for(const side of [-1,1]) {
      add(gold,new T.TorusGeometry(.015,.00145,5,24),0,0,.027*side);
      for(let j=0;j<8;j++){
        const a=tau*j/8;
        stone(gold,.0345*cos(a),.0345*sin(a),.018*side,.0048,.0021,.00185,a);
      }
    }
    for(const s of [-1,1]) {
      const path=new T.CatmullRomCurve3([[0,0],[.012,.125],[-.006,.25],[-.071,.375],
        [-.164,.477],[-.193,.543],[-.188,.588]].map(([x,y])=>new T.Vector3(x,y*s,0)));
      function point(t,angle=0,relief=0){
        const p=path.getPoint(t), f=path.getTangent(t);
        const width=.014+.005*sin(t*PI)-.006*ease((t-.59)/.41)+relief;
        const edge=cos(angle)*width*s;
        return [p.x+f.y*edge,p.y-f.x*edge,.65*width*sin(angle)];
      }
      function ribbon(m,start,end,steps,relief=0) {
        const g=new T.BufferGeometry(), positions=[], uv=[], indices=[];
        for(let i=0;i<=steps;i++) for(let j=0;j<12;j++) {
          positions.push(...point(start+(end-start)*i/steps,s*tau*j/12,relief));
          uv.push(i/steps,j/12);
          if(i===steps)continue;
          const a=i*12+j,b=i*12+(j+1)%12;
          indices.push(a,a+12,b,b,a+12,b+12);
        }
        g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
        g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        g.setIndex(indices);
        g.computeVertexNormals();
        add(m,g);
      }
      ribbon(lacquer,0,1,52);
      for(const angle of [0,PI])
        scroll(gold,Array.from({length:29},(_,i)=>point(i/28,angle)),.00195,48);
      // Chestnut leather, oblique creases and a fine row of gilt stitches.
      for(const [start,end,n] of [[.036,.203,7],[.706,.82,4]]) {
        ribbon(hide,start,end,n*2,.0025);
        for(let j=1;j<n;j++){
          const t=start+(end-start)*j/n;
          scroll(lacquer,Array.from({length:13},(_,k)=>{
            const a=tau*k/12;
            return point(t+.007*cos(a),a,.0024);
          }),.00076,15);
        }
        for(const side of [-1,1]) for(let j=0;j<n;j++){
          const t=start+(end-start)*(j+.5)/n;
          scroll(gold,[-1,0,1].map(k=>point(t+.0058*k,(.93-.05*k)*side,.003)),.00097,3);
        }
      }
      for(const t of [.203,.214,.445,.695,.706,.82,.942,.987]) {
        const r=t===.203||t===.706||t===.82 ? .0025:0;
        scroll(gold,Array.from({length:17},(_,i)=>point(t,i*tau/16,r)),r||.00155,20);
      }
      // Paired cloud arabesques on both faces of the black lacquer.
      for(const face of [-1,1]) for(const base of [.233,.47]) {
        const motif=[[0,-.4],[.035,.12],[.058,.55],[.092,.44],[.111,.09],
          [.098,-.4],[.07,-.31],[.075,.13],[.087,.06]];
        const cloud=motif.map(([t,a])=>point(base+t,(PI/2+a)*face));
        scroll(gold,cloud,.00165,24);
        scroll(gold,[[.09,-.4],[.115,-.49],[.148,.08],[.178,.37]]
          .map(([t,a])=>point(base+t,(PI/2+a)*face)),.00145);
      }
      stone(gold,-.188,.588*s,0,.008,.01,.006);
    }
  } else {
    // A quiet silhouette while travelling. The gold flowers echo the mirror.
    const covered=form==='case';
    for(const list of parts.values()) for(const g of list)g.scale(.37,.37,.37);
    if(covered||form==='moon')for(const list of parts.values())for(const g of list.splice(0))g.dispose();
    const outline=y=>-.082*y*y;
    function enamel(mat,a,b,w,d,end=w) {
      const g=new T.CylinderGeometry(end,w,b-a,16).translate(0,(a+b)/2,0);
      const v=g.attributes.position;
      for(let i=0;i<v.count;i++)
        v.setXYZ(i,v.getX(i)+outline(v.getY(i)),v.getY(i),v.getZ(i)*d);
      g.computeVertexNormals();add(mat,g);
    }
    const band=(y,w=.025,size=.009)=>enamel(gold,y,y+size,w,.61);
    if(covered){
      enamel(lacquer,.01,.795,.025,.57,.021);
      for(const y of [.02,.037,.186,.201,.572,.588,.736,.754,.787])band(y,y<.4?.027:.0235,.006);
      enamel(gold,.79,.814,.022,.64,.017);
      for(const y of [.112,.48]){
        enamel(hide,y-.032,y+.032,.026,.62);
        for(const sign of [-1,1])band(y+sign*.03-.002,.0265,.004);
      }
      for(const face of [-1,1]){
        for(const side of [-1,1]){
          scroll(gold,Array.from({length:16},(_,i)=>{
            const y=.04+i*.049;
            return [outline(y)+side*.016,y,face*(.011-.003*y)];
          }),.0012,28);
          for(const y of [.23,.33,.63]){
            scroll(gold,[[0,0],[.009,.013],[.012,.03],[.004,.04],[0,.031],[.006,.025]]
              .map(([x,h])=>[outline(y+h)+x*side,y+h,face*.014]),.00145);
          }
        }
      }
    }else if(form==='moon'){
      const curve=Array.from({length:20},(_,i)=>{
        const y=.006+i*.043;
        return [outline(y),y,0];
      });
      feather(curve,.0245,silver,32);
      scroll(inlay,curve.map(([x,y])=>[x,y,.007]),.0016,32);
    }
    if(form==='hilt'){
      enamel(hide,-.195,-.012,.016,.8);
      for(let i=0;i<11;i++)enamel(lacquer,-.187+i*.015,-.181+i*.015,.017,.84);
      for(const y of [-.212,-.192,-.057,-.043])band(y,.019,.008);
      stone(gold,outline(-.211),-.211,0,.022,.014,.016);
      for(const sign of [-1,1])stone(gold,.032*sign,0,0,.024,.011,.012);
    }
  }
  for(const [m,partsList] of parts) {
    if(!partsList.length)continue;
    const mesh=new T.Mesh(mergeGeometries(partsList),m);
    mesh.castShadow=mesh.receiveShadow=m!==inlay;
    group.add(mesh);
    for(const g of partsList)g.dispose();
  }
  return group;
}

const veil = T => ({
  transparent:true, depthWrite:false, side:T.DoubleSide, blending:T.AdditiveBlending,
  vertexShader:`varying vec2 vUV;
    void main(){ vUV=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
});
function arc(T) {
  const geometry=new T.PlaneGeometry(1,1,56,1);
  const fade={value:1};
  const material=new T.ShaderMaterial({...veil(T), uniforms:{fade},fragmentShader:`
    varying vec2 vUV;
    uniform float fade;
    void main(){
      float s=vUV.x, t=vUV.y;
      float d=abs(t-.882+.055*sin(s*5.));
      float head=smoothstep(0.,.79,s)*(1.-smoothstep(.93,1.,s));
      float line=exp(-460.*d*d)+.4*exp(-62.*d*d);
      float haze=exp(-5.*d*d)*(1.+.1*sin(t*66.+s*5.));
      float hair=exp(-200.*abs(t-.55-.14*sin(5.*s)))+exp(-160.*abs(t-.31-.075*sin(9.*s)));
      vec3 light=vec3(.42,.34,.23)*haze+vec3(1.1,1.05,.97)*line+vec3(1.,.67,.26)*hair;
      gl_FragColor=vec4(light,fade*head*(1.-smoothstep(.945,1.,t)));
    }`});
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.visible=false;
  const p=geometry.attributes.position;
  // Remember the world-space pose at each frame. The ribbon follows the
  // hand even as the traveller changes direction or a pose is interrupted.
  const samples=Array.from({length:32},()=>({base:new T.Vector3(),tip:new T.Vector3(),age:0}));
  const point=new T.Vector3(),base=new T.Vector3();
  // Cubic interpolation rounds the long chords between render frames. Keep
  // the sampled radius so fast turns don't shorten the outer edge.
  function curve(out,field,i,u){
    const a=samples[max(0,i-1)][field],b=samples[i][field];
    const c=samples[i+1][field],d=samples[min(i+2,count-1)][field];
    const v=1-u;
    return out.lerpVectors(b,c,u*u*(3-2*u))
      .addScaledVector(c,.5*u*v*v).addScaledVector(a,-.5*u*v*v)
      .addScaledVector(d,-.5*u*u*v).addScaledVector(b,.5*u*u*v);
  }
  let count=0,previous=0;
  function draw(t,dt,moon) {
    mesh.visible=false;
    if(t<-.106 || t>=.148){count=0;return;}
    if(t<previous)count=0;
    previous=t;
    const slot=samples.pop();
    slot.base.set(-.007,.28,0);slot.tip.set(-.056,.835,0);
    moon.localToWorld(slot.base);moon.localToWorld(slot.tip);
    for(let i=0;i<count&&i<samples.length;i++)samples[i].age+=dt;
    slot.age=0;samples.unshift(slot);
    count=min(count+1,samples.length);
    const duration=.096;
    while(count>2&&samples[count-2].age>duration)count--;
    if(count<2)return;
    mesh.visible=true;
    fade.value=.85*ease((t+.088)/.077)*(1-ease((t-.026)/.109));
    let i=0;
    for(let k=0;k<=56;k++){
      const age=duration*k/56;
      while(i<count-2&&samples[i+1].age<age)i++;
      const a=samples[i],b=samples[i+1],u=clamp((age-a.age)/max(.001,b.age-a.age));
      curve(base,'base',i,u);
      curve(point,'tip',i,u).sub(base).setLength(.557).add(base);
      p.setXYZ(56-k,point.x,point.y,point.z);
      p.setXYZ(113-k,base.x,base.y,base.z);
    }
    p.needsUpdate=true;
  }
  return {mesh,draw};
}

// The gold seal uses the same eight lobes as the traveller's mirror. The
// ornament hangs in space for a moment after the hands have moved apart.
function sunSeal(T,scene,hero,sun) {
  const power={value:0},clock={value:0},flash={value:0};
  const rosette=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({...veil(T),
    uniforms:{power,clock,flash},fragmentShader:`
      varying vec2 vUV;
      uniform float power,clock,flash;
      float thin(float d){ return 1.-smoothstep(.004,.011+fwidth(d),abs(d)); }
      void main(){
        vec2 p=vUV*2.-1.;
        float r=length(p),a=atan(p.y,p.x)+clock*.34;
        float petal=cos(a*8.), bud=cos(a*16.);
        float d=r-.69-.075*petal;
        float line=thin(d)+.66*thin(d+.062)+thin(r-.835);
        line+=thin(r-.295-.16*petal)*.66+thin(r-.47+.1*petal)*.58;
        float beads=thin(r-.875)*pow(abs(cos(a*24.)),12.)+thin(r-.78)*pow(.5-.5*bud,9.);
        float pulse=.86+.14*sin(8.*clock);
        float light=exp(-6.*r*r)+.27*exp(-13.*abs(d))+.27*exp(-21.*abs(r-.835));
        float glint=exp(-44.*r*r)+.53*exp(-60.*abs(p.y)-3.2*abs(p.x));
        vec3 gold=vec3(1.,.45,.062)*light+vec3(1.,.71,.27)*(.53*line+.8*beads);
        vec3 core=vec3(1.3,1.15,.76)*glint*(1.+flash);
        gl_FragColor=vec4(gold*pulse+core,power*(1.-smoothstep(.9,1.,r)));
      }`}));
  rosette.visible=false;
  scene.add(rosette);

  // Four flowing ribbons share a draw call. Vertex positions encode progress,
  // side and strand; the shader extrudes each strip facing the current camera.
  const palm={value:new T.Vector3()},seed={value:new T.Vector3()};
  const north={value:new T.Vector3()},south={value:new T.Vector3()};
  const paths=[-2,-1,1,2].map(id=>{
    const g=new T.PlaneGeometry(1,2,28,1);
    return g.translate(.5,0,id);
  });
  const threads=new T.Mesh(mergeGeometries(paths),new T.ShaderMaterial({...veil(T),
    uniforms:{palm,seed,north,south,clock,power},
    vertexShader:`
      uniform vec3 palm,seed,north,south;
      uniform float clock,power;
      varying vec2 vUV;
      varying float branch;
      void main(){
        float t=position.x,side=sign(position.z);
        branch=step(1.5,abs(position.z));
        vec3 end=mix(palm,side>0.?north:south,branch);
        vec3 axis=end-seed;
        float a=9.*t-clock*6.2;
        vec3 flow=vec3(cos(a),sin(a),0.)*(1.-branch);
        flow+=vec3(-.38,side*.7,.16)*branch;
        vec3 pos=seed+axis*t+flow*side*sin(t*3.14159)*(.054-.025*power);
        vec3 eye=normalize(cameraPosition-pos);
        vec3 across=normalize(cross(axis,eye)+vec3(0.,.0001,0.));
        pos+=across*position.y*mix(.055,.025,branch);
        vUV=vec2(t,position.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      uniform float clock,power;
      varying vec2 vUV;
      varying float branch;
      void main(){
        float t=vUV.x,w=vUV.y*vUV.y;
        float glow=.64+.36*sin(t*16.-clock*12.);
        vec3 light=vec3(1.,.77,.39)*exp(-88.*w)+vec3(1.,.42,.07)*exp(-5.*w)*glow;
        gl_FragColor=vec4(light,power*(1.-.28*branch));
      }`}));
  for(const path of paths)path.dispose();
  threads.frustumCulled=false;threads.visible=false;scene.add(threads);
  let age=1;
  function step(dt,time,charge,release) {
    if(release)age=0;
    else age=min(1,age+dt/.285);
    clock.value=time;flash.value=1-age;
    power.value=charge>0 ? charge:1-ease(age);
    threads.visible=charge>0;
    rosette.visible=charge>0||age<1;
    if(!rosette.visible)return;
    if(charge>0||release){
      hero.root.getWorldQuaternion(rosette.quaternion);
      sun.getWorldPosition(palm.value);
      hero.rightHand.getWorldPosition(seed.value);
      sun.localToWorld(north.value.set(-.188,.588,0));
      sun.localToWorld(south.value.set(-.188,-.588,0));
      rosette.position.copy(palm.value);rosette.translateZ(.065);
    }
    if(charge>0)rosette.scale.setScalar(.12+.69*charge+.012*sin(time*9));
    else{
      rosette.scale.setScalar(.81+.89*ease(age));
      rosette.translateZ(dt*2.1);
    }
  }
  return {step};
}

function halo(T) {
  const progress={value:0};
  const mat=new T.ShaderMaterial({...veil(T), uniforms:{progress},fragmentShader:`
    varying vec2 vUV;
    uniform float progress;
    float lace(float x, float k){return exp(-k*abs(x));}
    void main(){
      vec2 p=vUV*2.-1.;
      float r=length(p), a=atan(p.y,p.x)+progress*.4;
      float petals=cos(a*8.);
      float runner=1.-pow(1.-progress,3.);
      float fade=smoothstep(0.,.08,progress)*(1.-smoothstep(.42,1.,progress));
      float flash=lace(r-.963*runner,18.);
      float rings=lace(r-.962,168.)+lace(r-.916,340.);
      float jewels=lace(r-.87,92.)*pow(abs(cos(32.*a)),6.);
      float crest=lace(r-.54-.19*petals,114.)+lace(r-.47+.15*petals,108.);
      vec3 sun=vec3(1.,.63,.21)*(rings+jewels+.65*crest);
      vec3 moon=vec3(.94,.84,.61)*(flash+.38*lace(r-.55,5.));
      gl_FragColor=vec4(sun+moon,fade);
    }`});
  const mesh=new T.Mesh(new T.PlaneGeometry(12.47,12.47).rotateX(-PI/2),mat);
  mesh.visible=false;
  let age=1;
  return {mesh,show(point){age=0;mesh.position.copy(point);mesh.position.y+=.041;},
    step(dt){age=min(1,age+dt/.89);progress.value=age;mesh.visible=age<1;}};
}

// A single dynamic batch handles fading trails and impact flecks. Slots are
// recycled in sequence and expire even when the player changes form.
function motes(T, scene) {
  const count=256;
  const batch=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
  }),count);
  batch.frustumCulled=false;batch.count=0;scene.add(batch);
  const pool=Array.from({length:count},()=>({p:new T.Vector3(),v:new T.Vector3(),c:new T.Color(),age:1,duration:0}));
  let slot=0;
  const temp=new T.Object3D(),up=new T.Vector3(0,1,0),dir=new T.Vector3(),color=new T.Color();
  function spawn(x,y,z,vx,vy,vz,c,r,duration) {
    const m=pool[slot];
    slot=(slot+1)%count;
    m.p.set(x,y,z); m.v.set(vx,vy,vz); m.c.setHex(c);
    m.age=0;m.duration=duration;m.radius=r;
  }
  function step(dt) {
    let used=0;
    for(const m of pool) {
      m.age+=dt;
      if (m.age>=m.duration) continue;
      const f=1-m.age/m.duration, r=f*m.radius;
      m.p.addScaledVector(m.v,dt);
      m.v.y-=dt*5;
      temp.position.copy(m.p);
      temp.quaternion.setFromUnitVectors(up,dir.copy(m.v).normalize());
      temp.scale.set(r,r*(1+1.13*m.v.length()),r);
      temp.updateMatrix();
      batch.setMatrixAt(used,temp.matrix);
      batch.setColorAt(used++,color.copy(m.c).multiplyScalar(.34+.92*f));
    }
    batch.count=used;
    if(used) { batch.instanceMatrix.needsUpdate=true;batch.instanceColor.needsUpdate=true; }
  }
  return {spawn,step};
}

export function createRelics(T,scene,hero,mats) {
  const sun=apparition(T,'sun'), ray=apparition(T,'moon'), sheath=apparition(T,'case');
  const grip=apparition(T,'hilt'), heldSun=sun.clone(), moon=new T.Group();
  // Keep the mirror flower at its original size as the silver light extends.
  // The paired sockets use exactly the same pivot as the traveller's pose.
  moon.name='Moon mirror';
  moon.add(grip.clone(),ray);
  for(const mesh of ray.children)mesh.material.emissive.setHex(0x777065);
  hero.hipMount.add(sheath);sheath.add(grip);
  sheath.rotation.set(-2.24,-.36,.02,'YXZ');
  hero.rightHand.add(moon);hero.leftHand.add(heldSun);
  hero.backMount.add(sun);
  sun.position.set(.134,-.045,-.076);
  sun.rotation.set(.052,0,-.55);
  const rest=new T.Quaternion().setFromEuler(new T.Euler(.92,-1.27,0,'XYZ'));
  const raised=new T.Quaternion().setFromEuler(new T.Euler(0,-PI/2,0));
  const forward=new T.Quaternion().setFromEuler(new T.Euler(PI/2,0,0));
  const local=new T.Quaternion(),pose=new T.Quaternion();
  const slash=arc(T), seal=halo(T), sparks=motes(T,scene), flare=sunSeal(T,scene,hero,heldSun);
  scene.add(slash.mesh,seal.mesh);
  const gold=0xffb143, pearl=0xf7e7c7, ivory=0xffedb4;
  const up=new T.Vector3(0,1,0), dir=new T.Vector3(), temp=new T.Vector3();
  let time=0, mode='blade', cast=0, carry=0, prior=0;
  const light=new T.MeshBasicMaterial({color:0xfff3c1,toneMapped:false});
  const core=new T.SphereGeometry(.039,10,6);
  const trail=new T.PlaneGeometry(1,1);
  const cometGold=new T.ShaderMaterial({...veil(T),vertexShader:`
    varying vec2 vUV;
    void main(){
      vUV=uv;
      vec3 pos=modelMatrix[3].xyz;
      vec3 axis=modelMatrix[1].xyz;
      vec3 eye=normalize(cameraPosition-pos);
      vec3 across=normalize(cross(axis,eye)+vec3(0.,.0001,0.));
      pos+=axis*2.16*(uv.y-.83)+across*.46*position.x;
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
    }`,fragmentShader:`
    varying vec2 vUV;
    void main(){
      float t=vUV.y,x=vUV.x*2.-1.;
      float d=abs(t-.83);
      float halo=exp(-6.*x*x-64.*d*d);
      float ember=exp(-54.*x*x-360.*d*d);
      float trail=smoothstep(0.,.73,t)*(1.-smoothstep(.83,.97,t));
      float strand=abs(x)-.17*sin((t+.31)*10.)-.06;
      float line=exp(-560.*strand*strand)+.8*exp(-280.*x*x);
      vec3 gold=vec3(1.25,.48,.046)*(halo+trail*(.67*line+.61*exp(-21.*x*x)));
      vec3 white=vec3(2.4,1.97,1.28)*(ember+exp(-93.*x*x)*trail);
      gl_FragColor=vec4(gold+white,1.);
    }`});
  const comets=Array.from({length:6},()=>{
    const mesh=new T.Group();
    mesh.add(new T.Mesh(core,light),new T.Mesh(trail,cometGold));
    mesh.visible=false;scene.add(mesh);
    return {mesh,start:new T.Vector3(),end:new T.Vector3(),age:0,duration:0};
  });
  let next=0;
  function fly(from,to,duration) {
    const f=comets[next];
    next=(next+1)%comets.length;
    if(heldSun.visible)heldSun.getWorldPosition(f.start);
    else f.start.copy(from);
    f.end.copy(to);
    f.duration=max(.02,duration);f.age=0;
    f.mesh.position.copy(f.start);f.mesh.visible=true;
    f.mesh.quaternion.setFromUnitVectors(up,dir.subVectors(to,f.start).normalize());
  }
  function hit(p) {
    for(let i=0;i<31;i++) {
      const a=i*2.4+time,r=1.5+4*sin(i+time)**2;
      sparks.spawn(p.x,p.y,p.z,r*sin(a),2.8*cos(i*5.1)+1.1,r*cos(a),
        i%3===0 ? ivory : mode==='bow' ? gold : pearl,.014+.014*cos(a*3)**2,.21+.17*sin(i)**2);
    }
  }
  function burst(p) {
    seal.show(p);
    for(let i=0;i<110;i++){
      const a=i*2.4,r=.2+5.35*sin(7.2*i)**2;
      sparks.spawn(p.x+r*sin(a),p.y+.12,p.z+r*cos(a),1.9*sin(a),1.2+4.3*cos(4*a)**2,1.9*cos(a),
        i%3===0?gold:pearl,.024+.024*sin(i)**2,.47+.43*cos(i*5.2)**2);
    }
  }
  function glitter(origin,n,radius) {
    for(let j=0;j<n;j++){
      const a=time*53+j*2.4,h=cos(j*5.1+time);
      sparks.spawn(origin.x,origin.y,origin.z,.63*sin(a),.45+h,.61*cos(a),
        j%3 ? gold : pearl,radius,.17+.14*h*h);
    }
  }
  function update(dt,form='blade',action='idle',progress=0,combo=1,drawn=false) {
    time+=dt;mode=form;
    const p=clamp(progress), slice=action==='slash', charging=action==='cast';
    const free=action!=='down'&&action!=='climb'&&action!=='jump';
    const reach=charging?ease(p/.36)*(1-ease((p-.7)/.3)):0;
    cast+=(reach-cast)*(1-exp(-dt*42));
    const carrying=mode==='bow'&&free&&action!=='burst';
    carry=clamp(carry+(carrying?1:-1)*dt/.22);
    const appear=ease((carry-.38)/.62);
    sun.visible=carry<.63;
    sun.scale.setScalar(.88*(1-ease(carry/.63)));
    heldSun.visible=appear>0;
    heldSun.scale.setScalar(appear);
    heldSun.quaternion.copy(rest);
    if(cast>.001){
      hero.leftHand.getWorldQuaternion(local).invert();
      hero.root.getWorldQuaternion(pose).multiply(raised);
      heldSun.quaternion.slerp(local.multiply(pose),cast);
    }
    if(carry>0&&carry<1&&dt>0){
      sun.getWorldPosition(temp).lerp(heldSun.getWorldPosition(dir),carry);
      dir.set(.31,.09,0).applyQuaternion(hero.root.quaternion);
      glitter(temp.addScaledVector(dir,sin(PI*carry)),3,.015);
    }
    const release=charging&&prior<.62&&p>=.62;
    const charge=charging&&p<.62 ? ease((p-.12)/.44):0;
    prior=charging?p:0;
    flare.step(dt,time,charge,release);
    if(release)glitter(heldSun.getWorldPosition(temp),34,.024);
    else if(charge>0&&dt>0){
      const a=time*14;
      heldSun.localToWorld(temp.set(.04,.24*cos(a),.24*sin(a)));
      sparks.spawn(temp.x,temp.y,temp.z,0,.27-1.1*cos(a),-.6*sin(a),ivory,.016*charge,.24);
    }

    // Handoffs coincide with the two brief contact poses. In between them
    // the moon follows the wrist, including pauses and the running cycle.
    const opening=action==='draw',closing=action==='sheathe',bursting=action==='burst';
    const inHand=opening?p>=.395:closing?p<.613:bursting?p>.04&&p<.97:drawn||slice;
    const visible=free&&inHand&&(mode==='blade'||bursting);
    if(visible!==moon.visible&&dt>0&&dt<.2)glitter(sheath.getWorldPosition(temp),13,.018);
    grip.visible=!visible;
    moon.visible=visible;
    const {peak,duration}=moonCuts[combo-1];
    if(visible){
      const lift=opening?ease((p-.395)/.28):closing?ease((.613-p)/.33):1;
      const length=opening?ease((p-.395)/.51):closing?ease((.613-p)/.49):
        bursting?ease((p-.04)/.12)*(1-ease((p-.83)/.14)):1;
      ray.visible=length>.004;
      ray.scale.y=length;
      const shine=.68+(1-length)*3+(slice?1.68*ease(1-Math.abs(p-peak)*3):0);
      for(const mesh of ray.children)mesh.material.emissiveIntensity=shine;
      moon.quaternion.copy(forward);
      if(lift<1){
        hero.rightHand.getWorldQuaternion(local).invert();
        sheath.getWorldQuaternion(pose);
        moon.quaternion.copy(local).multiply(pose).slerp(forward,lift);
      }
      moon.position.set(0,.108,0).applyQuaternion(moon.quaternion);
      if(dt>0&&(length<1||slice&&Math.abs(p-peak)<.22)){
        ray.localToWorld(temp.set(-.049,.775,0));
        glitter(temp,length<1?3:2,.013);
      }
    }
    slash.draw(slice&&visible?(p-peak)*duration:-1,dt,moon);
    seal.step(dt);
    for(const f of comets) {
      if(!f.mesh.visible) continue;
      const start=f.age/f.duration;
      f.age=min(f.duration,f.age+dt);
      const phase=f.age/f.duration;
      f.mesh.position.lerpVectors(f.start,f.end,phase);
      f.mesh.scale.y=min(1,f.start.distanceTo(f.mesh.position)/1.8);
      for(let i=0;i<5;i++){
        temp.lerpVectors(f.start,f.end,start+(phase-start)*i/5);
        const a=time*39+i*2.4;
        sparks.spawn(temp.x,temp.y,temp.z,.49*sin(a),.41+.4*cos(a),.22*cos(2*a),i%2 ? ivory : gold,.014,.218);
      }
      f.mesh.visible=phase<1;
    }
    sparks.step(dt);
  }
  update(0);
  return {update,fly,hit,burst};
}

import * as T from 'three';
import { silkPattern } from './brocade.js';
import { instances, paint, random } from './environment.js';

// A fleeting scene inside the mirror. Its pool, stalls and silks are an
// interpretation of a market anecdote, independent of the street collision map.
const {PI,sin,cos,exp,hypot,atan2}=Math;
const tau=PI*2,level=.068;
const centres=[[-1.3,1.58,24.5],[0,1.82,23.7],[1.3,1.58,24.5]];
const dyes=['#a22419','#066059','#363673'];

const oak=0xd0995e,cedar=0xa0542c,lacquer=0x642717,gold=0xf4ba56,brass=0xa36732;
const both=[-1,1];
function workshop(root,mats){
  const rng=random(1425),ticks=[];
  const wood=mats.wood,stone=mats.stone,plain=new T.MeshStandardMaterial({roughness:.87});
  const metal=new T.MeshStandardMaterial({roughness:.37,metalness:.33});
  const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,12);
  const ball=new T.SphereGeometry(1,16,10);
  const torus=new T.TorusGeometry(1,.059,6,40);
  const batches=new Map();
  function make(geometry,material,values){
    const key=geometry.id+':'+material.id;
    if(!batches.has(key))batches.set(key,{geometry,material,items:[]});
    batches.get(key).items.push(values);
  }
  function box(x,y,z,w,h,d,color=cedar,mat=wood,ry=0,rx=0,rz=0){
    make(cube,mat,[x,y,z,w,h,d,color,ry,rx,rz]);
  }
  function oval(x,y,z,w,h,d,color,mat=plain){
    make(ball,mat,[x,y,z,w,h,d,color]);
  }
  function ring(x,y,z,r,color,mat=metal,vertical=false){
    make(torus,mat,[x,y,z,r,r,r,color,0,vertical?0:PI/2]);
  }
  function rod(a,b,r,color=cedar,mat=wood){
    const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z;
    make(cylinder,mat,[x+dx*.5,y+dy*.5,z+dz*.5,r,hypot(dx,dy,dz),r,color,atan2(dx,dz),atan2(hypot(dx,dz),dy)]);
  }
  function mesh(geo,mat,x,y,z){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);root.add(m);
    m.castShadow=m.receiveShadow=mat.isMeshStandardMaterial&&!mat.transparent;
    return m;
  }
  const soft=paint(96,96,c=>{
    const wash=c.createRadialGradient(48,48,0,48,48,48);
    for(const [offset,value] of [[0,1],[.28,.48],[.73,.081],[1,0]])
      wash.addColorStop(offset,'rgba(255,255,255,'+value+')');
    c.fillStyle=wash;c.fillRect(0,0,96,96);
  });
  function glow(size,color){
    const m=new T.Sprite(new T.SpriteMaterial({map:soft,transparent:true,color,
      depthWrite:false,blending:T.AdditiveBlending}));
    m.scale.set(size,size,1);root.add(m);return m;
  }
  function finish(){
    for(const {geometry,material,items} of batches.values())instances(root,geometry,material,items);
    batches.clear();
  }
  return {root,mats,rng,ticks,wood,stone,plain,metal,box,oval,ring,rod,make,glow,mesh,finish};
}

// Use the same silk atlas for the hanging cloth and its rippled reflection.
// The gold outlines are also a mask, so only the woven threads catch light.
function brocade(rng){
  const mask=paint(1536,664,c=>{
    c.fillStyle='#080808';c.fillRect(0,0,1536,664);
    c.strokeStyle=c.fillStyle='#fff';c.lineJoin=c.lineCap='round';
    function circle(x,y,r,w){
      c.beginPath();c.arc(x,y,r,0,tau);
      if(w){c.lineWidth=w;c.stroke();}else c.fill();
    }
    function blossom(x,y,size,n){
      c.save();c.translate(x,y);c.scale(size,size);
      for(let j=0;j<n;j++){
        c.rotate(tau/n);
        c.beginPath();c.moveTo(0,-.16);
        c.bezierCurveTo(2.24/n,-.41,2.16/n,-.61,0,-1);
        c.bezierCurveTo(-2.16/n,-.61,-2.24/n,-.41,0,-.16);
        c.fill();
      }
      circle(0,0,.124);c.restore();
    }
    for(let i=0;i<3;i++){
      c.save();c.translate(256+512*i,332);
      c.lineWidth=4;
      for(const d of [11,19,39,46])c.strokeRect(-256+d,-332+d,512-d*2,664-d*2);
      for(const sign of both){
        for(let j=-14;j<=14;j++)circle(sign*227,j*20,3.4);
        for(let j=-11;j<=11;j++)circle(j*20,sign*303,3.6);
        for(const k of both){
          c.save();c.scale(k,sign);c.translate(179,249);
          blossom(0,0,22,8);
          c.lineWidth=3.25;
          c.stroke(new Path2D('M19 4 Q12 26 -13 26 H-148 Q-165 26 -171 11 C-181 -14 -145 -24 -137 -5 C-130 11 -155 18 -156 5 Q-156 -1 -150 -3 M-109 26 C-77 16 -74 -12 -106 -10 C-123 -8 -120 12 -111 11 Q-100 11 -103 3 M-13 26 C-46 26 -47 -22 -10 -30 Q25 -38 17 -76 Q10 -108 -11 -91 Q-23 -78 -6 -72 Q9 -70 4 -85'));
          c.restore();
        }
        blossom(0,sign*230,23,6);
      }
      for(const [r,w] of [[197,3],[187,7],[156,3],[148,4],[113,6],[102,2],[79,3],[22,4]])circle(0,0,r,w);
      for(let j=0;j<44;j++){
        const a=tau*j/44;
        circle(171*cos(a),171*sin(a),j%2?4.4:6.6);
      }
      for(let j=0;j<16;j++){
        c.rotate(PI/8);c.lineWidth=3.6;
        c.stroke(new Path2D('M0 -115 Q-18 -117 -19 -128 Q-20 -136 0 -146 Q20 -136 19 -128 Q18 -117 0 -115'));
        circle(0,-131,4.7);
      }
      blossom(0,0,72,[8,6,10][i]);
      for(let j=0;j<24;j++){
        const a=tau*j/24;
        circle(91*cos(a),91*sin(a),j%2?2:4);
      }
      c.restore();
    }
  });
  const atlas=paint(1536,664,c=>{
    c.drawImage(mask.image,0,0);
    const pixels=c.getImageData(0,0,1536,664),data=pixels.data;
    const swatches=dyes.map(hex=>hex.slice(1).match(/../g).map(v=>parseInt(v,16)));
    for(let y=0;y<664;y++)for(let x=0;x<1536;x++){
      const j=4*(y*1536+x),u=x%512-256,v=y-332,paint=swatches[x>>9];
      const k=data[j]/255,r2=u*u+v*v;
      const damask=sin(u*.098+sin(v*.103))*cos(v*.084+cos(u*.062));
      const light=1+.15*damask+.068*cos((u-v)*2)+.08*rng();
      const thread=.87+.085*sin(.025*u+.018*v)+.057*cos(v*PI)+rng()*.103;
      const shine=(r2<105*105?.67:r2<149*149?.86:1)*light;
      data[j]=Math.min(255,paint[0]*shine*(1-k)+254*k*thread);
      data[j+1]=Math.min(255,paint[1]*shine*(1-k)+207*k*thread);
      data[j+2]=Math.min(255,paint[2]*shine*(1-k)+118*k*thread);
    }
    c.putImageData(pixels,0,0);
  });
  atlas.anisotropy=mask.anisotropy=4;
  return {atlas,mask};
}

function standard(s,index,art,target){
  const [x,y,z]=centres[index];
  const {rod,oval,metal,box,ring,stone}=s;
  const back=z-.178,bar=y+.612;
  box(x,.101,back,.496,.183,.469,0xb6a587,stone);
  box(x,.203,back,.339,.093,.318,0xcec4af,stone);
  rod([x,.19,back],[x,bar+.133,back],.044,lacquer);
  for(const h of [.26,.305,.631,bar-.088,bar+.065]){
    rod([x,h-.021,back],[x,h+.021,back],.056,brass,metal);
    ring(x,h+.018,back,.056,gold);
  }
  oval(x,bar+.141,back,.056,.081,.056,gold,metal);
  rod([x,bar,back],[x,bar,z+.035],.039,brass,metal);
  rod([x-.53,bar,z],[x+.53,bar,z],.031,cedar);
  for(const d of both){
    const b=x+d*.492;
    rod([b,bar,z],[b+.045*d,bar,z],.037,gold,metal);
    oval(b+d*.05,bar,z,.032,.049,.044,brass,metal);
    rod([x,bar+.118,back],[x+.389*d,bar,z],.007,brass);
    rod([x,bar-.385,back],[x+.369*d,bar,z],.017,cedar);
  }
  for(let j=-2;j<=2;j++){
    const a=x+j*.177;
    ring(a,bar-.012,z,.045,gold,metal,true);
    box(a,bar-.058,z,.044,.123,.017,0xb7853d,s.plain);
  }
  const cuts=28,rows=36,g=new T.PlaneGeometry(.82,1.06,cuts,rows);
  const {position:p,uv}=g.attributes;
  for(let j=0;j<p.count;j++)uv.setX(j,(uv.getX(j)+index)/3);
  p.setUsage(T.DynamicDrawUsage);
  const mat=new T.MeshStandardMaterial({map:art.atlas,emissiveMap:art.mask,
    emissive:0xffb549,bumpMap:art.mask,bumpScale:.0017,roughness:.62,side:T.DoubleSide});
  const fabric=s.mesh(g,mat,x,y,z);
  fabric.frustumCulled=false;
  const boss=s.glow(1.03,0xffac39);
  const pulse=s.glow(.48,0xffdf75);
  // A little space behind the rail lets the silk swing back on impact.
  const move=new T.Object3D(),beads=[];
  for(let n=0;n<=cuts;n+=2)beads.push(n);
  const tassel=new T.LatheGeometry([[0,-.168],[.015,-.162],[.019,-.154],[.012,-.083],[.006,-.062],
    [.016,-.056],[.014,-.037],[.006,-.029],[.004,0]].map(p=>new T.Vector2(...p)),9);
  const thread=new T.InstancedMesh(tassel,s.metal,beads.length);
  thread.instanceMatrix.setUsage(T.DynamicDrawUsage);
  for(let k=0;k<beads.length;k++)thread.setColorAt(k,new T.Color(k%2?0xd38e38:0xffd988));
  thread.frustumCulled=false;s.root.add(thread);
  s.ticks.push((t,active,hit)=>{
    const a=hit?.index===index?hit.age:12,bounce=exp(-3.71*a),swing=bounce*sin(a*14.63);
    const gust=sin(t*1.47+.5*x)+.44*cos(2.2*t+x);
    const tilt=hit?.index===index?T.MathUtils.clamp((hit.x-x)*2.8,-1,1):0;
    for(let v=0;v<=rows;v++)for(let u=0;u<=cuts;u++){
      const j=v*(cuts+1)+u,f=v/rows,w=u/cuts-.5;
      const wave=sin(t*3.68-6*f+x+1.44*w);
      const fold=sin(w*26+1.36*f+.71*wave)+.5*sin(39*w+f*4-t*1.41);
      const pull=.064*gust*f+.041*wave*f*f+.069*tilt*swing*f;
      const ahead=f*(.048+.079*wave+.089*gust)-.48*swing*f*(.89+tilt*w*.76);
      p.setXYZ(j,w*.82+pull,.53-f*1.06+.36*ahead*ahead+.016*f*fold+.022*f*f*wave,
        -.014+.018*fold*(.43+.57*f)+ahead);
    }
    p.needsUpdate=true;g.computeVertexNormals();
    target.fromBufferAttribute(p,(p.count-1)/2).add(fabric.position);
    for(let j=0;j<beads.length;j++){
      move.position.fromBufferAttribute(p,rows*(cuts+1)+beads[j]).add(fabric.position);
      move.rotation.set(.39*gust+1.27*bounce*sin(a*21-j*.22)+.155*sin(t*5+j*.7),0,
        .18*sin(t*3+x+j*.15)+.34*bounce*sin(19*a+j*.72));
      move.scale.setScalar(j%2?.54:j%7?.76:1.18);move.updateMatrix();thread.setMatrixAt(j,move.matrix);
    }
    thread.instanceMatrix.needsUpdate=true;
    const lit=index===active?(1.19+.21*sin(4*t)):0;
    mat.emissiveIntensity=.045+lit*1.58+4.8*bounce;
    boss.position.copy(target);boss.position.z+=.12;
    pulse.position.copy(boss.position);
    boss.material.opacity=.27*lit+.55*bounce;
    pulse.material.opacity=.49*lit+.85*bounce;
  });
}

// Intersect each reflected ray with the silk plane in world space. This
// preserves parallax and lets the real cloth colour and illuminated mark
// move in the water without drawing the entire market a second time.
function shallows(s,art,targets){
  const ripples=paint(144,144,c=>{
    const data=c.getImageData(0,0,144,144);
    for(let y=0;y<144;y++)for(let x=0;x<144;x++){
      const k=(y*144+x)*4,u=x*tau/144,v=y*tau/144;
      const a=cos(4*u+7*v),b=sin(9*u-12*v),d=sin(11*u+19*v);
      const w=cos(-7*u+16*v),r=sin(4*v+3*u),q=cos(14*u-2*v);
      data.data[k]=127+35*(a+b+q)+24*(d-w)+16*r;
      data.data[k+1]=127+32*(a-b+d+w)+22*(r-q);
      data.data[k+2]=127+24*(a+b-d-w+r+q);
      data.data[k+3]=255;
    }
    c.putImageData(data,0,0);
  });
  ripples.colorSpace=T.NoColorSpace;ripples.wrapS=ripples.wrapT=T.RepeatWrapping;
  const mat=new T.ShaderMaterial({
    uniforms:{
      ripples:{value:ripples},textile:{value:art.atlas},earth:{value:s.mats.dust.map},sky:{value:s.mats.sky},
      cloth:{value:targets},clock:{value:0},lit:{value:-1},
      impact:{value:new T.Vector3(0,24,40)}
    },
    vertexShader:`
      varying vec3 p;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform vec3 cloth[3],impact;
      uniform float clock,lit;
      uniform sampler2D textile,earth,sky,ripples;
      varying vec3 p;
      float bell(float a){return exp(-a*a);}
      void main(){
        vec2 q=p.xz;
        float t=clock;
        vec3 eye=normalize(cameraPosition-p);
        vec2 phase=q*vec2(9.7,16.9)+vec2(.85,-1.55)*t;
        vec3 wave=texture2D(ripples,q*vec2(.222,.363)+vec2(.011,-.024)*t).rgb-.5;
        vec3 wave2=texture2D(ripples,q*vec2(.471,.772)+vec2(-.017,.033)*t+.049*wave.xy).rgb-.5;
        vec2 slope=.027*wave.xy+.016*wave2.xy+.004*sin(phase.xy+.46*sin(phase.yx));
        slope+=.005*cos(q*vec2(65.,103.)+2.35*t+sin(phase.yx));
        vec3 gravel=texture2D(earth,q*.47+.013*slope).rgb;
        slope+=.022*(texture2D(earth,q*.58+vec2(.014,.034)*t).rg-vec2(.17,.13));
        float shade=1.;
        for(int i=0;i<3;i++){
          vec2 post=vec2(float(i-1)*1.30,i==1?23.522:24.322);
          vec2 radial=q-post;
          float d=max(.01,length(radial));
          slope+=.012*(radial/d)*sin(41.*d-2.98*t-float(i))*exp(-d*2.36);
          shade*=.51+.49*smoothstep(.15,.51,d);
          shade*=1.-.38*bell((radial.y+.478*radial.x)*10.)*smoothstep(-.03,.22,radial.x)*(1.-smoothstep(.7,2.4,radial.x));
        }
        vec2 splash=q-impact.xy;
        float distanceFromFall=length(splash),age=impact.z;
        float delta=distanceFromFall-1.64*age;
        float amplitude=bell(4.2*delta)*.104+bell(5.*(delta+.37))*.051;
        float decay=exp(-1.25*age);
        slope+=splash/max(distanceFromFall,.01)*sin(delta*29.)*amplitude*decay;
        vec3 n=normalize(vec3(slope.x,1.,slope.y));
        vec3 ray=reflect(-eye,n);
        vec3 horizon=texture2D(sky,vec2(.41+.23*ray.x,.52+.55*ray.y)).rgb;
        float eaves=smoothstep(.005,.045,ray.y-abs(ray.x)*.72+.02*sin(phase.x));
        vec3 skyTone=mix(vec3(.074,.066,.054)+.16*horizon,.54*horizon+vec3(.32,.467,.53),eaves);
        vec3 reflected=skyTone;
        float inSilk=0.;
        for(int i=0;i<3;i++){
          vec3 c=cloth[i];
          vec2 a=p.xy+(c.z-p.z)*ray.xy/min(-.15,ray.z)-c.xy;
          vec2 uv=a/vec2(.82,1.06)+.5;
          if(min(uv.x,uv.y)>.0&&max(uv.x,uv.y)<1.&&p.z>c.z){
            uv.x=(uv.x+float(i))/3.;
            reflected=texture2D(textile,uv).rgb*(lit==float(i)?1.76:1.)+vec3(.025,.038,.04);
            inSilk=1.;
          }
          a=p.xy+(c.z-.178-p.z)*ray.xy/min(-.15,ray.z)-vec2(float(i-1)*1.3,c.y);
          if(abs(a.x)<.052&&a.y<-.45&&p.z>c.z-.178)reflected=vec3(.071,.032,.016);
        }
        float shore=min(3.74-abs(p.x),min(29.3-p.z,p.z-20.85));
        float edge=smoothstep(-.06,.37,shore);
        float caustic=pow(max(.0,.74+.55*wave.z+.59*wave2.z),5.);
        vec3 bottom=mix(vec3(.046,.04,.023),vec3(.008,.069,.074),edge);
        bottom+=vec3(.22,.25,.148)*gravel*(.29+caustic*.37);
        float fresnel=pow(1.-max(dot(n,eye),.0),3.);
        vec3 water=mix(bottom,reflected,.065+.42*fresnel+.33*inSilk);
        float glitter=bell((q.x+1.76+.41*sin(q.y))*1.12);
        float glint=pow(max(0.,dot(n,normalize(vec3(.027,1.,-.028)))),4390.);
        water+=vec3(1.,.68,.28)*(glitter*(glint*1.326+.019));
        water*=shade*(.35+.65*edge);
        water+=vec3(.57,.94,1.)*decay*(bell(47.*delta)*.82+bell(33.*(delta+.37))*.43);
        gl_FragColor=vec4(water,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  s.mesh(new T.PlaneGeometry(7.48,8.45).rotateX(-PI/2),mat,0,level,25.075);
  s.ticks.push((t,active,hit)=>{
    mat.uniforms.clock.value=t;mat.uniforms.lit.value=active;
    if(hit?.index===-1)mat.uniforms.impact.value.set(hit.x,hit.z,Math.max(0,hit.age));
    else mat.uniforms.impact.value.z=40;
  });
}

function shower(s){
  const seeds=Array.from({length:88},()=>[s.rng()*tau,s.rng(),s.rng(),s.rng()]);
  const drops=new T.InstancedMesh(new T.IcosahedronGeometry(1),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false}),seeds.length);
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  drops.frustumCulled=false;s.root.add(drops);
  const matrix=new T.Object3D(),colour=new T.Color(),flash=s.glow(1,0xffd582);
  s.ticks.push((t,active,hit)=>{
    const age=hit?.age??10;
    drops.visible=flash.visible=age>=0&&age<1.38;
    if(!drops.visible)return;
    const wet=hit.index===-1;
    flash.position.set(hit.x,wet?level+.027:hit.y,hit.z+.056);
    flash.material.color.setHex(wet?0x9fe7ed:0xffc654);
    flash.scale.setScalar(.48+age*2.24);
    flash.material.opacity=(wet?.61:1.53)*exp(-age*5);
    drops.material.opacity=Math.max(0,Math.min(1,(1.38-age)*1.8));
    let count=0;
    for(const [a,u,v,w] of seeds){
      const rise=wet?1.31+v*2.52:.48+v*2.21;
      const time=age-w*(wet?.058:.119);
      if(time<0)continue;
      const speed=.48+1.8*u;
      const r=wet?time*speed*.824:(1-exp(-time*2.92))*speed*.769;
      const x=hit.x+cos(a)*r;
      const y=(wet?level:hit.y)+time*(rise-(wet?4.9:2.83)*time);
      if(y<level)continue;
      const z=hit.z+sin(a)*r*(wet?1:.23)+(wet?0:.27);
      matrix.position.set(x,y,z);
      const k=(.006+.014*w)*(wet?.75:1.14)*(1-.39*age);
      if(wet){
        matrix.scale.set(k,k*(1+Math.abs(rise-9.8*time)),k);
        matrix.rotation.set(0,-a,-atan2(speed*.824,rise-9.8*time),'YXZ');
        colour.setRGB(.086+.97*w,.2+.97*w,.28+.93*w);
      }else{
        matrix.scale.set(k,.049*v+.016,k*.51);
        matrix.rotation.set(a+time*13,tau*u+t*11,17*time+tau*v);
        colour.setRGB(2.89+1.91*u,.658+1.146*v,.038+.165*w);
      }
      matrix.updateMatrix();drops.setMatrixAt(count,matrix.matrix);drops.setColorAt(count++,colour);
    }
    drops.count=count;drops.instanceMatrix.needsUpdate=true;
    if(count)drops.instanceColor.needsUpdate=true;
  });
}

function banks(s){
  const {rng,box,rod,stone,oval,plain,make}=s;
  // A low, worn bank keeps the gate, shops and street axis visible behind it.
  const pebble=new T.DodecahedronGeometry(1);
  function shore(x,z,side){
    const h=.123+.055*rng();
    box(x,h*.48,z,side?.262:.51,h,side?.475:.275,0xcfbea2,stone,(rng()-.5)*.062);
    for(let n=0;n<4;n++){
      const k=.043+rng()*.111;
      const u=(rng()-.5)*.47,v=-.082+.244*rng();
      const px=side?x-v*Math.sign(x):x+u,pz=side?z+u:z+v;
      make(pebble,stone,[px,.056,pz,k,.047+.076*rng(),k*.81,0xd1bfa3,rng()*5,rng()*.89]);
    }
  }
  for(let j=-7;j<=7;j++)shore(j*.5,20.897,false);
  for(const a of both){
    for(let j=0;j<17;j++)shore(a*3.69,21.169+j*.481,true);
    for(let j=0;j<5;j++){
      const x=a*3.66,z=21.1+j*1.83,h=.33+.15*rng();
      rod([x,0,z],[x,h,z],.075,cedar);
      for(let k=0;k<3;k++)s.ring(x,h-.086+.014*k,z,.078,oak,plain);
      if(j<4)box(x,.156,z+.93,.09,.109,1.83,cedar);
    }
  }
  const clump=new T.ConeGeometry(1,1,4).translate(0,.5,0);
  for(let i=0;i<36;i++){
    const x=i<18?(rng()-.5)*7.23:(i%2?1:-1)*(3.26+.32*rng());
    const z=i<18?20.961+.32*rng():21+5.55*rng();
    for(let n=0;n<12;n++){
      const h=.165+rng()*.311,w=.011+.014*rng();
      make(clump,plain,[x+(rng()-.5)*.18,.038,z+(rng()-.5)*.18,w,h,w*.4,n%3?0x778046:0xa99749,n*2.89,rng()*1.15]);
    }
  }
  for(let n=0;n<41;n++){
    const x=(rng()-.5)*6.82,z=21.46+rng()*6.51,w=.028+.036*rng();
    oval(x,level+.005,z,w,.004,w*.47,n%3?0xc58a39:0x807738);
  }
}

function awnings(s,tray){
  const {box,rod,wood,metal,oval,rng}=s;
  const jar=new T.LatheGeometry([[0,.003],[.066,.003],[.075,.013],[.089,.065],[.106,.152],
    [.103,.196],[.089,.218],[.051,.239],[.048,.25],[.056,.257],[.056,.264],[.043,.267],[.043,.253]]
    .map(p=>new T.Vector2(...p)),24);
  const fleck=paint(256,128,c=>{
    c.fillStyle='#ebdfd5';c.fillRect(0,0,256,128);
    for(let i=0;i<7300;i++){
      c.fillStyle=i%3?'#78504720':'#fffeec45';c.fillRect(rng()*256,rng()*128,1+2*rng(),rng()+1);
    }
    for(const h of [32,34,91]){
      c.fillStyle='#644b3978';c.fillRect(0,h,256,2);
    }
  });
  const glaze=new T.MeshStandardMaterial({map:fleck,bumpMap:fleck,bumpScale:.0006,roughness:.29});

  const canopy=paint(512,384,c=>{
    c.fillStyle='#d8bf8d';c.fillRect(0,0,512,384);
    for(let i=0;i<15600;i++){
      c.fillStyle=i%2?'#805d371b':'#fff7cf23';
      c.fillRect(rng()*512,rng()*384,1,3+14*rng());
    }
    for(const u of [0,128,256,384,512]){
      c.fillStyle='#83654188';c.fillRect(u,0,1.5,384);
      c.fillStyle='#fff0ba9c';c.fillRect(u+2,0,2,384);
    }
    c.fillStyle='#702d1b';
    for(const [y,h] of [[319,5],[332,22],[360,4]])c.fillRect(0,y,512,h);
    c.strokeStyle='#ebc687';c.lineWidth=2;
    for(let i=0;i<16;i++){
      c.save();c.translate(16+32*i,343);c.rotate(PI/4);c.strokeRect(-5,-5,10,10);c.restore();
    }
  });
  for(const d of both){
    const x=d*4.783,z=d===1?22.32:22.937;
    const dye=d===1?0xfbf0da:0xabbfbd;
    const g=new T.PlaneGeometry(2.28,1.61,28,15),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=1-g.attributes.uv.getY(i);
      const fold=.032*sin(u*24+v)+.018*cos(u*47);
      const h=.392*Math.min(v,.86)+Math.max(0,v-.86)*1.827;
      p.setY(i,2.397-h-.074*(1-u*u)+fold*v);
      p.setZ(i,-.895+1.746*Math.min(v,.86)+fold);
    }
    g.computeVertexNormals();
    s.mesh(g,new T.MeshStandardMaterial({map:canopy,color:dye,side:T.DoubleSide,
      roughness:.77,bumpMap:canopy,bumpScale:.00047}),x,0,z);
    for(const j of both){
      for(const k of both){
        const u=x+.971*j,b=z+(k===1?.561:-.828);
        box(u,k===1?1.049:1.201,b,.078,k===1?2.098:2.402,.079,cedar);
        box(u,.167,b,.128,.329,.128,0xae9880,s.stone);
        box(u,.831,b,.104,.058,.103,brass,metal);
        if(k===1)box(u-.164*j,1.829,b,.055,.48,.056,cedar,wood,0,0,-.798*j);
      }
      rod([x-1.121,j===1?2.043:2.35,z+j*.684-.119],[x+1.121,j===1?2.043:2.35,z+j*.684-.119],.047,lacquer);
      box(x,.725,z+j*.418,2.109,.123,.097,lacquer);
      for(const k of both)box(x+.834*k,.352,z+.391*j,.095,.691,.092,cedar);
    }
    box(x,.827,z,2.145,.078,.956,oak);
    box(x,1.31,z-.53,1.99,.056,.31,cedar);
    for(let i=-3;i<=3;i++){
      const k=.77+.53*rng(),u=x+.247*i;
      s.make(jar,glaze,[u,1.341,z-.498,.986,k,.938,[0x87afa4,0xb06035,0x7e4e3a,0xfce5ad][Math.floor(4*rng())]]);
      oval(u,1.345+.247*k,z-.498,.043,.004,.041,0x28160e);
    }
    for(let i=-1;i<=1;i++)tray(x+.605*i,.875,z+.109,.82,i===0?d>0:d<0);
  }
}

function provisions(s){
  const {rod,make,rng}=s;
  const split=paint(256,128,c=>{
    c.fillStyle='#7e4e2b';c.fillRect(0,0,256,128);
    for(let i=0;i<32;i++)for(let j=0;j<16;j++){
      const over=(i+j)%2;
      const shade=c.createLinearGradient(8*i,8*j,8*i+8*over,8*j+8*(1-over));
      shade.addColorStop(0,'#9f6f38');shade.addColorStop(.28,'#f2d088');shade.addColorStop(.88,'#d5a05c');
      shade.addColorStop(1,'#70441d');c.fillStyle=shade;
      c.fillRect(i*8,j*8,8,8);
    }
  });
  const cane=new T.MeshStandardMaterial({map:split,bumpMap:split,bumpScale:.0013,roughness:.89,side:T.DoubleSide});
  const bowl=new T.LatheGeometry([[0,.009],[.244,.011],[.269,.036],[.304,.103],[.306,.115]]
    .map(a=>new T.Vector2(...a)),56);
  const toast=paint(256,256,c=>{
    c.fillStyle='#e9b666';c.fillRect(0,0,256,256);
    for(let i=0;i<2100;i++){
      const x=256*rng(),y=256*rng(),r=19*rng()**5+1;
      const wash=c.createRadialGradient(x,y,0,x,y,r);
      wash.addColorStop(0,i%3?'#8f380a74':'#fff2bf8f');wash.addColorStop(1,'#87391700');
      c.fillStyle=wash;c.fillRect(x-r,y-r,2*r,2*r);
    }
  });
  const dough=new T.MeshStandardMaterial({map:toast,bumpMap:toast,bumpScale:.0013,roughness:.94});
  const cake=new T.CylinderGeometry(.103,.107,.027,36,1);
  const rim=new T.TorusGeometry(1,.038,7,56).rotateX(-PI/2);
  const plait=new T.MeshStandardMaterial({map:split,bumpMap:split,bumpScale:.0013,roughness:.87});
  const flour=paint(192,192,c=>{
    c.fillStyle='#f6eaca';c.fillRect(0,0,192,192);
    for(let i=0;i<17500;i++){
      c.fillStyle=i%2?'#ac7d4250':'#fffefaae';c.fillRect(192*rng(),192*rng(),.41+1.6*rng(),1.569);
    }
  });
  flour.wrapS=T.RepeatWrapping;
  const meal=new T.MeshStandardMaterial({map:flour,bumpMap:flour,bumpScale:.0011,roughness:.95});
  const ball=new T.SphereGeometry(1,20,14),pt=ball.attributes.position;
  for(let n=0;n<pt.count;n++){
    const x=pt.getX(n),y=pt.getY(n),z=pt.getZ(n);
    const pinch=.081*cos(9*atan2(z,x))*T.MathUtils.smoothstep(y,.36,1)*hypot(x,z);
    const k=1+.036*sin(x*4+z*6)+pinch;
    pt.setXYZ(n,x*k,Math.max(-.931,y*k-.047*Math.pow(Math.max(y,0),9)),z*k);
  }
  ball.computeVertexNormals();
  const norms=ball.attributes.normal;
  for(let n=0;n<pt.count;n++){
    const y=pt.getY(n);
    if(y>.946||y<-.926)norms.setXYZ(n,0,Math.sign(y),0);
    else if(n%21===20)norms.setXYZ(n,norms.getX(n-20),norms.getY(n-20),norms.getZ(n-20));
  }
  const seed=new T.SphereGeometry(1,6,4);
  return (x,y,z,k,rice)=>{
    make(bowl,cane,[x,y,z,k,k,k,0xffffff]);
    for(const [h,r] of [[.013,.244],[.104,.302],[.127,.306]])
      make(rim,plait,[x,y+k*h,z,r*k,r*k,r*k,h>.115?0xffd3a6:0xd4a981]);
    for(let j=0;j<21;j++){
      const u=j*tau/21;
      rod([x+.248*k*sin(u),y+.011*k,z+.248*k*cos(u)],
        [x+.307*k*sin(u),y+.112*k,z+.307*k*cos(u)],.0034*k,oak,s.plain);
      if(k>1){
        rod([x+.319*k*sin(u),y+.096*k,z+.319*k*cos(u)],
          [x+.319*k*sin(u),y+.137*k,z+.319*k*cos(u)],.0059*k,cedar,s.plain);
        rod([x+.319*k*sin(u),y+.137*k,z+.319*k*cos(u)],
          [x+.295*k*sin(u),y+.137*k,z+.295*k*cos(u)],.0059*k,cedar,s.plain);
      }
    }
    if(rice){
      for(const [n,r,h] of [[11,.208,.081],[6,.112,.078],[1,0,.073],[8,.161,.171],[3,.066,.162],[4,.088,.251]]){
        for(let j=0;j<n;j++){
          const a=j*tau/n+h*24,b=(1+.14*rng())*k;
          make(ball,meal,[x+r*k*cos(a),y+h*k,z+r*k*sin(a),.059*b,.052*b,.061*b,
            j%3?0xfff6d8:0xeed3b8,j*.509,rng()*.29]);
        }
      }
    }else{
      for(let j=0;j<3;j++)for(let i=0;i<5-j;i++){
        const a=j*tau/3+.31,b=x+k*(.145*cos(a)+.02*(rng()-.5)),c=z+k*(.146*sin(a)+.02*(rng()-.5));
        const v=y+(.038+.0294*i)*k;
        make(cake,dough,[b,v,c,k,k,k,i%2?0xf5dbc7:0xffffff,rng()*tau]);
        make(rim,dough,[b,v+.0114*k,c,k*.101,k*.108,k*.101,i%2?0xde884d:0xf8c786]);
        if(i!==4-j||k<1)continue;
        for(let q=0;q<56;q++){
          const w=rng()*tau,r=Math.sqrt(rng())*.097*k;
          make(seed,s.plain,[b+r*cos(w),v+k*.01375,c+r*sin(w),.004,.0013,.002,q%4?0xffdd9d:0x65321e,w]);
        }
      }
    }
  };
}

function counter(s,tray){
  const {box,metal,oval,plain,rod}=s;
  const embroidered=silkPattern();embroidered.map.repeat.set(2,2);
  for(let j=0;j<8;j++){
    const z=28.504+j*.181;
    box(0,.583,z,2.686,.11,.178,j%2?0xebbc81:0xd5a471);
  }
  for(const d of both){
    box(.994*d,.672,28.725,.751,.093,.834,cedar);
    box(.994*d,.729,28.725,.765,.023,.854,brass,metal);
    box(.994*d,.75,28.725,.739,.026,.824,0xd6b896,embroidered);
    for(const offset of [-.324,.324])box(.994*d+offset,.768,28.725,.012,.007,.806,gold,metal);
    tray(.981*d,.763,28.697,1.026,d>0);
    rod([.591*d,.644,28.371],[.591*d,.644,29.496],.012,gold,metal);
    const shine=s.glow(1.31,0xffbe54);
    shine.position.set(.981*d,.942,28.928);
    s.ticks.push((t,active,hit,progress)=>{
      shine.material.opacity=progress>=3?.39+.08*sin(7*t):0;
    });
  }
  box(0,.651,28.427,1.27,.073,.084,lacquer);
  box(0,.691,28.427,1.28,.012,.056,brass,metal);
  for(let i=-5;i<=5;i++)oval(i*.11,.701,28.427,.011,.006,.011,gold,metal);
  for(let n=0;n<28;n++){
    const d=n%2?1:-1,x=d*(.44+.131*s.rng()),z=28.51+s.rng()*.482;
    oval(x,.643,z,.007,.005,.009,n%3?0xb4712f:0xe7b778,plain);
  }
}

export function pool(scene,mats){
  const root=new T.Group();
  root.name='mirror-market-pool';root.visible=false;scene.add(root);
  const targets=centres.map(p=>new T.Vector3(...p));
  const s=workshop(root,mats),art=brocade(s.rng);
  targets.forEach((p,i)=>standard(s,i,art,p));
  shallows(s,art,targets);shower(s);
  const serve=provisions(s);
  banks(s);awnings(s,serve);counter(s,serve);
  s.finish();
  function update(time,active,hit,progress){
    for(const tick of s.ticks)tick(time,active,hit,progress);
  }
  return {root,update,targets};
}

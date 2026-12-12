import * as T from '../../game/lib/three.module.js';
import {ImprovedNoise} from '../../game/lib/addons/math/ImprovedNoise.js';

const V=T.Vector3, tau=Math.PI*2;
const noise=new ImprovedNoise();
const smooth=T.MathUtils.smoothstep;
const wrap=(x,r)=>x-2*r*Math.floor(.5+x/(2*r));

// Tile a small height field, then pack slope and cavity shading into one texture.
let relief;
function surfaceMap(){
  if(relief) return relief;
  const n=256, h=new Float32Array(n*n), pixels=new Uint8Array(n*n*4);
  const at=(x,y)=>(x&255)+((y&255)<<8);
  const byte=x=>T.MathUtils.clamp(x,0,255);
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    let value=0;
    for(let k=8;k<=256;k*=2){
      const v=noise.noise(x/k,y/k,2.42);
      value+=(.52-Math.abs(v))*Math.pow(k,.49);
    }
    const edge=smooth(Math.min(x,y,n-1-x,n-1-y),0,11);
    h[at(x,y)]=(value-15)*edge+noise.noise(x*.42,y*.42,4.3)*1.4;
  }
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    const i=at(x,y)*4;
    pixels[i]=byte(128+44*(h[at(x-1,y)]-h[at(x+1,y)]));
    pixels[i+1]=byte(128+44*(h[at(x,y-1)]-h[at(x,y+1)]));
    pixels[i+2]=byte(139+17*h[at(x,y)]);
    pixels[i+3]=255;
  }
  relief=new T.DataTexture(pixels,n,n);
  relief.generateMipmaps=true;
  relief.minFilter=T.LinearMipmapLinearFilter;
  relief.magFilter=T.LinearFilter;
  relief.wrapS=relief.wrapT=T.RepeatWrapping;
  relief.needsUpdate=true;
  return relief;
}

function meteor(detail,rnd) {
  const g=new T.IcosahedronGeometry(1,detail);
  const p=g.attributes.position, shadow=[];
  const craters=Array.from({length:11},()=>({
    dir:new V(rnd()-.5,rnd()-.5,rnd()-.5).normalize(),
    radius:.16+rnd()*.31
  }));
  const scale=new V(.78+rnd()*.5,.64+rnd()*.35,.73+rnd()*.39);
  const s=rnd()*73;
  const v=new V();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    let h=1, ao=1;
    for(let k=1;k<=16;k*=2) h+=.34*noise.noise(v.x*k+s,v.y*k,v.z*k)/Math.pow(k,.74);
    for(const c of craters){
      const d=v.distanceTo(c.dir)/c.radius;
      if(d>1.4) continue;
      const bowl=1-smooth(d,.27,.99);
      const lip=1-smooth(Math.abs(d-1),0,.34);
      h+=c.radius*(lip*.14-bowl*.46);
      ao*=1-.58*bowl+.15*lip;
    }
    v.multiply(scale).multiplyScalar(h);
    p.setXYZ(i,v.x,v.y,v.z);
    shadow.push(ao*h);
  }
  g.computeVertexNormals();
  g.setAttribute('cavity',new T.Float32BufferAttribute(shadow,1));
  return g;
}

function crystals(count,rnd) {
  const positions=[], uvs=[];
  for(let i=0;i<count;i++){
    const angle=i*2.4, radius=i ? .21 : .34, length=i ? .47+rnd()*.53 : 1.37;
    const axis=new V(Math.sin(angle),0,Math.cos(angle));
    const offset=axis.clone().multiplyScalar(i ? .25 : 0);
    const tilt=i ? .41+rnd()*.18 : 0;
    const ring=(a,y,r)=>new V(Math.cos(a)*r,y,Math.sin(a)*r)
      .applyAxisAngle(axis,tilt).add(offset);
    const tip=ring(0,length,.033), root=ring(0,-length*.77,.032);
    const top=[],bottom=[];
    for(let j=0;j<6;j++){
      const a=j*tau/6;
      top.push(ring(a,length*(.43+.24*rnd()),radius));
      bottom.push(ring(a,-length*(.49+rnd()*.18),radius*(.46+rnd()*.6)));
    }
    for(let j=0;j<6;j++){
      const k=(j+1)%6, a=top[j], b=top[k], c=bottom[j], d=bottom[k];
      for(const v of [a,tip,b, a,b,c, b,d,c, c,d,root]) positions.push(v.x,v.y,v.z);
      uvs.push(0,1,.5,1.5,1,1, 0,1,1,1,0,0, 1,1,1,0,0,0, 0,0,1,0,.5,-.5);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  g.computeVertexNormals();
  return g;
}

const vertexShader=`
  attribute float cavity;
  varying vec3 N, P, E;
  varying vec2 facet;
  varying float shade;
  void main(){
    vec3 center = (modelViewMatrix * instanceMatrix[3]).xyz;
    // Keep a clear aiming cone even when the pilot turns into the belt.
    float clearLane = smoothstep(.055,.235,length(center.xy)/max(1.,-center.z));
    vec4 p = instanceMatrix*vec4(position*clearLane,1.);
    E = normalize(-p.xyz);
    #ifdef ICE
      N = normalize(mat3(instanceMatrix)*normal);
    #else
      N = normalize(mat3(instanceMatrix)*mix(normal,normalize(position),.39));
    #endif
    P = position;
    facet = uv;
    shade = cavity;
    gl_Position = projectionMatrix*modelViewMatrix*p;
  }`;

const fragmentShader=`
  uniform sampler2D relief;
  varying vec3 N, P, E;
  varying vec2 facet;
  varying float shade;
  void main(){
    vec3 light=normalize(vec3(-.63,.55,-.67));
    vec3 normal=normalize(N);
    float rim=1.-abs(dot(normal,E));
    #ifdef ICE
      vec3 grain=texture2D(relief,P.xy*.77+P.z*.25).rgb;
      float edge=abs(facet.x-.5)*2.;
      float bevel=smoothstep(.91,1.,edge)+1.-smoothstep(.0,.024,abs(facet.y-1.));
      float sky=dot(light,normal)*.5+.5;
      float vein=pow(max(0.,1.-abs(grain.b-.57)*6.),5.);
      float core=exp(-4.*abs(P.y-.14));
      vec3 color=mix(vec3(.025,.115,.19),vec3(.64,1.,1.),sky*sky*.90);
      color+=vec3(.08,.56,.86)*(.44*core+rim*rim*.6+.21*grain.b+.14*vein);
      color+=vec3(.54,1.,1.)*(bevel*.43+pow(sky,12.)*.79);
    #else
      vec3 weight=pow(abs(normal),vec3(4.));
      weight/=dot(weight,vec3(1.));
      vec3 rock=texture2D(relief,P.yz*.78).rgb*weight.x+
                texture2D(relief,P.xz*.78).rgb*weight.y+
                texture2D(relief,P.xy*.78).rgb*weight.z;
      vec3 pores=texture2D(relief,2.38*(P.xy+.63*P.z)).rgb;
      normal=normalize(normal+vec3(rock.rg-.5,0.)*1.32+vec3(pores.rg-.5,0.)*.58);
      float bright=max(0.,dot(normal,light));
      float dust=.18+rock.b*1.18+pores.b*.34;
      vec3 color=vec3(.116,.116,.134)+vec3(.18,.134,.11)*max(-normal.y,0.);
      color+=vec3(.93,.68,.49)*bright;
      color*=shade*dust;
      color+=vec3(.40,.27,.20)*rim*rim*(.28+bright);
    #endif
    gl_FragColor=vec4(color,1.);
  }`;

export function createBelt(ice=false){
  let seed=ice?184:512;
  const rnd=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const group=new T.Group();
  const mat=new T.ShaderMaterial({
    uniforms:{relief:{value:surfaceMap()}}, defines:ice?{ICE:1}:{},
    vertexShader, fragmentShader
  });
  const batches=[];
  const anchors=ice ? [
    [.052,.398,280,.13],[.928,.407,385,.064],[.26,.076,455,.036],
    [.438,.165,571,.034],[.893,.24,705,.03],[.009,.743,290,.09],
    [.989,.663,375,.13],[.116,.305,710,.045],[.419,.48,833,.031]
  ] : [
    [.0,.401,280,.13],[.944,.322,385,.068],[.13,.134,455,.035],
    [.505,.196,571,.051],[.885,.271,705,.016],[.046,.752,290,.04],
    [.985,.752,375,.085],[.415,.293,710,.014],[.422,.548,833,.026]
  ];

  // Far fragments form an inclined orbital plane. The closer field repeats
  // in three axes and tapers to zero at its cell boundaries.
  function add(g,count,kind){
    const mesh=new T.InstancedMesh(g,mat,count);
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const bodies=[];
    for(let i=0;i<count;i++){
      const anchor=kind==='near'?anchors.shift():null;
      const arc=rnd()*tau, dist=1120+rnd()*1040;
      const far=kind==='belt';
      const x=Math.cos(arc)*dist, z=Math.sin(arc)*dist;
      const y=x*(ice ? -.31 : .23)-z*(ice ? .086 : .17)+(rnd()+rnd()-1)*dist*.14;
      const origin=far?new V(x,y,z):new V(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(1710);
      bodies.push({origin,anchor,far,phase:rnd()*tau,
        size:far ? dist*(.0011+.012*rnd()**3) : (kind==='mid'?12+24*rnd():1.4+8*rnd()),
        spin:(rnd()-.5)*(anchor ? .109 : .26)});
    }
    batches.push({mesh,bodies});
    group.add(mesh);
  }
  for(let i=0;i<3;i++) add(ice?crystals(4,rnd):meteor(9,rnd),3,'near');
  for(let i=0;i<2;i++) add(ice?crystals(2,rnd):meteor(2,rnd),46,'mid');
  add(ice?crystals(1,rnd):meteor(0,rnd),204,'small');
  add(ice?crystals(1,rnd):meteor(0,rnd),566,'belt');

  const obj=new T.Object3D();
  function update(time,eye,aspect,menu){
    const p=obj.position;
    for(const {mesh,bodies} of batches){
      let n=0;
      for(const body of bodies){
        const {origin,anchor,far,phase,size,spin}=body;
        let scale=size;
        if(anchor){
          let [x,y,d,r]=anchor;
          if(menu && aspect<.95 && y<.245) {
            y+=.155;
            x=x<.62 ? x*.54 : x;
            r*=.62;
          }
          const width=menu?aspect:1.6;
          const depth=menu?d:d*1.5;
          p.set((x-.5)*width*depth*.975,(.5-y)*depth*.975,-depth);
          p.x+=depth*.017*Math.sin(time*.19+phase);
          p.y+=depth*.009*Math.cos(time*.21+phase);
          if(!menu) p.sub(eye);
          p.x=wrap(p.x,1450);
          p.y=wrap(p.y,1450);
          p.z=wrap(p.z,1450);
          scale=r*depth*Math.min(1,Math.sqrt(width))*(1-smooth(p.length(),1100,1440));
        }else if(far){
          p.copy(origin);
          p.y+=17*Math.sin(time*.11+phase);
        }else{
          p.subVectors(origin,eye);
          p.x=wrap(p.x,855);
          p.y=wrap(p.y,855);
          p.z=wrap(p.z,855);
          scale*=1-smooth(p.length(),675,850);
          if(menu) scale*=.51;
        }
        const dist=p.length();
        scale=Math.min(scale,dist*(menu ? .145 : .097))*smooth(dist,76,173);
        if(scale<.015) continue;
        const angle=phase+time*spin;
        obj.rotation.set(ice ? .59*Math.sin(angle) : angle,phase+time*.09,ice ? 1.07*Math.cos(angle) : phase*3+angle*.63);
        obj.scale.setScalar(scale);
        obj.updateMatrix();
        mesh.setMatrixAt(n++,obj.matrix);
      }
      mesh.count=n;
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  return {group,update};
}

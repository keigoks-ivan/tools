import * as T from 'three';

// One skinned surface per character. The third UV component selects the
// portrait, one quadrant of the textile sheet, or an untextured ornament.
export const SKIN=1,BLACK=2,RED=3,MANE=4,SILVER=5,GILT=6;
const {sin,cos,PI}=Math;
export const tau=2*PI;
export const gold=0xd49c4b,ink=0x191521,thread=0x93241b;
export const mix=T.MathUtils.lerp;
export function sample(rows,t){
  const u=t*(rows.length-1),i=Math.min(rows.length-2,Math.floor(u));
  return rows[i].map((n,j)=>mix(n,rows[i+1][j],u-i));
}

let assets;
export function surfaces(){
  if(!assets){
    const loader=new T.TextureLoader();
    assets=Promise.all(['faces','textiles'].map(async name=>{
      const tex=await loader.loadAsync(new URL('./codex/'+name+'.jpg',import.meta.url).href);
      tex.colorSpace=T.SRGBColorSpace;
      tex.anisotropy=4;
      return tex;
    })).then(([faces,fabric])=>{
      const time={value:0};
      const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.74,side:T.DoubleSide});
      material.onBeforeCompile=s=>{
        Object.assign(s.uniforms,{faces:{value:faces},fabric:{value:fabric},wind:time});
        s.vertexShader='attribute vec4 pattern; varying vec3 tex; uniform float wind;\n'+s.vertexShader
          .replace('#include <begin_vertex>',`#include <begin_vertex>
            tex=pattern.xyz;
            float phase=wind*3.2+position.x*4.8+position.z*2.+modelMatrix[3].x;
            transformed.x+=pattern.w*(sin(phase)*.057+sin(phase*2.2)*.024);
            transformed.y+=pattern.w*(sin(phase+1.4)*.043);
            transformed.z+=pattern.w*cos(phase)*.047;`);
        s.fragmentShader='varying vec3 tex; uniform sampler2D faces,fabric;\n'+s.fragmentShader
          .replace('#include <color_fragment>',`#include <color_fragment>
            bool portrait=tex.z>.5 && tex.z<1.5;
            if(portrait){
              diffuseColor.rgb*=texture2D(faces,tex.xy).rgb;
            }else if(tex.z>1.5 && tex.z<5.5){
              float tile=floor(tex.z+.5)-2.;
              vec2 corner=vec2(mod(tile,2.),1.-step(2.,tile));
              diffuseColor.rgb*=texture2D(fabric,(corner+clamp(tex.xy,.008,.992))*.5).rgb;
            }`)
          .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
            if(tex.z>5.5)roughnessFactor=.31;
            if(portrait)roughnessFactor=.93;`)
          .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
            if(tex.z>5.5)metalnessFactor=.59;`)
          .replace('#include <opaque_fragment>',`
            if(portrait){
              // Portraits already contain local shadows. Retain the scene's
              // directional light without crushing the eyes at night.
              outgoingLight=.52*outgoingLight+.63*diffuseColor.rgb;
              float iris=smoothstep(.38,.83,diffuseColor.r)*max(0.,diffuseColor.r-diffuseColor.b*2.);
              outgoingLight+=iris*vec3(.48,.17,.03);
            }
            float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
            vec3 braid=mix(vec3(.19,.25,.48),vec3(1.,.44,.16),smoothstep(-.35,.58,normal.x));
            outgoingLight+=braid*rim*(.15+.29*max(0.,normal.y));
            if(tex.z>5.5)outgoingLight+=vec3(.104,.045,.009);
            if(!portrait)outgoingLight+=diffuseColor.rgb*.16;
            #include <opaque_fragment>`);
      };
      material.customProgramCacheKey=()=> 'changan-silk';
      return {material,time};
    });
  }
  return assets;
}

export function sculpt(names){
  const positions=[],colors=[],patterns=[],bones=[],weights=[],indices=[];
  const ids=new Map(names.map((n,i)=>[n,i]));
  function joint(b){
    if(!ids.has(b))throw new Error('Missing joint '+b);
    return ids.get(b);
  }
  function vertex(p,c,bone,tile){
    const [x,y,z,u=0,v=0,motion=0,shade=1,blend=0]=p;
    positions.push(x,y,z);
    colors.push(c.r*shade,c.g*shade,c.b*shade);
    patterns.push(u,v,tile,motion);
    if(Array.isArray(bone))bones.push(joint(bone[0]),joint(bone[1]),0,0);
    else bones.push(joint(bone),0,0,0);
    weights.push(1-blend,blend,0,0);
  }
  // u runs left to right, v from crown to hem.
  function patch(bone,color,tile,cols,rows,fn){
    const first=positions.length/3,c=new T.Color(color);
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      vertex(fn(j/cols,i/rows),c,bone,tile);
      if(i&&j){
        const k=first+i*(cols+1)+j;
        indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1);
      }
    }
  }
  function add(geo,bone,color,tile=0){
    const p=geo.attributes.position,uv=geo.attributes.uv,first=positions.length/3,c=new T.Color(color);
    for(let i=0;i<p.count;i++)vertex([p.getX(i),p.getY(i),p.getZ(i),uv.getX(i),uv.getY(i)],c,bone,tile);
    if(geo.index)for(const n of geo.index.array)indices.push(first+n);
    else for(let i=0;i<p.count;i++)indices.push(first+i);
  }
  function oval(b,color,x,y,z,w,h,d,rz=0,rx=0,tile=0,n=8){
    add(new T.SphereGeometry(1,n,Math.max(5,Math.ceil(n*.66))).scale(w,h,d).rotateZ(rz).rotateX(rx).translate(x,y,z),b,color,tile);
  }
  function tube(b,color,rows,tile=0,sides=6,segments=(rows.length-1)*2,wind=0){
    const path=new T.CatmullRomCurve3(rows.map(([x,y,z])=>new T.Vector3(x,y,z)));
    const frame=path.computeFrenetFrames(segments,false);
    const p=new T.Vector3(),center=new T.Vector3();
    patch(b,color,tile,sides,segments,(u,v)=>{
      const a=u*tau,r=sample(rows,v)[3];
      const i=Math.round(v*segments);
      path.getPointAt(v,center);
      p.copy(center).addScaledVector(frame.normals[i],r*cos(a)).addScaledVector(frame.binormals[i],-r*sin(a));
      return [p.x,p.y,p.z,u,1-v,wind*v*v];
    });
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setIndex(indices);
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('pattern',new T.Float32BufferAttribute(patterns,4));
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
  return {patch,add,oval,tube,finish};
}

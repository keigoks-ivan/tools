import * as T from 'three';

// Everything a man wears is one skinned surface. Each vertex says what it is made of, so a
// general and a soldier in the ranks share one material and one set of maps.
// A fallen man goes the way paper does in a fire: holes with glowing edges, not dots.
export const ash=`float ashCell(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float ash(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(ashCell(i),ashCell(i+vec3(1,0,0)),f.x),mix(ashCell(i+vec3(0,1,0)),ashCell(i+vec3(1,1,0)),f.x),f.y),mix(mix(ashCell(i+vec3(0,0,1)),ashCell(i+vec3(1,0,1)),f.x),mix(ashCell(i+vec3(0,1,1)),ashCell(i+1.),f.x),f.y),f.z);}
float burn=0.;
`;
export const PLAIN=0,LAMELLAR=1,CLOTH=2,METAL=3,LEATHER=4,HAIR=5,SKIN=6,BROCADE=7;
export const tau=Math.PI*2;
const {sin,cos,PI}=Math;

export function sample(rows,t){
  const u=Math.min(1,Math.max(0,t))*(rows.length-1),i=Math.min(rows.length-2,Math.floor(u)),f=u-i;
  const a=rows[i],b=rows[i+1];
  return Array.from({length:Math.max(a.length,b.length)},(_,j)=>(a[j]??0)+((b[j]??0)-(a[j]??0))*f);
}

// detail below 1 cuts the same garment from fewer, larger pieces, for men farther away.
export function forge(names,detail=1){
  const cut=(n,least)=>detail===1?n:Math.max(Math.min(n,least),Math.round(n*detail));
  const pos=[],col=[],pat=[],dye=[],bone=[],wgt=[],idx=[];
  const ids=new Map(names.map((n,i)=>[n,i]));
  const id=b=>{if(!ids.has(b))throw new Error('no joint '+b);return ids.get(b)};
  const tint=new T.Color();
  // p: x y z u v wind shade blend. A bone may be a pair, blended by the last number.
  // team: how much of the army's own colour this surface takes.
  function vertex(p,c,b,tile,team){
    const [x,y,z,u=0,v=0,wind=0,shade=1,blend=0]=p;
    if(!Number.isFinite(x+y+z+u+v+wind+shade+blend))throw new Error('bad vertex on '+b+' '+p);
    pos.push(x,y,z);col.push(c.r*shade,c.g*shade,c.b*shade);pat.push(u,v,tile,wind);dye.push(team);
    if(Array.isArray(b)){bone.push(id(b[0]),id(b[1]),0,0);wgt.push(1-blend,blend,0,0)}
    else{bone.push(id(b),0,0,0);wgt.push(1,0,0,0)}
  }
  function patch(b,color,tile,cols,rows,fn,team=0,exact=false){
    if(!exact){cols=cut(cols,4);rows=cut(rows,1)}
    const first=pos.length/3,c=tint.set(color).clone();
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      vertex(fn(j/cols,i/rows),c,b,tile,team);
      if(i&&j){const k=first+i*(cols+1)+j;idx.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)}
    }
  }
  function add(geo,b,color,tile=PLAIN,team=0,scale=1){
    const p=geo.attributes.position,uv=geo.attributes.uv,first=pos.length/3,c=tint.set(color).clone();
    for(let i=0;i<p.count;i++)vertex([p.getX(i),p.getY(i),p.getZ(i),uv?uv.getX(i)*scale:0,uv?uv.getY(i)*scale:0],c,b,tile,team);
    if(geo.index)for(const n of geo.index.array)idx.push(first+n);
    else for(let i=0;i<p.count;i++)idx.push(first+i);
    geo.dispose();
  }
  function oval(b,color,x,y,z,w,h,d,{rz=0,rx=0,tile=PLAIN,n=10,team=0}={}){
    n=cut(n,5);
    add(new T.SphereGeometry(1,n,Math.max(4,Math.ceil(n*.66))).scale(w,h,d).rotateZ(rz).rotateX(rx).translate(x,y,z),b,color,tile,team);
  }
  // rows: x y z radius
  function tube(b,color,rows,{tile=PLAIN,sides=8,seg=(rows.length-1)*3,wind=0,team=0,flat=1,blend=0}={}){
    sides=cut(sides,3);seg=cut(seg,Math.min(seg,Math.max(2,rows.length>6?5:rows.length-1)));
    const path=new T.CatmullRomCurve3(rows.map(r=>new T.Vector3(r[0],r[1],r[2])));
    const f=path.computeFrenetFrames(seg,false),p=new T.Vector3(),c=new T.Vector3(),len=path.getLength();
    patch(b,color,tile,sides,seg,(u,v)=>{
      const a=u*tau,r=sample(rows,v)[3],i=Math.round(v*seg);
      path.getPoint(v,c);
      p.copy(c).addScaledVector(f.normals[i],r*cos(a)).addScaledVector(f.binormals[i],-r*sin(a)*flat);
      return [p.x,p.y,p.z,u*tau*r,v*len,wind*v*v,1,blend];
    },team,true);
  }
  // Rings stacked along y. rows: y halfwidth halfdepth centreZ. The seam is at the back.
  function shell(b,color,rows,{tile=PLAIN,cols=20,team=0,from=-PI,to=PI,rowsPer=2,wind=0,pleat=0,folds=12,blend=null,tip=0}={}){
    let along=0;const r0=rows[0],rn=rows[rows.length-1],height=Math.abs(r0[0]-rn[0]);
    patch(b,color,tile,cols,(rows.length-1)*rowsPer,(u,v)=>{
      const [y,w,d,z=0]=sample(rows,v),a=from+(to-from)*u;
      const f=1+pleat*(.3+v)*sin(a*folds);
      along=v*height;
      return [sin(a)*w*f,y+tip*v*sin(a*folds+1),z+cos(a)*d*f,a*(w+d)*.5,along,wind*v*v,1+pleat*1.6*sin(a*folds),blend?blend(a,v):0];
    },team);
  }
  // Rings along a limb that lies on the x axis. rows: x radiusY radiusZ [dy] [dz]
  function sleeve(b,color,rows,y,z,{tile=PLAIN,cols=12,team=0,rowsPer=2,wind=0,from=0,to=tau,blend=null}={}){
    const dir=rows[rows.length-1][0]>=rows[0][0]?1:-1,len=Math.abs(rows[rows.length-1][0]-rows[0][0]);
    patch(b,color,tile,cols,(rows.length-1)*rowsPer,(u,v)=>{
      const [x,ry,rz,dy=0,dz=0]=sample(rows,v),a=from+(to-from)*u;
      return [x,y+dy+ry*cos(a),z+dz+rz*sin(a)*dir,a*(ry+rz)*.5,v*len,wind*v*v,1,typeof blend==='function'?blend(v):blend?v:0];
    },team);
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setIndex(idx);
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(col,3));
    g.setAttribute('pattern',new T.Float32BufferAttribute(pat,4));
    g.setAttribute('dye',new T.Float32BufferAttribute(dye,1));
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(bone,4));
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(wgt,4));
    g.computeVertexNormals();
    // A pinched triangle has no normal, and one bad pixel would bloom across the screen.
    const n=g.attributes.normal;for(let i=0;i<n.count;i++)if(!(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))>.5))n.setXYZ(i,0,1,0);
    g.computeBoundingSphere();
    return g;
  }
  return {patch,add,oval,tube,shell,sleeve,finish,get size(){return idx.length/3}};
}

// Scales, weave, hair and hammered plate are drawn from metres, so they keep their size on
// any garment. They fade to a flat tone before they can shimmer.
const surface=`
  varying vec4 vPattern; varying float vDye;
  #ifdef ARMY
    varying vec3 vTeam; varying float vHurt;
    #define TEAM vTeam
  #else
    uniform vec3 team; uniform float hurt;
    #define TEAM team
    #define vHurt hurt
  #endif
  uniform sampler2D fabric;
  float hash1(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash1(i),hash1(i+vec2(1,0)),f.x),mix(hash1(i+vec2(0,1)),hash1(i+1.),f.x),f.y);}
  vec2 bump; float rough; float metal;
`;
const paint=`
  {
    float tile=floor(vPattern.z+.5); vec2 m=vPattern.xy;
    diffuseColor.rgb=mix(diffuseColor.rgb,TEAM*dot(diffuseColor.rgb,vec3(.5,.35,.15))*1.12,vDye);
    bump=vec2(0.);rough=.82;metal=0.;
    if(tile==1.){
      // Lamellar: narrow plates, each row lapping the one below, tied with cord.
      vec2 size=vec2(.0165,.030),q=m/size;
      float blur=clamp(max(fwidth(q.x),fwidth(q.y))*1.15-.12,0.,1.);
      float row=floor(q.y);q.x+=.5*mod(row,2.);
      vec2 c=fract(q)-vec2(.5,0.);
      float edge=length(vec2(c.x*1.75,max(0.,c.y-.45)*1.5));
      float lip=smoothstep(.62,.86,edge);
      float over=1.-smoothstep(0.,.20,c.y);
      float cord=1.-smoothstep(.05,.10,length(vec2((abs(c.x)-.17)*1.,(c.y-.30)*1.5)));
      vec3 base=diffuseColor.rgb*(.82+.34*hash1(vec2(floor(q.x),row)));
      vec3 plate=base*(1.-.72*lip)*(1.-.55*over)+base*.5*smoothstep(.5,.3,abs(c.x+.1))*smoothstep(.2,.6,c.y);
      plate=mix(plate,vec3(.30,.035,.02),cord*.85);
      diffuseColor.rgb=mix(plate,base*.70,blur);
      bump=vec2(c.x*1.2,-(c.y-.4)*.8)*(1.-blur);
      rough=.40;metal=.62*(1.-cord*(1.-blur));
    }else if(tile==2.||tile==7.){
      vec2 w=m*vec2(260.,260.);float blur=clamp(fwidth(w.x)*.5,0.,1.);
      float weave=sin(w.x)*sin(w.y);
      diffuseColor.rgb*=.90+.16*noise2(m*34.)+.07*weave*(1.-blur);
      if(tile==7.){
        vec3 silk=texture2D(fabric,vec2(.004)+fract(m*vec2(1.5,1.5))*vec2(.492,.492)+vec2(0.,.5)).rgb;
        float gold=smoothstep(.10,.42,silk.r);
        diffuseColor.rgb=mix(diffuseColor.rgb*(.78+.5*silk.r),vec3(.78,.52,.20),gold*.72);
        metal=gold*.35;rough=.72-.3*gold;
      }
    }else if(tile==3.){
      diffuseColor.rgb*=.95+.09*noise2(m*70.);
      rough=.25+.10*noise2(m*40.);metal=.78;
    }else if(tile==4.){
      float n=noise2(m*120.);diffuseColor.rgb*=.72+.46*n;bump=vec2(n-.5)*.14;rough=.63;
    }else if(tile==5.){
      float s=noise2(vec2(m.x*420.,m.y*13.));diffuseColor.rgb*=.5+.9*s;rough=.55;bump=vec2(s-.5,0.)*.35;
    }else if(tile==6.){
      rough=.58;diffuseColor.rgb*=.93+.12*noise2(m*60.);
    }
    if(vHurt<0.&&noise2(m*9.)*.8+.1+vHurt*1.05<0.)discard;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.16,.05),clamp(vHurt,0.,1.));
  }
`;
function dress(s,extra){
  Object.assign(s.uniforms,extra);
  s.fragmentShader=surface+s.fragmentShader
    .replace('#include <color_fragment>','#include <color_fragment>'+paint)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=rough;')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      { vec3 side=normalize(cross(normal,vec3(.02,1.,.01)));vec3 rise=cross(side,normal);
        normal=normalize(normal+side*bump.x+rise*bump.y); }`)
    .replace('#include <opaque_fragment>',`
      { float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.2);
        outgoingLight+=rim*vec3(.95,.62,.34)*(.10+.34*max(0.,normal.y))*(.35+diffuseColor.rgb);
        outgoingLight+=max(0.,vHurt)*vec3(.34,.12,.03); }
      if(!(dot(outgoingLight,outgoingLight)<1e4))outgoingLight=diffuseColor.rgb;
      #include <opaque_fragment>`);
}
const sway=`
  float gust=wind*3.1+position.x*4.2+modelMatrix[3].x*1.3+SEED;
  transformed.x+=pattern.w*(sin(gust)*.05+sin(gust*2.3)*.022);
  transformed.z+=pattern.w*(cos(gust*.9)*.045-.02);
  transformed.y+=pattern.w*sin(gust*1.4)*.03;
`;

let cloth;
export function fabric(){
  if(!cloth){
    cloth=new T.TextureLoader().load(new URL('../changan-demons/codex/textiles.jpg',import.meta.url).href);
    cloth.colorSpace=T.SRGBColorSpace;cloth.anisotropy=4;
  }
  return cloth;
}
export const breeze={value:0};

// One man with his own bones.
export function armourMaterial(team){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,envMapIntensity:1.1});
  m.team={value:new T.Color(team)};m.hurt={value:0};
  m.onBeforeCompile=s=>{
    s.vertexShader='attribute vec4 pattern;attribute float dye;varying vec4 vPattern;varying float vDye;uniform float wind;\n'+
      s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPattern=pattern;vDye=dye;'+sway.replace('SEED','0.'));
    dress(s,{fabric:{value:fabric()},wind:breeze,team:m.team,hurt:m.hurt});
  };
  m.customProgramCacheKey=()=>'tang-armour';
  return m;
}

// A whole rank. Bone matrices for every frame of every move sit in a texture, and each man
// reads his own frame, so five hundred can run, strike and fall in a couple of draws.
const pose=`
  attribute vec4 skinIndex,skinWeight,pattern,march; attribute float dye; attribute vec3 badge;
  varying vec4 vPattern;varying float vDye;varying vec3 vTeam;varying float vHurt;
  uniform sampler2D bones;uniform float wind;
  mat4 boneAt(float b,float f){
    int x=int(b+.5)*3,y=int(f+.5);
    return transpose(mat4(texelFetch(bones,ivec2(x,y),0),texelFetch(bones,ivec2(x+1,y),0),texelFetch(bones,ivec2(x+2,y),0),vec4(0.,0.,0.,1.)));
  }
  mat4 stance(){
    mat4 a=boneAt(skinIndex.x,march.x)*(1.-march.z)+boneAt(skinIndex.x,march.y)*march.z;
    if(skinWeight.y>.001)a=a*skinWeight.x+(boneAt(skinIndex.y,march.x)*(1.-march.z)+boneAt(skinIndex.y,march.y)*march.z)*skinWeight.y;
    return a;
  }
`;
export function rankMaterial(bones){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,envMapIntensity:1.1,defines:{ARMY:1}});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{bones:{value:bones},wind:breeze});
    s.vertexShader=pose+s.vertexShader
      .replace('#include <beginnormal_vertex>','mat4 stand=stance();vec3 objectNormal=mat3(stand)*normal;')
      .replace('#include <begin_vertex>','vec3 transformed=position;vPattern=pattern;vDye=dye;vTeam=badge;vHurt=march.w;'+
        sway.replace('SEED','float(gl_InstanceID)*1.7')+'transformed=(stand*vec4(transformed,1.)).xyz;');
    dress(s,{fabric:{value:fabric()}});
  };
  m.customProgramCacheKey=()=>'tang-rank';
  return m;
}
export function rankShadow(bones){
  const m=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{bones:{value:bones},wind:breeze});
    s.vertexShader=pose.replace('varying vec4 vPattern;varying float vDye;varying vec3 vTeam;varying float vHurt;','')+s.vertexShader
      .replace('#include <begin_vertex>','vec3 transformed=(stance()*vec4(position,1.)).xyz;');
  };
  m.customProgramCacheKey=()=>'tang-rank-shadow';
  return m;
}

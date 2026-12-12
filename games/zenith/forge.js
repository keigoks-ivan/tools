import * as T from '../../game/lib/three.module.js';

const iron=0x242835, basalt=0x0c111c, steel=0x697484, nickel=0xb8b5af;
const copper=0xad5a27, gold=0xf2ad53, hot=0xff5213, arc=0xffd994, ice=0xa7e6ff;
const X=new T.Vector3(1,0,0), sides=[-1,1];

// A grid of silicon tiles on a silver substrate with gold current collectors.
function photovoltaics(){
  const n=256, data=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    const u=x%32, v=y%16, k=(x>>5)*11+(y>>4)*5;
    const value=27+18*Math.sin(k*5.75)+u*.64+v*.88;
    const pixel=(x<4||y<4||x>251||y>251) ? [215,143,63] :
      (u===0||v===0) ? [7,11,27] :
      (u===1||v===1||u===16) ? [106,154,206] :
      [value*.45, value, 57+value*1.32];
    data.set([...pixel,255],(x+y*n)*4);
  }
  const map=new T.DataTexture(data,n,n);
  map.colorSpace=T.SRGBColorSpace;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  map.anisotropy=4;
  return map;
}

// Dull panel seams and access ports on the large structural plates.
function cladding(){
  const data=new Uint8Array(128*128*4);
  for(let y=0;y<128;y++) for(let x=0;x<128;x++){
    const row=y>>4, column=((x+row*16)%128)>>5;
    const u=(x+row*16)%32,v=y%16;
    const c=u===0||v===0 ? 79 : u===1||v===1 ? 255 :
      u>8&&u<20&&v>5&&v<13&&(row+column)%3===1 ? 70+v%2*90 :
      169+(row*17+column*33)%76;
    const offset=4*(x+y*128);
    data[offset]=data[offset+1]=data[offset+2]=c;
    data[offset+3]=255;
  }
  const map=new T.DataTexture(data,128,128);
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

function batch(geometry,material) {
  const parts=[];
  function put(tint,x,y,z,w,h,d,rotation) {
    const matrix=new T.Matrix4().compose(new T.Vector3(x,y,z),rotation||new T.Quaternion(),new T.Vector3(w,h,d));
    parts.push([tint,matrix]);
  }
  function mesh(){
    const m=new T.InstancedMesh(geometry,material,parts.length);
    const paint=new T.Color();
    parts.forEach(([tint,matrix],i)=>{
      m.setMatrixAt(i,matrix);
      m.setColorAt(i,paint.setHex(tint));
    });
    return m;
  }
  return {put,mesh};
}

// Billboard only the halos. The luminous furnace grilles and beacons are solid parts.
function beacons(sockets){
  const geo=new T.BufferGeometry(), pos=[], coords=[], idx=[];
  for(const [x,y,z,size] of sockets){
    const base=pos.length/3;
    for(let i=0;i<4;i++) {
      pos.push(x,y,z);
      coords.push(i&1?size:-size, i<2?-size:size, size);
    }
    idx.push(base,base+1,base+2,base+2,base+1,base+3);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('corner',new T.Float32BufferAttribute(coords,3));
  geo.setIndex(idx);
  return new T.Mesh(geo,new T.ShaderMaterial({
    blending:T.AdditiveBlending,depthWrite:false,transparent:true,
    vertexShader:`
      attribute vec3 corner;
      varying vec2 offset;
      void main(){
        offset=corner.xy/corner.z;
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.xy+=corner.xy*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 offset;
      void main(){
        float a=pow(max(0.,1.-length(offset)),3.);
        float beam=exp(-38.*abs(offset.y))*max(0.,1.-abs(offset.x));
        gl_FragColor=vec4(1.,.31,.055,a+.22*beam);
      }`
  }));
}

export function createForge(){
  const cube=new T.BoxGeometry();
  const shell=new T.MeshPhongMaterial({map:cladding(),specular:0x6c5b51,shininess:22});
  const structure=batch(cube,shell);
  const tank=batch(new T.CylinderGeometry(1,1,1,8),shell);
  const illumination=batch(cube,new T.MeshBasicMaterial());
  const map=photovoltaics();
  const wings=batch(cube,new T.MeshPhongMaterial({
    map,emissive:0x9298bb,emissiveMap:map,specular:0xc8b98c,shininess:43
  }));
  const box=structure.put, lit=illumination.put, pipe=tank.put, flares=[];
  function strut(tint,x,y,z,u,v,w,r){
    const axis=new T.Vector3(u-x,v-y,w-z), len=axis.length();
    box(tint,(x+u)/2,(y+v)/2,(z+w)/2,len,r,r,new T.Quaternion().setFromUnitVectors(X,axis.normalize()));
  }
  function torch(x,y,z,r){
    lit(arc,x,y,z,r,r,r);
    flares.push([x,y,z,7*r]);
  }

  // Twin truss girders, steam conduits and a travelling crane rail.
  const alongZ=new T.Quaternion().setFromAxisAngle(X,Math.PI/2);
  box(basalt,0,5,0,4,4,199);
  for(const s of sides){
    const x=s*4;
    box(iron,x,2,0,1.65,1.7,200);
    box(steel,x,8,0,1.13,1.1,200);
    pipe(copper,2.85*s,5.7,0,.54,199,.54,alongZ);
    pipe(nickel,x,9,0,.32,199,.32,alongZ);
    for(let i=0;i<32;i++){
      const z=i*6.2-99.2;
      strut(i%4===0?gold:steel,x,2,z,x,8,z+3.1,.45);
      strut(iron,x,8,z+3.1,x,2,z+6.2,.54);
      lit(i%4?ice:arc,s*4.86,2,z+2,.11,.24,1.64);
      if(i%2===0) box(iron,s*2.7,8,z+2,5.8,.75,1.14);
    }
  }

  // Tracking wings. Their tilt alternates so the long edges separate in silhouette.
  for(const [z0,tilt] of [[-78,-.54],[-43,-.34],[69,.58]]){
    const q=new T.Quaternion().setFromAxisAngle(X,tilt);
    box(iron,0,7,z0,13,10,7);
    box(steel,0,12,z0,11,1.2,6);
    box(gold,0,13,z0,8,.9,2);
    for(const s of sides){
      const at=(x,y)=>[s*x,10+y*Math.cos(tilt),z0+y*Math.sin(tilt)];
      strut(steel,s*4,1,z0,s*14,10,z0,1.3);
      box(copper,...at(20,0),37,1.1,1.25,q);
      for(const v of sides){
        box(gold,...at(23,v*10.8),30,.33,.6,q);
        strut(steel,...at(6,0),...at(8.5,v*10.8),.51);
        torch(...at(37.9,v*10.8),.46);
      }
      for(let i=0;i<6;i++) box(i%2?copper:gold,...at(8.5+i*5.9,0),.32,21.8,.51,q);
      for(let i=0;i<5;i++){
        for(const v of sides) wings.put(0xffffff,...at(11.45+i*5.9,5.54*v),5.63,9.84,.33,q);
      }
    }
  }

  // Lowered assembly jaws with hot welding tips and ties between neighbouring bays.
  for(let i=0;i<5;i++){
    const z=-15+i*16;
    box(steel,0,1,z,12,3,4.1);
    for(const s of sides){
      const x=(i===0||i===4?13:16)*s, y=i===3&&s>0?-12:-19;
      strut(iron,s*4.6,1,z,x,-6,z,3.4);
      strut(copper,s*4,4,z,x+s,-5.6,z,1.1);
      box(iron,x,(y-6)/2,z,2.4,-6-y,3);
      strut(steel,s*2.5,7,z,s*11,-1.8,z,.65);
      for(const v of sides){
        const p=z+v*1.56;
        strut(steel,x-.5,-6,p,x+.45,y,p,.47);
        pipe(copper,x+s*.63,(y-6)/2,p,.22,-6-y,.22);
        strut(copper,x,y,p,x-4*s,y-5,p,.45);
      }
      box(steel,x,y,z,3.4,1.28,4.3);
      box(iron,x,y-1,z,3.1,.81,3.8);
      box(nickel,x,y-.52,z,3.52,.29,4.42);
      box(steel,x,-6,z,4,4,5);
      box(gold,x,-7,z,4.2,1.2,5.1);
      box(copper,x+s*1.26,(y-6)/2,z,.46,-6-y,1.3);
      strut(steel,x,y,z,x-4*s,y-5,z,3);
      box(basalt,x-4*s,y-5,z,4,4,5.2);
      box(copper,x-4*s,y-6,z,4.3,.77,5.55);
      lit(hot,x-6.05*s,y-5,z,.31,1.8,4);
      torch(x-6.24*s,y-5,z,1.1);
      if(i<4) {
        const next=s*(i===3?13:16);
        strut(iron,x,-6,z,next,-6,z+16,.9);
        strut(steel,x,-4,z,next,-4,z+16,.56);
        for(let j=0;j<4;j++){
          strut(copper,x+(next-x)*j/4,j%2?-4:-6,z+j*4,x+(next-x)*(j+1)/4,j%2?-6:-4,z+(j+1)*4,.45);
        }
      }
      for(let j=0;j<4;j++) lit(arc,x+s*1.29,-9-j*.95,z+1,.16,.36,.62);
    }
  }
  // Angled command tower with a bright observation slit.
  strut(iron,-1,8,11,-6,23,16,5);
  strut(gold,-3,8,6,-7,23,14,1.1);
  box(steel,-6,21,15,7.6,4,10);
  box(basalt,-6,23.7,16,9,2.5,12);
  lit(ice,-6,23.8,16,9.1,.53,12.1);
  box(nickel,-6,25.2,16,9.9,.98,13);
  for(const s of sides){
    pipe(iron,-6+2*s,27,15+s,.3,6+s,.3);
    torch(-6+2*s,30+s*.5,15+s,.62);
  }
  for(let i=0;i<9;i++){
    const h=3+Math.cos(i*4.58)*1.45;
    box(i%2?copper:steel,-8.7+i*.69,21,20.23,.46,h,.7);
    lit(i%3?ice:arc,-9.62+i*.89,20.29,20.66,.42,.27,.26);
  }
  // A bank of heat exchangers under each end, with external coolant reservoirs.
  for(const [z,length] of [[-62,66],[77,38]]){
    box(basalt,0,-4,z,10,12,length);
    for(const sign of sides){
      const cap=z+sign*length*.5;
      box(iron,0,-4,cap,9,10,1.15);
      box(steel,0,-4,cap+.6*sign,8,8.9,.63);
      box(basalt,0,-4,cap+sign,6.8,7.4,.66);
      for(let j=0;j<8;j++){
        box(j%2?iron:steel,0,-6.45+j*.72,cap+sign*1.38,5.72,.54,.42);
        lit(j<2?hot:arc,0,-6.76+j*.72,cap+sign*1.51,5.36,.17,.08);
      }
      for(const s of sides){
        pipe(copper,s*4.11,-4,cap+sign,.33,8.46,.33);
        box(steel,s*5,-4,cap-sign*2.12,2.2,11,2.6);
        for(let j=0;j<6;j++) box(iron,s*6.25,-7.7+j*1.46,cap-sign*2.1,.81,.95,2.8);
        torch(s*4.63,.41,cap+.91*sign,.77);
      }
    }
    box(steel,0,-10,z,11,1.7,length-1);
    box(iron,0,-11,z,9,2.1,length-3);
    for(const s of sides){
      for(let i=0;i<length/10-1;i++){
        const p=z-length*.5+7+i*10;
        if((i+s+2)%3===0){
          pipe(steel,s*6.3,-6,p,2.94,12,2.94);
          for(const y of [-11,-6,-1]) pipe(copper,s*6.3,y,p,3.14,.84,3.14);
        } else {
          box(iron,s*5.6,-4,p,2.5,10,9.7);
          lit(hot,s*6.94,-4,p,.22,5.9,8.8);
          for(let j=0;j<8;j++) box(basalt,s*7.2,-4,p-4+j*1.14,.74,6.3,.73);
          for(const y of [-8,.1]) box(copper,s*6.9,y,p,.69,.46,9);
          flares.push([s*7.66,-4,p,7.2]);
        }
        for(let j=0;j<6;j++) lit(j%3?ice:arc,s*5.08,-10,p-3.5+j*1.34,1,.24,.78);
        box(i%2?iron:steel,s*2.6,9.7,p,3.8,1.4,8.7);
        box(copper,s*2.6,10.44,p,3.4,.4,1.5);
      }
      torch(s*4,8,z+length*.5,.87);
    }
  }
  const group=new T.Group();
  group.add(structure.mesh(),tank.mesh(),illumination.mesh(),wings.mesh(),beacons(flares));
  return group;
}

import * as T from '../../game/lib/three.module.js';
import {createBelt} from './belt.js';
import {createHabitat} from './habitat.js';
import {createForge} from './forge.js';
import {createCarrier} from './fleet.js?v=vector-1';

const origin=new T.Vector3();
const smooth=T.MathUtils.smoothstep;
const wrap=(v,r)=>v-2*r*Math.floor(.5+v/(2*r));

// A shattered carrier reuses the actual hull, with two independent severed sections.
function wreck(){
  const hull=createCarrier().children[0];
  const body=new T.Group();
  for(const side of [-1,1]) {
    const m=hull.material.clone();
    m.color.setHex(0x968ba0);
    m.side=T.DoubleSide;
    m.customProgramCacheKey=()=> 'fracture'+side;
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 local;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\n local=position;');
      shader.fragmentShader='varying vec3 local;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float seam = local.z+.46*local.x+.56*local.y+sin(local.x*2.3)*.61+sin(local.y*3.5);
         float cut = seam * ${side}.;
         if (cut<0.) discard;
         outgoingLight += vec3(1.,.19,.025)*exp(-cut*.74)*(.62+.49*sin(local.x*1.3+local.y*3.));
         #include <opaque_fragment>`);
    };
    const section=new T.Group();
    section.add(new T.Mesh(hull.geometry,m));
    const fragments=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshPhongMaterial({emissive:0x280703}),86);
    const dummy=new T.Object3D(), color=new T.Color();
    for(let i=0;i<fragments.count;i++){
      const x=(i%11-5)*1.85, y=Math.floor(i/11)-3.5;
      dummy.position.set(x,y,-.46*x-.56*y+Math.cos(i*1.2)*3);
      dummy.rotation.set(.48*Math.sin(i),.34*Math.cos(i),i*.51);
      dummy.scale.set(1.2,1.5,4+2.1*Math.sin(i*3.71));
      dummy.updateMatrix();
      fragments.setMatrixAt(i,dummy.matrix);
      fragments.setColorAt(i,color.setHex(i%7===0?0xff8739:i%5===0?0x962810:0x21262c));
    }
    section.add(fragments);
    section.position.set(side*1.5,-side*3.5,side*8);
    section.rotation.set(side*.21,side*.23,-side*.38);
    body.add(section);
  }
  return body;
}

function debris(){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshPhongMaterial({side:T.DoubleSide}),550);
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const obj=new T.Object3D(), c=new T.Color();
  let seed=228;
  const rnd=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  const parts=Array.from({length:mesh.count},(_,i)=>{
    mesh.setColorAt(i,c.setHex([0xafaa9f,0x817282,0x465977,0x8896a3,0xff8331][i%5]));
    return {p:new T.Vector3(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(1800),
            size:2+14*rnd()**3, spin:rnd()-.5};
  });
  function update(time,eye){
    let i=0;
    for(const {p,spin,size} of parts) {
      const q=obj.position.subVectors(p,eye);
      q.set(wrap(q.x,900),wrap(q.y,900),wrap(q.z,900));
      const dist=q.length();
      const k=size*.58*smooth(dist,77,250)*(1-smooth(dist,735,898));
      if(k<=.01) continue;
      obj.scale.set(k,.14*k,k*(.5+spin));
      obj.rotation.set(spin*12+.14*time,spin*time*.3,p.y);
      obj.updateMatrix();
      mesh.setMatrixAt(i++,obj.matrix);
    }
    mesh.count=i;
    mesh.instanceMatrix.needsUpdate=true;
  }
  return {mesh,update};
}

function landmarks(index){
  const city=index===2, graveyard=index===4;
  const group=new T.Group();
  const prototype=city ? createHabitat() : graveyard ? wreck() : createForge();
  const shrapnel=graveyard?debris():null;
  if(shrapnel) group.add(shrapnel.mesh);
  // Screen anchor, depth, scale, tilt, yaw and roll. Skip back-facing sites in the menu.
  const layout=city ? [
    [.814,.272,1060,2.18,.16,.43,-.19],
    [.075,.67,1540,1.46,.15,-.44,.82],
    [.66,.35,-1280,2.62,.39,2.35,.15]
  ] : graveyard ? [
    [.86,.265,670,3.03,-.32,.84,.59],
    [.096,.68,550,2.48,.31,1.03,-.62],
    [.45,.18,1060,1.43,-.47,-1.09,-.36],
    [.17,.27,-1060,3.39,-.53,-.83,.16],
    [.71,.76,-430,1.7,.5,.7,1.4],
    [.96,.71,1230,3.31,.88,-1.31,.32],
    [.35,.94,720,2.15,.24,.74,.68]
  ] : [
    [.89,.33,570,1.55,.49,.73,.46],
    [.07,.613,620,2.13,-.43,-.75,-.6],
    [.43,.862,1150,1.28,-.04,1.14,.42],
    [.23,.26,-1120,3.47,.45,2.65,.1],
    [.79,.74,-660,1.96,.42,1.18,-.29],
    [.355,.179,1630,1.22,.13,.65,-.04]
  ];
  const structures=layout.map((_,i)=>{
    const obj=i?prototype.clone():prototype;
    group.add(obj);
    return obj;
  });
  function update(time,eye,aspect,menu){
    const compact=aspect<.95;
    structures.forEach((model,i)=>{
      let [x,y,depth,scale,pitch,yaw,roll]=layout[i];
      if(compact && !i) {
        x=city ? .797 : .975;
        y=city ? .316 : .302;
        scale*=city ? .51 : .61;
      } else if(compact) scale*=.58;
      const p=model.position;
      const width=menu ? aspect : Math.min(1.65,aspect);
      p.set((x-.5)*width*depth,(.5-y)*Math.abs(depth),-depth);
      if(menu && depth<0) { model.visible=false; return; }
      if(!menu){
        p.sub(eye);
        p.set(wrap(p.x,2200),wrap(p.y,2200),wrap(p.z,2200));
        const r=p.length();
        scale*=smooth(r,100,385)*(1-smooth(r,1770,2199));
        scale=Math.min(scale,r*.0042);
      }
      model.visible=scale>.002;
      model.scale.setScalar(scale);
      if(graveyard) {
        roll+=time*(i%2 ? -.046:.034);
        yaw+=.22*Math.sin(.18*time+i);
      }
      if(city) roll+=time*(i%2 ? .052:-.038);
      model.rotation.set(pitch,yaw,roll,'YXZ');
    });
    if(shrapnel) shrapnel.update(time,eye);
  }
  return {group,update};
}

// Build a location on first visit and keep its meshes when switching missions.
export function createScenery(scene){
  const sites=new Map();
  let active;
  return {
    select(index){
      if(active) active.group.visible=false;
      if(index && !sites.has(index)) {
        const site=index===1 || index===3 ? createBelt(index===3) : landmarks(index);
        site.group.traverse(obj=>obj.layers.set(1));
        scene.add(site.group);
        sites.set(index,site);
      }
      active=sites.get(index);
      if(active) active.group.visible=true;
    },
    update(time,eye,aspect){
      if(active) active.update(time,eye || origin,aspect,!eye);
    }
  };
}

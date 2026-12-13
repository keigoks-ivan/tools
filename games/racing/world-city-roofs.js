import * as THREE from 'three';

// Secondary silhouettes use the local block heights, roof forms and coastal
// exclusions. The mesh stays behind the street blocks and in front of the photo.
export function addCityRoofs(scene, track, district, landLevel, groundHeight, mobile) {
  const { buildings, streetProfile: street } = district;
  let seed = 1967 + track.id.charCodeAt(0)*63 + track.id.length;
  const random = () => { seed = (Math.imul(seed,1664525)+1013904223) >>> 0; return seed / 4294967296; };
  const parts = [], towers = [], pale = '#b1b3ae', slate = '#586267';
  const tile = ['tile','mansard','gable','slate'].includes(street.roof);
  const hue = street.roof === 'tile' ? '#a86d51' : slate;
  const axis = new THREE.Vector3(0,1,0);
  function block(batch,x,y,z,w,h,d,yaw,color) {
    const transform = new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(axis,yaw),new THREE.Vector3(w,h,d));
    batch.push([transform,new THREE.Color(color)]);
  }
  for (const {x,z,w,d,h,yaw,near} of buildings) {
    if (tile || h < 14 || random() < .28 || mobile && !near) continue;
    const top = groundHeight(x,z) + h - .12;
    const plant = 1.6 + random()*2.2;
    block(parts,x,top+plant*.5,z,w*.38,plant,d*.42,yaw,slate);
    block(parts,x,top+plant,z,w*.42,.25,d*.46,yaw,pale);
    if (!mobile && (near || h>49)) {
      const mast = 2+random()*5;
      block(parts,x,top+plant+mast*.5,z,.13,mast,.13,yaw,slate);
      block(parts,x,top+plant+mast*.81,z,1.55,.09,.1,yaw,slate);
      for (const side of [-1,1]) {
        const dx=Math.cos(yaw)*w*.28*side, dz=-Math.sin(yaw)*w*.28*side;
        block(parts,x+dx,top+.8,z+dz,w*.12,1.64,d*.29,yaw,pale);
        block(parts,x+dx,top+1.66,z+dz,w*.105,.12,d*.265,yaw,slate);
      }
    }
  }
  const count = street.sector === 'village' ? 30 : mobile ? 82 : 148;
  for (let i=0;i<count;i++) {
    const a = (i+random()*.28)*Math.PI*2/count, r = 795+random()*71;
    const x = r*Math.sin(a), z = r*Math.cos(a);
    if (landLevel(track.id,x,z)<4 || landLevel(track.id,x*.55,z*.55)<4) continue;
    if (street.sector === 'east' && x < 0 || street.sector === 'west' && x > 0 ||
        street.sector === 'south' && z > 240 || street.sector === 'north' && z < -130) continue;
    const h = THREE.MathUtils.lerp(...street.skyline,random()**1.6);
    const w = 15 + random()*18, d = 16+random()*16, yaw = Math.round(a*4/Math.PI)*Math.PI/4;
    const tint = new THREE.Color(tile ? '#c5af98' : '#a4b3b8').multiplyScalar(.65+random()*.55);
    block(towers,x,h*.5,z,w,h,d,yaw,tint);
    if (h>58) {
      const cap = h*(.06+random()*.25);
      block(towers,x,h+cap*.5,z,w*.7,cap,d*.75,yaw,tint);
      block(parts,x,h+cap,z,w*.73,.9,d*.78,yaw,pale);
      block(parts,x,h+cap+2,z,w*.26,4,d*.35,yaw,slate);
    } else block(parts,x,h,z,w+1,1.5,d+1,yaw,hue);
  }
  for (const [batch,name] of [[parts,'Rooftop structures'],[towers,'Outer districts']]) {
    if (!batch.length) continue;
    const mat = new THREE.MeshStandardMaterial({ roughness:.76 });
    if (batch === towers) {
      mat.onBeforeCompile = shader => {
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 outerGrid;')
          .replace('#include <uv_vertex>', `#include <uv_vertex>
            outerGrid = uv * floor(vec2(length(instanceMatrix[0].xyz)/2.6,length(instanceMatrix[1].xyz)/3.4));`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 outerGrid;')
          .replace('#include <color_fragment>', `#include <color_fragment>
            vec2 pane=fract(outerGrid);
            vec2 edge=smoothstep(vec2(.23),vec2(.31),abs(pane-.5));
            float level = fract(dot(floor(outerGrid),vec2(.143,.37)));
            float fade = smoothstep(.35,1.1,max(fwidth(outerGrid.x),fwidth(outerGrid.y)));
            diffuseColor.rgb *= mix(mix(.27+.36*level,.9,max(edge.x,edge.y)),.69,fade);`);
      };
    }
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(),mat,batch.length);
    batch.forEach(([matrix,color],i) => { mesh.setMatrixAt(i,matrix); mesh.setColorAt(i,color); });
    mesh.name = name; scene.add(mesh);
  }
}

import * as THREE from 'three';

const farBanks = {
  london:[414,[15,39]], paris:[-592,[18,27]], prague:[-692,[11,24]], newcastle:[708,[13,29]],
  melbourne:[-550,[19,62]], bangkok:[-690,[12,37]], warwick:[-534,[7,12]],
};

// Trim fitted to each occupied street front. Distances along the wall follow
// the same bay width and storey spacing as the recessed window geometry.
function streetDetails(city, b, base, mobile, parts, random) {
  const { w,d,h,x,z,yaw,massing } = b, c = Math.cos(yaw), s = Math.sin(yaw);
  const trim = '#c7bba6', light = '#dddad0', iron = '#333b3c', lead = '#5e676a';
  const bay = b.windowBayWidth || w / Math.max(2,Math.round(w/3.5));
  const pitch = b.windowFloorHeight || 3.5, bays = Math.round(w/bay);
  const ground = city === 'taipei' ? 4.35 : city === 'goldcoast' ? 4.7 : 3.9;
  const choice = random(), floors = Math.min(mobile ? 2 : 4, Math.round((h-ground)/pitch));
  const front = -d/2;
  const rotation = new THREE.Matrix4().makeRotationY(yaw);
  function piece(dx,y,dz,width,height,depth,tint,roll=0) {
    const transform = rotation.clone();
    if (roll) transform.multiply(new THREE.Matrix4().makeRotationZ(roll));
    const v = front-dz;
    transform.scale(new THREE.Vector3(width,height,depth)).setPosition(x+c*dx+s*v, base+y, z-s*dx+c*v);
    parts.push([transform,new THREE.Color(tint)]);
  }
  function rail(dx,y,width,out) {
    piece(dx,y,out/2,width,.15,out+.14,trim);
    for (const dy of [.19,.93]) piece(dx,y+dy,out,width,.056,.06,iron);
    const n = Math.ceil(width/(mobile ? .75 : .42));
    for (let i=0;i<=n;i++) piece(dx+width*(i/n-.5),y+.56,out,.033,.77,.043,iron);
    for (const side of [-1,1]) piece(dx+side*width*.5,y+.93,out/2,.055,.055,out,iron);
  }
  function arch(dx,y,radius,rise,tint) {
    const n = mobile ? 6 : 10;
    for (let i=0;i<n;i++) {
      const a = Math.PI*i/n, stop = a+Math.PI/n;
      const vx = radius*(Math.cos(stop)-Math.cos(a)), vy = rise*(Math.sin(stop)-Math.sin(a));
      piece(dx+radius*Math.cos(a)+vx*.5,y+rise*Math.sin(a)+vy*.5,.15,Math.hypot(vx,vy)+.07,.21,.39,tint,Math.atan2(vy,vx));
    }
  }
  if (['taipei','hanoi','bangkok'].includes(city) && b.physicalWindows) {
    // AC housings below open windows and slatted rain covers.
    const awning = ['#426859','#526574','#7e5044','#84755b'][Math.floor(choice*4)];
    for (let level=0;level<floors;level++) {
      const y = ground+level*pitch, side = level%2 ? -1 : 1;
      if (y+pitch > h+.1 || massing?.upperSetback && y+pitch > h-7) break;
      const dx = side*(Math.floor(bays*random())+.5-bays/2)*bay;
      piece(dx,y+.34,.32,.96,.62,.57,'#b8b7aa');
      piece(dx+.14,y+.34,.61,.52,.48,.045,lead);
      if (!mobile) for (let j=-2;j<=2;j++) piece(dx+.14,y+.34+j*.089,.637,.52,.028,.032,light);
      if (random()>.3) {
        piece(dx,y+pitch-.29,.43,bay*.86,.09,.99,awning);
        piece(dx,y+pitch-.39,.89,bay*.88,.2,.071,awning);
        if (city==='taipei' && !mobile) {
          for (let j=-3;j<=3;j++) piece(dx+j*bay*.077,y+pitch*.5,.22,.032,pitch-.65,.034,lead);
          for (const dy of [.25,.69]) piece(dx,y+pitch*dy,.22,bay*.51,.039,.052,lead);
        }
      }
    }
  } else if (['lisbon','marseille','nice'].includes(city)) {
    const shade = city==='nice' ? '#a64430' : choice<.5 ? '#31534f' : '#5b7780';
    for(let i=0;i<bays;i++) {
      const xx = (i+.5-bays/2)*bay;
      if (i%2===0 || !mobile) rail(xx,ground+.21,bay*.74,.58);
      if (choice>.3) {
        piece(xx,ground+pitch-.43,.55,bay*.78,.09,1.26,shade);
        piece(xx,ground+pitch-.55,1.14,bay*.78,.22,.09,shade);
        if (!mobile) for(let stripe=-2;stripe<=2;stripe++) piece(xx+stripe*bay*.16,ground+pitch-.44,.56,bay*.065,.13,1.29,light);
      }
    }
    if(floors>2 && choice<.6) rail(0,ground+pitch*2+.17,w-.49,.42);
    for(const side of [-1,1]) piece(side*(w/2-.22),h*.5,.1,.33,h,.25,trim);
  } else if (['kobe','melbourne','prague','newcastle','sydney'].includes(city) && b.physicalWindows) {
    const tone = city==='melbourne' || city==='newcastle' ? '#805140' : trim;
    const n = Math.max(2,Math.round(w/4.7)), unit = w/n;
    for(let i=0;i<=n;i++) {
      const xx = i*unit-w/2;
      piece(xx,1.68,.12,.38,3.38,.52,tone);
      piece(xx,3.07,.16,.59,.24,.63,light);
      if (i<n && choice<.76) arch(xx+unit/2,3.04,unit/2,1.03,tone);
    }
    piece(0,4.17,.21,w+.32,.25,.53,tone);
    if (choice>.45) for(const side of [-1,1]) piece(side*(w/2-.24),h*.5+2,.1,.41,h-4,.33,tone);
  } else if (city==='london' || city==='paris') {
    const tone = city==='london' && choice<.53 ? '#ae916f' : '#d3c7ac';
    for(const side of [-1,1]) {
      const xx = side*(w/2-.32);
      piece(xx,h/2,.08,.56,h,.24,tone);
      for(let i=0;i<h-1;i+=mobile ? 1.5 : .82) piece(xx,i+.43,.17,.69,.36,.22,light);
    }
    piece(0,ground+.04,.19,w+.18,.28,.54,tone);
    if (city==='london') {
      const dx = choice>.5 ? w*.22 : -w*.22;
      piece(dx,3.34,.87,3.65,.28,1.96,light);
      for(const sign of [-1,1]) {
        piece(dx+sign*1.37,1.63,1.5,.32,3.25,.38,light);
        piece(dx+sign*1.37,.28,1.5,.49,.55,.49,trim);
      }
    } else if (floors>2) {
      for(let i=0;i<bays;i++) {
        const dx=(i+.5-bays/2)*bay;
        piece(dx,ground+pitch-.37,.13,bay*.63,.19,.36,tone);
        if (!mobile) for(const sign of [-1,1]) piece(dx+sign*bay*.23,ground+pitch-.55,.1,.16,.25,.27,tone);
      }
    }
  } else if (city==='newyork' && b.physicalWindows) {
    for(let y=7;y<Math.min(h,35);y+=3.7) {
      const dx = -w*.23;
      piece(dx,y+.91,1.12,3.37,.07,.08,iron);
      for(let i=-4;i<=4;i+=mobile || y>16 ? 4 : 2) piece(dx+i*.32,y+.45,1.12,.042,.88,.052,iron);
      if (!mobile) for(let i=1;i<=9;i++) piece(dx-1.5+i*.3,y-i*.37,.76,.34,.071,.71,lead);
    }
  } else if (city==='sanfrancisco') {
    for(let y=4;y<h-1;y+=3.3) {
      piece(0,y-1.12,1.13,w*.56,.2,1.26,light);
      for (const j of [-1.5,-.5,.5,1.5]) piece(j*w*.165,y,1.57,.135,2.45,.24,trim);
    }
  } else if(city==='warwick') {
    const dx = w*(choice-.5)*.5;
    piece(dx,h+2.4,-d*.5,1.25,5.4,1.28,'#895440');
    piece(dx,h+5.03,-d*.5,1.57,.26,1.56,'#734335');
    for(const side of [-1,1]) piece(dx+side*.31,h+5.52,-d*.5,.34,.87,.38,'#ad674c');
    piece(0,3.78,.29,w+.31,.29,.76,'#382e26');
  } else if (h>16 && ['kualalumpur','vancouver','goldcoast','sydney','melbourne','bangkok','taipei'].includes(city)) {
    if (city==='kualalumpur' && h>35 && massing?.facade%3===0) return;
    const top = massing?.podiumHeight || (city==='taipei' ? Math.min(h,12) : h);
    const count = Math.ceil(w/(mobile ? 6 : 3.8));
    for(let i=0;i<=count;i++) {
      const xx = (w-.62)*(i/count-.5);
      piece(xx,(top+ground)/2,.28,.15,top-ground,.63,choice<.5 ? lead : light);
    }
    piece(0,ground+.14,.79,w+.15,.19,1.92,light);
    piece(0,ground,.86,w+.15,.13,1.81,iron);
  }
}

// Secondary silhouettes use the local block heights, roof forms and coastal
// exclusions. The mesh stays behind the street blocks and in front of the photo.
export function addCityRoofs(scene, track, district, landLevel, groundHeight, mobile) {
  const { buildings, streetProfile: street, reservations: reserved = [] } = district;
  let seed = 1967 + track.id.charCodeAt(0)*63 + track.id.length;
  const random = () => { seed = (Math.imul(seed,1664525)+1013904223) >>> 0; return seed / 4294967296; };
  const parts = [], towers = [], fronts = [], pale = '#b1b3ae', slate = '#586267';
  const tile = ['tile','mansard','gable','slate'].includes(street.roof);
  const hue = street.roof === 'tile' ? '#a86d51' : slate;
  const axis = new THREE.Vector3(0,1,0);
  function block(batch,x,y,z,w,h,d,yaw,color) {
    const transform = new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(axis,yaw),new THREE.Vector3(w,h,d));
    batch.push([transform,new THREE.Color(color)]);
  }
  for (const b of buildings) {
    const {x,z,w,d,h,yaw,near} = b;
    if (near) streetDetails(track.id,b,groundHeight(x,z),mobile,fronts,random);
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
    const wall = h > 50 ? ['#698897','#84989f','#8e948b','#6e7d85'] : street.palette;
    const tint = new THREE.Color(wall[Math.floor(random()*wall.length)]).multiplyScalar(.69+random()*.43);
    block(towers,x,h*.5,z,w,h,d,yaw,tint);
    if (h>58) {
      const cap = h*(.06+random()*.25);
      block(towers,x,h+cap*.5,z,w*.7,cap,d*.75,yaw,tint);
      block(parts,x,h+cap,z,w*.73,.9,d*.78,yaw,pale);
      block(parts,x,h+cap+2,z,w*.26,4,d*.35,yaw,slate);
    } else block(parts,x,h,z,w+1,1.5,d+1,yaw,hue);
  }
  const batches = [[parts,'Rooftop structures'],[towers,'Outer districts'],[fronts,'Local architectural details']];
  // The river circuits have a second, occupied bank beyond the water. The
  // axis and setback follow cityGroundLevel. A sea-facing track has no row.
  const riverside = farBanks[track.id];
  if (riverside) {
    const [shore,heights] = riverside, london = track.id==='london';
    const blocks = [], depth = 19;
    for (let along=-780; along<780;) {
      const w = 12+random()*21, h = THREE.MathUtils.lerp(...heights,random());
      const offset = shore+Math.sign(shore)*random()*11;
      const x = london ? offset : along, z = london ? along : offset;
      const yaw = london ? Math.PI/2 : 0, radius = Math.hypot(w,depth)*.5;
      along += w+2+random()*7;
      if (landLevel(track.id,x,z)<4 || track.nearest(x,z).distance < radius+70) continue;
      if (reserved.some(item=>Math.hypot(x-item.x,z-item.z)<radius+item.radius) ||
          buildings.some(b=>Math.hypot(x-b.x,z-b.z)<radius+Math.hypot(b.w,b.d)/2)) continue;
      const y = groundHeight(x,z)-1, top = y+h;
      const tint = new THREE.Color(street.palette[Math.floor(random()*street.palette.length)]).multiplyScalar(.48+random()*.27);
      block(blocks,x,y+h/2,z,w,h,depth,yaw,tint);
      block(parts,x,top,z,w+.5,.54,depth+.8,yaw,pale);
      if (tile || track.id==='bangkok') {
        for(let j=0;j<4;j++) block(parts,x,top+.6+j*.77,z,w-j*.55,.88,depth-j*4.4,yaw,hue);
        block(parts,x,top+2.9,z,1.5,4,1.45,yaw,slate);
      } else {
        block(parts,x,top+.94,z,w*.43,2.4,depth*.51,yaw,slate);
      }
    }
    if(blocks.length) batches.push([blocks,'Far riverbank']);
  }
  let streetMesh;
  for (const [batch,name] of batches) {
    if (!batch.length) continue;
    const mat = new THREE.MeshStandardMaterial({ roughness:.76 });
    if (batch!==parts && batch!==fronts) {
      mat.onBeforeCompile = shader => {
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 outerGrid;')
          .replace('#include <uv_vertex>', `#include <uv_vertex>
            vec3 dims = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
            float frontage = abs(normal.x) > .5 ? dims.z : dims.x;
            outerGrid = uv * max(vec2(1.),floor(vec2(frontage/2.92,dims.y/3.52)));`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 outerGrid;')
          .replace('#include <color_fragment>', `#include <color_fragment>
            vec2 pane=fract(outerGrid);
            vec2 edge=smoothstep(vec2(.19,.26),vec2(.24,.32),abs(pane-.5));
            float level = fract(dot(floor(outerGrid),vec2(.143,.37)));
            float fade = smoothstep(.35,1.1,max(fwidth(outerGrid.x),fwidth(outerGrid.y)));
            vec3 room = mix(vec3(.021,.034,.044),vec3(.095,.14,.165),level);
            vec3 wall = diffuseColor.rgb*(.49+.39*smoothstep(.08,.8,pane.y));
            diffuseColor.rgb = mix(mix(room,wall,max(edge.x,edge.y)),wall*.72,fade);`);
      };
    }
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(),mat,batch.length);
    batch.forEach(([matrix,color],i) => { mesh.setMatrixAt(i,matrix); mesh.setColorAt(i,color); });
    if (batch===fronts) { streetMesh = mesh; mesh.castShadow = !mobile; mesh.receiveShadow = true; }
    mesh.name = name; scene.add(mesh);
  }
  return { setQuality(level) { if (streetMesh) streetMesh.castShadow = level==='high'; } };
}

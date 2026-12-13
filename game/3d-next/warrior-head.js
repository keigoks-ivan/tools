import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Millimetres relative to the eye line. Each panel has its own landmarks in
// pixels. The left and right eye corners, lip corners and jaw are asymmetric.
const portraits = {
  violet: {
    panel: [0,0], center: 324, hairline: 62, eye: 262, nose: [328,399], lips: [329,477,263,476,395,477], chin: 584,
    eyes: [[276,278,184,259,246,276],[377,278,467,259,246,276]],
    jaw: -3.5, length: 1, bridge: 11.5, tip: 14.4, cheek: 4.1, brow: 3, tilt: 5, lid: 6.5, fullness: 1, blink: 3.64,
  },
  azure: {
    panel: [627,0], center: 326, hairline: 35, eye: 241, nose: [330,362], lips: [330,445,257,452,403,452], chin: 571,
    eyes: [[275,254,182,241,226,254],[379,254,465,240,228,254]],
    jaw: 5, length: 1.036, bridge: 13.6, tip: 16.1, cheek: 5.1, brow: 5, tilt: 3, lid: 5.6, fullness: .82, blink: 4.08,
  },
  amber: {
    panel: [0,627], center: 328, hairline: 72, eye: 269, nose: [334,415], lips: [335,479,259,475,416,460], chin: 595,
    eyes: [[280,286,185,269,253,285],[377,285,469,267,252,283]],
    jaw: 1, length: .982, bridge: 9.8, tip: 13, cheek: 6.4, brow: 2, tilt: 4, lid: 7.8, fullness: .9, blink: 3.29,
  },
  jade: {
    panel: [627,627], center: 322, hairline: 55, eye: 269, nose: [324,407], lips: [326,482,256,476,395,475], chin: 596,
    eyes: [[272,282,181,271,254,283],[369,281,458,270,254,281]],
    jaw: -2.2, length: 1.019, bridge: 10.1, tip: 13.6, cheek: 3.7, brow: 1.9, tilt: 3.2, lid: 6.4, fullness: 1.06, blink: 3.83,
  },
};

// Height, half width, front and back of each horizontal section of the skull.
const sections = [
  [-115,.1,52,52],[-113,16,68,38],[-109,25,76,26],[-104,34,81.5,10],
  [-98,43,84,-8],[-90,50,84,-24],[-76,60,85,-54],[-60,68,83,-78],
  [-40,75.5,82,-96],[-20,80,83,-105],[0,81,82,-110],[25,82,86,-111],
  [55,82,84,-105],[80,78,75,-93],[100,69,60,-79],[118,51,42,-60],
  [130,29,20,-36],[135,.1,-8,-8],
];
const mix = (a, b, t) => a + (b-a)*t;
const clamp = t => Math.min(1, Math.max(0,t));
const bell = (x, w) => Math.exp(-((x/w)**2));

function section(y, k) {
  let i = 0;
  while (i < sections.length-2 && y > sections[i+1][0]) i++;
  const a = sections[Math.max(0,i-1)], b = sections[i], c = sections[i+1], d = sections[Math.min(i+2,sections.length-1)];
  const h = c[0]-b[0], t = (y-b[0])/h;
  const left = h*(c[k]-a[k])/(c[0]-a[0]), right = h*(d[k]-b[k])/(d[0]-b[0]);
  return mix(b[k],c[k],t*t*(3-2*t)) + t*(1-t)*((1-t)*left-t*right);
}

function sculpt(p, s, cos, y, seam) {
  const r = section(y,1) * (1 + p.jaw*bell(y+86,29)/60);
  const x = r*s, front = section(y,2), rear = section(y,3);
  const z = mix(rear, front, .5 + .5*(cos > 0 ? cos**.78 : cos));
  const a = Math.abs(x);
  const height = y < 0 ? y*p.length : y;
  if (cos <= 0) return [x,height,z];
  const mound = (cx,cy,w,h) => bell(a-cx,w) * bell(y-cy,h);
  const orbit = -7.5*mound(34,1,25,15) + p.brow*mound(32,16,25,10)
    + 4.5*mound(35,-1,15,10) + p.cheek*mound(46,-23,24,17) - 2.6*mound(60,7,17,23);
  const ridge = p.bridge*mound(0,-23,11.4,25) + p.tip*mound(0,-39,11.4,11)
    + 6.5*mound(12,-44,6.5,7.5) - 1.6*mound(10,-49,3,3) + 2*mound(0,-49,3.4,5);
  const mouth = 4.1*mound(0,-69,31,24) + 1.1*mound(4,-59,2.6,7)
    + p.fullness*(3.4*mound(0,seam+4,21,4.8) + 3.4*mound(0,seam-4,18,5))
    - 2.1*mound(24,seam,6,4) - 2.5*mound(0,-87,19,5) + 1.85*mound(0,-99,22,8);
  return [x,height,z+(orbit+ridge+mouth)*clamp(4*cos)];
}

// Parameterize the face along eyelid and lip loops. The two borders of
// each opening share vertices beyond the corners, so the cheek is seamless.
function makeFace(T, p, texture) {
  const pos = [], uv = [], blink = [], tension = [], smile = [], jaw = [];
  const surface = [], eyes = [], accents = [], colors = [], border = [];
  const arcs = [0];
  for (let i=1; i<=10; i++) arcs.push(Math.asin(i*.02));
  for (let i=1; i<=22; i++) arcs.push(Math.asin(.2+i*.02));
  for (let i=1; i<=17; i++) arcs.push(mix(Math.asin(.64),Math.PI/2,i/17));
  for (let i=1; i<=18; i++) arcs.push(Math.PI/2 + Math.PI/2*i/18);
  const angles = arcs.slice(1).reverse().map(a => -a).concat(arcs);
  let prev;
  function strip(indices,a,b,c,d) {
    if (a !== b) indices.push(a,b,c);
    if (c !== d) indices.push(c,b,d);
  }
  for (const angle of angles) {
    const s = Math.sin(angle), cos = Math.cos(angle), side = s < 0 ? -1 : 1;
    const u = cos > 0 ? Math.abs(s) : 1;
    const t = clamp((u-.2)/.44), arch = Math.sin(Math.PI*t)**.78;
    const [ix,iy,ox,oy,top,bottom] = p.eyes[side < 0 ? 0 : 1];
    const eyex = u < .2 ? mix(p.center,ix,u/.2) : u <= .64 ? mix(ix,ox,t) : ox+side*130*(u-.64);
    const mid = mix(iy,oy,t), eyeLine = -4 + p.tilt*t;
    const up = eyeLine + (p.lid+.65)*arch, down = eyeLine - 4.9*arch;
    const closed = eyeLine-2.35*arch;
    const upV = mid + (top - (iy+oy)*.5)*arch, downV = mid + (bottom - (iy+oy)*.5)*arch;
    const [mx,my,lx,ly,rx,ry] = p.lips;
    const corner = side < 0 ? lx : rx, f = clamp(u/.38), open = 1-f*f;
    const lipX = mix(mx,corner,f) + side*Math.max(0,u-.38)*139;
    const lipV = mix(my,side < 0 ? ly : ry,f*f);
    const seam = -75 + (my-lipV)*.27*clamp(cos*2);
    const shutZ = sculpt(p,s,cos,closed,seam)[2];
    const upZ = sculpt(p,s,cos,up,seam)[2], downZ = sculpt(p,s,cos,down,seam)[2];
    // Keep the far temple and underside of the jaw inside the skin island.
    const nx = p.nose[0] + side*(182*u+35*u*(1-u));
    const browX = p.center+side*(195*u+39*u*(1-u));
    const anchors = [
      [135, p.center, 12, 0],[80,p.center+side*u*133,p.hairline+2,9],
      [38,p.center+side*u*184,p.eye-104,8],[20,browX,p.eye-50,6],
      [up,eyex,upV,8],[down,eyex,downV,0],[-20,eyex,p.eye+55,7],
      [-38,nx,p.nose[1]-30,6],[-49,nx,p.nose[1],7],
      [-60,mix(nx,lipX,.5),mix(p.nose[1],my,.4),5],[seam,lipX,lipV,8],
      [seam,lipX,lipV,0],[-88,mx+side*129*u,my+37,6],
      [-103,mx+side*88*u,p.chin-25,5],[-111,mx+side*51*u,p.chin-11,4],[-115,mx,p.chin-8,6],
    ];
    const column = [];
    const edge = T.MathUtils.smoothstep(Math.abs(angle),.89,1.65);
    function vertex(x,y,z,px,py,closeY,closeZ,drop,pull,r=1,g=1,b=1) {
      const n = pos.length/3;
      pos.push(x,y,z); uv.push((p.panel[0]+px)/1254,(p.panel[1]+py)/1254);
      blink.push(0,closeY,closeZ);
      jaw.push(0,drop,pull);
      const focus = bell(Math.abs(x)-20,17)*bell(y-15,10)*clamp(cos*2);
      tension.push(-side*focus*1.7,-4*focus,focus*1.2);
      const lift = bell(Math.abs(x)-26,15)*bell(y-seam*p.length,15)*clamp(cos*2);
      smile.push(side*2.7*lift,4.1*lift+1.3*bell(y+28,16)*bell(Math.abs(x)-43,18)*clamp(cos*2),-1.1*lift);
      colors.push(r,g,b); border.push(edge);
      return n;
    }
    let upper, lip;
    for (let k=0; k<anchors.length; k++) {
      const to = anchors[k], from = anchors[k-1] || to;
      for (let i=1; i<=Math.max(1,to[3]); i++) {
        const q = to[3] ? i/to[3] : 1;
        const y = mix(from[0],to[0],q), px = mix(from[1],to[1],q), py = mix(from[2],to[2],q);
        const [x,h,z] = sculpt(p,s,cos,y,seam);
        const lid = k <= 4 ? up : down;
        const w = bell(y-lid, k<=4 ? 10 : 6);
        const by = (closed-lid)*w, bz = (shutZ + .3*arch - (k<=4 ? upZ : downZ))*w;
        // At the chin all meridians meet. Blend to the same displacement
        // by depth so the underside follows the jaw even in a full shout.
        const drop = k <= 10 ? 2*open*bell(y-seam,11)
          : -mix(10*open,7*T.MathUtils.smoothstep(z,-42,52),clamp((seam-y)/27));
        const index = (k===5 && arch < .0001) || (k===11 && open < .0001) ? column.at(-1) :
          vertex(x,h,z,px,py,by,bz,drop,Math.min(0,drop)*.34);
        column.push(index);
      }
      if (k===4) upper = column.length-1;
      if (k===10) lip = column.length-1;
    }
    // Recessed corneas and mouth lining use the same angular samples as
    // the lids and lips. Tuck the cornea just inside the lids at full closure.
    const eye = [], lining = [], lashes = [];
    if (u>=.19999 && u<=.64001) {
      const h = column[upper]*3, sweep = arch*(.42+.8*t);
      const rim = (x,y,z) => vertex(pos[h]+side*x,pos[h+1]+y,pos[h+2]+z,eyex,upV,
        blink[h+1],blink[h+2],0,0,.031,.009,.01);
      lashes.push(rim(0,.44*sweep,.19),rim(.6*sweep,-.38*sweep,1.7*sweep+.18));
      if (t>.14 && t<.99) {
        const length = (.74+.27*Math.sin(t*89))*sweep*(p.lid>6 ? 1 : .55);
        const tip = rim(2.5*length,1.64*length,5*length);
        accents.push(lashes[0],rim(.76*sweep,0,.24),tip);
      }
      for (let j=0;j<=8;j++) {
        const q = j/8, y = mix(up,down,q);
        const [x,h,z] = sculpt(p,s,cos,y,seam);
        eye.push(vertex(x,h,z-.24+.14*arch*Math.sin(Math.PI*q),eyex,mix(upV,downV,q),0,-1.85*arch,0,0));
      }
    }
    if (u<=.38001) {
      for (const q of [0,.18,.3,.314,.6,.86,1]) {
        const i = column[lip]*3;
        const tooth = q <= .31 && f<.94;
        const shade = (.23-.17*f*f)*(q===0 ? .5 : 1)*(1-.12*Math.cos(f*19));
        const color = tooth ? [shade,shade*.77,shade*.68] : q>.6 ? [.057,.009,.013] : [.017,.002,.005];
        lining.push(vertex(pos[i],pos[i+1],pos[i+2]-.12-2*open*Math.sin(Math.PI*q),mx,my,0,0,
          (2-12*q)*open,-3.4*q*open,...color));
      }
    }
    if (prev) {
      for (let i=0; i<column.length-1; i++) if (i!==upper && i!==lip) {
        strip(surface,prev.column[i],prev.column[i+1],column[i],column[i+1]);
      }
      for (const [ids,old,next] of [[eyes,prev.eye,eye],[accents,prev.lining,lining],[accents,prev.lashes,lashes]]) {
        if (old.length) for (let i=0;i<next.length-1;i++) strip(ids,old[i],old[i+1],next[i],next[i+1]);
      }
    }
    prev = { column, eye, lining, lashes };
  }
  const g = new T.BufferGeometry();
  const xyz = values => new T.Float32BufferAttribute(values,3);
  g.setAttribute('position',xyz(pos));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',xyz(colors));
  g.setAttribute('border',new T.Float32BufferAttribute(border,1));
  g.morphTargetsRelative = true;
  g.morphAttributes.position = [blink,tension,smile,jaw].map(xyz);
  for (const [i, name] of ['blink','tension','smile','jaw'].entries()) g.morphAttributes.position[i].name = name;
  g.setIndex(surface.concat(eyes,accents));
  g.addGroup(0,surface.length,0);
  g.addGroup(surface.length,eyes.length,1);
  g.addGroup(surface.length+eyes.length,accents.length,2);
  g.computeVertexNormals();
  return new T.Mesh(g,[complexion(T,texture,false),
    complexion(T,texture,true),
    new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),
  ]);
}

function complexion(T,texture,eye) {
  const material = new T.MeshPhysicalMaterial({
    map:texture, roughness:eye ? .43 : .78, specularIntensity:eye ? .062 : .29, envMapIntensity:.42,
  });
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float border; varying float fade; varying float ao;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfade=border; ao=1.-.32*smoothstep(37.,83.,position.y)-.36*smoothstep(91.,119.,-position.y);');
    shader.fragmentShader = 'varying float fade; varying float ao;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.427,.215,.155), fade)*ao;
    `).replace('#include <opaque_fragment>', `
      // Retain warm diffuse fill in the recessed lids, alae and under the chin.
      outgoingLight = mix(outgoingLight, diffuseColor.rgb*vec3(1.08,.99,.93), ${eye ? '.54' : '.36'});
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey = () => eye ? 'warrior-eye' : 'warrior-skin';
  return material;
}

// A rolled helix around the ear bowl. The outer turn recedes into the
// temporal bone and the lower rim rounds into the lobe.
function adorn(T, model, id) {
  const positions = [], colors = [], indices = [];
  const metal = [], stone = [];
  const rings = [[0,0,.37],[.24,.8,.54],[.41,3.4,.93],[.51,4.1,1],[.64,2,.74],[.71,1.5,.57],[.83,5,1],[.914,5.5,1.1],[1,2,.93],[.93,-3,.78],[.6,-7,.6],[0,-10,.42]];
  for (const side of [-1,1]) {
    for (const [r,d,tone] of rings) {
      for (let i=0; i<32; i++) {
        const a = Math.PI*i/16;
        const v = Math.sin(a)*r, u = Math.cos(a)*r;
        const x = u*15*(.96+.24*v), y = v*28;
        const lobe = T.MathUtils.smoothstep(-v,.4,.87);
        const h = mix(d,4.4,lobe*.72) + 3*bell(x+6,3)*bell(y-1,7);
        positions.push(side*(80.3+.55*x+.84*h+.18*y+Math.max(0,v)*1.4),y-17,1-.84*x+.55*h-.16*y);
        const f = mix(tone,.91,lobe);
        colors.push(.49*f,.224*f,.162*f);
        if (r===0 && d===0) continue;
        const k = positions.length/3-1, j = i===31 ? k-31 : k+1;
        if (side>0) indices.push(k-32,k,j,j,j-32,k-32);
        else indices.push(k-32,j,k,j,k-32,j-32);
      }
    }
    if (id==='azure') continue;
    const bead = (parts,x,y,z,r,h) => parts.push(new T.SphereGeometry(1,12,9).scale(r,h,r).translate(side*x,y,z));
    const loop = (x,y,z,r,w,tilt) => metal.push(new T.TorusGeometry(r,w,6,26).rotateY(side*tilt).translate(side*x,y,z));
    if (id==='amber') {
      loop(84,-51,5,10,1.45,.48);
      loop(84,-50,5,8,.49,.48);
      bead(metal,84,-41,6,2.4,2.4);
    } else if (id==='jade') {
      loop(83,-43,6,5,.67,1.1);
      loop(84,-52,6,4,.67,.2);
      for (let j=0;j<6;j++) {
        const a = j*Math.PI/3;
        bead(metal,84+Math.cos(a)*3,-58+Math.sin(a)*3,6,1.35,2.25);
      }
      bead(stone,84,-58,7,2.1,2.1);
      loop(84,-66,6,4,.66,.3);
      bead(metal,84,-71,6,2.6,2);
      const drop = [[0,-13],[2.9,-12],[4.5,-10],[5,-6],[4,-1],[1.7,10],[0,12]];
      stone.push(new T.LatheGeometry(drop.map(v=>new T.Vector2(...v)),16).translate(84*side,-82,6));
    } else {
      bead(metal,84,-38,8,2.6,2.6);
      bead(stone,84,-38,10,1.55,1.6);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices); g.computeVertexNormals();
  model.add(new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.8,envMapIntensity:.36})));
  for (const parts of [metal,stone]) if (parts.length) {
    const alloy = parts===metal;
    const color = alloy ? 0xffcd74 : id==='jade' ? 0x91c9ad : 0x975896;
    const m = new T.MeshStandardMaterial({color, roughness:.26, metalness:alloy ? .76 : .16, emissive:color, emissiveIntensity:.085});
    model.add(new T.Mesh(mergeGeometries(parts),m));
    for (const part of parts) part.dispose();
  }
}

export function createWarriorHead(T, id, texture) {
  const p = portraits[id], head = new T.Group(), model = new T.Group();
  head.name = id + '_warrior_head';
  head.add(model);
  model.scale.setScalar(.001);
  const face = makeFace(T,p,texture);
  face.name = id + '_features';
  model.add(face);
  adorn(T,model,id);
  let time, pain;
  const weights = face.morphTargetInfluences;
  head.userData.resetFace = () => {
    time = .8; pain = 0; weights.fill(0);
  };
  head.userData.updateFace = (hero,dt) => {
    time += dt;
    const action = hero?.action, elapsed = hero?.actionTime || 0;
    const special = action === 'special';
    const attack = special || ['attack','heavy','airSlash','plunge'].includes(action);
    const ease = 1-Math.exp(-14*dt);
    const beat = time % p.blink;
    const blink = beat < .19 ? Math.sin(Math.PI*beat/.19)**2 : 0;
    const cry = special ? .63+.31*Math.cos(elapsed*8) : attack ? .45*bell(elapsed-.16,.12) : action === 'hurt' ? .26 : 0;
    pain = mix(pain,action==='dead' ? 1 : action==='hurt' ? .87 : 0,ease);
    weights[0] = Math.max(blink*(1-weights[1]),pain);
    weights[1] = mix(weights[1],attack ? 1 : action==='run' ? .27 : 0,ease);
    weights[2] = mix(weights[2],action==='win' ? 1 : attack ? -.26 : -.47*pain,ease);
    weights[3] = mix(weights[3],cry,ease);
  };
  head.userData.resetFace();
  return head;
}

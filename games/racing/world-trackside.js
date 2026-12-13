import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cityDistrictAt } from './world-city-districts.mjs?v=city-drive-17';
import { taipeiJunctionAt } from './world-city-taipei-streets.js?v=city-drive-17';
import { urbanJunctionAt } from './world-city-urban-details.js?v=city-drive-17';

// Authored viewpoints in lap order. Each distance is a fraction of the
// closed course. These crossings are artistic adaptations of local streets.
export const ROUTE_SCENERY = {
  costa:        { species: 'cypress', accent: '#b75c35', spans: [['aqueduct',.29],['pergola',.77]] },
  alpine:       { species: 'fir', accent: '#b92723', spans: [['gondola',.054],['gallery',.305],['gondola',.53],['gallery',.79]] },
  canyon:       { species: 'scrub', accent: '#a7562c', spans: [['railway',.21],['railway',.715]] },
  grandprix:    { species: 'plane', accent: '#e2382e', spans: [['timing',.095],['truss',.44],['timing',.74]] },
  taipei:       { species: 'camphor', accent: '#268790', spans: [['metro',.032],['skywalk',.48],['lanterns',.805]] },
  kualalumpur:  { species: 'palm', accent: '#14756c', spans: [['skywalk',.047],['metro',.45],['market',.79]] },
  kobe:         { species: 'camphor', accent: '#ce3228', spans: [['truss',.071],['lanterns',.33],['railway',.815]] },
  london:       { species: 'plane', accent: '#244f44', spans: [['railway',.065],['iron',.375],['bunting',.855]] },
  sydney:       { species: 'gum', accent: '#526870', spans: [['iron',.195],['skywalk',.54],['bunting',.828]] },
  goldcoast:    { species: 'palm', accent: '#188d9b', spans: [['sails',.058],['skywalk',.315],['tram',.548]] },
  melbourne:    { species: 'plane', accent: '#356755', spans: [['tram',.055],['skywalk',.57],['iron',.81]] },
  paris:        { species: 'plane', accent: '#456660', spans: [['iron',.235],['bunting',.43],['aqueduct',.741]] },
  prague:       { species: 'plane', accent: '#813832', spans: [['tram',.038],['arch',.389],['bunting',.68]] },
  newcastle:    { species: 'plane', accent: '#38716e', spans: [['railway',.053],['truss',.35],['arch',.675]] },
  bangkok:      { species: 'palm', accent: '#3e638d', spans: [['metro',.035],['market',.318],['skywalk',.571],['lanterns',.877]] },
  sanfrancisco: { species: 'cypress', accent: '#bf532e', spans: [['tram',.051],['truss',.325],['tram',.755]] },
  newyork:      { species: 'plane', accent: '#475856', spans: [['railway',.028],['iron',.142],['metro',.55],['skywalk',.808]] },
  vancouver:    { species: 'fir', accent: '#46717b', spans: [['sails',.064],['skywalk',.465],['metro',.705]] },
  hanoi:        { species: 'camphor', accent: '#bb3020', spans: [['lanterns',.048],['market',.368],['lanterns',.858]] },
  lisbon:       { species: 'olive', accent: '#e8ac29', spans: [['tram',.038],['arch',.37],['bunting',.679]] },
  marseille:    { species: 'olive', accent: '#3776a1', spans: [['market',.042],['aqueduct',.39],['sails',.821]] },
  nice:         { species: 'palm', accent: '#256398', spans: [['sails',.035],['pergola',.353],['bunting',.682]] },
  warwick:      { species: 'oak', accent: '#8a373b', spans: [['bunting',.04],['arch',.259],['pergola',.745]] },
};

const up = new THREE.Vector3(0,1,0);
const iron = '#354249', stone = '#b4ac98', white = '#ede7d5', spar = '#838784', glass = '#344a58';
function position(p, x, y, z = 0) {
  return new THREE.Vector3(p.x + p.nx*x - p.nz*z, p.y + y, p.z + p.nz*x + p.nx*z);
}

// Straight decks need a fairly straight approach. The lower columns are
// checked against the entire road, including the other arm of a hairpin.
export function crossingSites(track) {
  const sites = [];
  for (const [kind,fraction] of ROUTE_SCENERY[track.id].spans) {
    for (const delta of [0,9,-9,18,-18,28,-28,41,-41]) {
      const p = track.sample(fraction*track.length + delta);
      if (Math.abs(p.curvature) > .014) continue;
      if (track.id === 'taipei' ? taipeiJunctionAt(track,p.s,5) : urbanJunctionAt(track,p.s,4)) continue;
      if ([-1,1].some(side => {
        const q = position(p, side*(track.wallOffset+2.8),0);
        return track.nearest(q.x,q.z).distance < track.wallOffset + 2;
      })) continue;
      sites.push({kind,p}); break;
    }
  }
  return sites;
}

export function addTrackside({ scene, track, mobile, season, materials, groundHeight, groundMaterial, buildings = [], reservations = [] }) {
  const profile = ROUTE_SCENERY[track.id], { accent } = profile;
  const group = new THREE.Group(); group.name = track.id + '-trackside'; scene.add(group);
  const boxes = [], rods = [], bulbs = [], cloth = [], fabric = [], groves = [], shades = [];
  const lifts = [], cabins = [];
  const city = !!cityDistrictAt(track,0), span = track.wallOffset + 2.8;
  let seed = 9137 + Math.floor(track.length);
  const rand = () => { seed = (Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296; };
  const colors = new Map();
  function color(value) {
    if (!colors.has(value)) colors.set(value,new THREE.Color(value));
    return colors.get(value);
  }
  function block(p,x,y,z,w,h,d,tone) {
    const m = new THREE.Matrix4().makeRotationY(p.heading).scale(new THREE.Vector3(w,h,d));
    boxes.push([m.setPosition(position(p,x,y,z)),color(tone)]);
  }
  function rod(a,b,width,tone) {
    const direction = b.clone().sub(a), length = direction.length();
    if (length < .001) return;
    const q = new THREE.Quaternion().setFromUnitVectors(up,direction.normalize());
    rods.push([new THREE.Matrix4().compose(a.clone().lerp(b,.5),q,new THREE.Vector3(width,length,width)), color(tone)]);
  }
  function triangle(a,b,c,tone) {
    const tint = color(tone);
    for (const point of [a,b,c]) { cloth.push(point.x,point.y,point.z); fabric.push(tint.r,tint.g,tint.b); }
  }
  function post(p,x,y,r,tone) {
    rod(position(p,x,-.68),position(p,x,y),r,tone);
    block(p,x,.38,0,r+.18,1.05,r+.18,iron);
  }
  function bridge(p,kind) {
    const metro = kind === 'metro', enclosed = kind === 'skywalk' || kind === 'timing';
    const depth = metro ? 4.8 : enclosed ? 3.65 : 3.15;
    const h = metro ? 8.2 : kind === 'railway' ? 7.2 : 6.65;
    const trestle = track.id === 'canyon';
    const edge = trestle ? 66 : metro ? 36 : span + (enclosed ? 7 : 4);
    const paint = trestle ? '#703e2e' : kind === 'railway' ? iron : accent;
    for (const side of [-1,1]) {
      const x = side*span;
      block(p,x,h/2-.42,0,1.08,h+.8,depth-.6,trestle ? paint : metro ? stone : spar);
      if (trestle || metro) {
        for (let step=span+15;step<edge;step+=16) {
          const leg = side*step, foot = position(p,leg,0);
          const bottom = Math.min(-1,groundHeight(foot.x,foot.z)-p.y-2);
          block(p,leg,(h+bottom)/2-.53,0,1.35,h-bottom-1,depth-.9,trestle ? paint : stone);
          block(p,leg,h-1.3,0,2.8,.69,depth+.24,spar);
          if (trestle) for (const dir of [-1,1]) {
            rod(position(p,leg,bottom),position(p,leg+dir*5.1,h-1),.48,paint);
          }
        }
      } else if (kind !== 'timing') {
        // Enclose the landings so the decks also terminate on open quays.
        const top = h + (enclosed ? 3.64 : .44), x = side*(edge-.98);
        block(p,x,top/2-1.6,0,2.46,top+3.2,depth+.64,enclosed ? glass : '#938778');
        block(p,x,top,0,2.87,.33,depth+1.06,paint);
        for(let y=.55;y<top;y+=1.45) block(p,x,y,0,2.55,.12,depth+.76,spar);
      }
      block(p,x,h-1.21,0,2.1,.58,depth+.12,iron);
      block(p,x,.62,0,1.44,1.8,depth-.3,stone);
      for (const dz of [-1,1]) rod(position(p,x,h-3.3,dz),position(p,x-side*3.8,h-.68,dz),.35,paint);
    }
    block(p,0,h-.55,0,edge*2,.93,depth,metro ? stone : iron);
    for (let x = -edge; x < edge; x += 2.6) {
      block(p,x,h-1.05,0,.22,.16,depth,spar);
      if (metro || enclosed) block(p,x,h-1.15,0,.12,.065,1.82,white);
    }
    for (const s of [-1,1]) {
      const z = s*depth/2;
      block(p,0,h-.67,z,2*edge,.6,.19,paint);
      block(p,0,h-.28,z,2*edge,.13,.32,white);
      if (metro) {
        block(p,0,h+.35,z,2*edge,1,.14,stone);
        for (let x = -edge; x < edge; x += 3.1) block(p,x,h+.22,z+s*.1,.075,1.23,.08,spar);
        continue;
      }
      const upper = enclosed ? 3.28 : kind === 'iron' ? 1.65 : 3.85;
      const bays = enclosed ? 14 : trestle ? 29 : 9;
      if (enclosed) block(p,0,h+1.66,z-s*.12,edge*2,3.28,.1,glass);
      for (let j = 0; j <= bays; j++) {
        const x = -edge + j*2*edge/bays, end = x+2*edge/bays;
        const rise = v => upper + (kind === 'iron' ? 2.85*(1-(v/edge)**2) : 0);
        block(p,x,h+rise(x)*.5,z,.15,rise(x),.2,paint);
        if (j === bays) break;
        rod(position(p,x,h+rise(x),z),position(p,end,h+rise(end),z),.27,paint);
        if (!enclosed || j%3===0) rod(position(p,x,h+(j%2 ? rise(x) : 0),z),position(p,end,h+(j%2 ? 0 : rise(end)),z),.18,paint);
        if (enclosed) block(p,(x+end)*.5,h+2.61,z+s*.036,(end-x)*.74,.067,.05,white);
      }
      for (const row of [.24,1.03]) block(p,0,h+row,z,edge*2,.074,.24,spar);
    }
    if (enclosed) block(p,0,h+3.48,0,edge*2+.8,.23,depth+.8,white);
    if (metro) {
      // Glazed cars above the guideway, with separate bogies, doors and roof equipment.
      for (const center of [-14,0,14]) {
        block(p,center,h+2.13,0,13.67,3.02,2.94,white);
        for (const axle of [-4.3,4.3]) block(p,center+axle,h+.37,0,2.4,.78,2.52,iron);
        for (const end of [-6.88,6.88]) block(p,center+end,h+2.41,0,.15,1.36,2.68,glass);
        block(p,center,h+3.76,0,8.7,.34,2.1,spar);
        for (const side of [-1,1]) {
          block(p,center,h+1.23,side*1.51,13.66,.56,.10,accent);
          for (let k=-4;k<=4;k++) {
            const door = Math.abs(k)===2;
            block(p,center+k*1.45,h+2.38,side*1.51,1.24,1.17,.12,glass);
            if (door) block(p,center+k*1.45,h+1.91,side*1.59,.09,2.55,.045,spar);
          }
        }
      }
    }
  }
  function masonry(p,kind) {
    // Extrude the arch ring in actual wedge-shaped courses. The local UVs
    // stay in metres over both faces and continue under the soffit.
    const gate = kind === 'arch', radius = span-.45, rise = gate ? 5.2 : 7.65;
    const base = gate ? 5.4 : 6.3, crown = base+rise+1.75, depth = gate ? 5.4 : 4.2;
    const margin = radius+(gate ? 3.8 : 3.2);
    const tones = ['#cab79d','#ede0c1','#bbaa94','#d7c8ae','#d2bca4'];
    const parts = [];
    function course(points, thickness, tint) {
      const shape = new THREE.Shape(points.map(([x,y]) => new THREE.Vector2(x,y)));
      const geo = new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false});
      geo.translate(0,0,-thickness/2);
      const colors = new Float32Array(geo.attributes.position.count*3);
      for (let i=0;i<colors.length;i+=3) color(tint).toArray(colors,i);
      geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
      parts.push(geo);
    }
    const slab = (x,w,y,h,d,tint) => course([[x-w/2,y],[x+w/2,y],[x+w/2,y+h],[x-w/2,y+h]],d,tint);
    const outline = [[margin,crown],[-margin,crown],[-margin,base]];
    const arch = (a,r=0) => [(radius+r)*Math.cos(a),base+(rise+r)*Math.sin(a)];
    const count = 35;
    for (let i=count;i>=0;i--) outline.push(arch(i*Math.PI/count));
    outline.push([margin,base]);
    course(outline,depth,'#a79782');
    for (let i=0;i<count;i++) {
      const a = i*Math.PI/count+.001, b = (i+1)*Math.PI/count-.001;
      const key = i === (count-1)/2, size = key ? 1.47 : 1.08;
      course([arch(a,-.04),arch(b,-.04),arch(b,size),arch(a,size)],depth+(key ? .84 : .46),tones[i%5]);
    }
    for (const side of [-1,1]) {
      const w = margin-radius, x = side*(radius+w/2);
      slab(x,w+.54,-3,4.14,depth+.86,'#8e7f6c');
      for(let i=0;i<6;i++) slab(x,w,1.14+i*(base-1.14)/6,(base-1.14)/6,depth+(i%2)*.06,tones[i%5]);
      slab(x,w+.72,base-.48,.58,depth+.91,tones[1]);
      slab(side*(margin-.68),1.68,-3,crown+3,depth+.57,tones[0]);
      if (gate) {
        slab(x,3.1,crown+.45,1.76,depth+.34,tones[3]);
        slab(x,3.5,crown+2.21,.27,depth+.63,tones[0]);
      }
    }
    slab(0,margin*2+.91,crown,.52,depth+1.22,tones[1]);
    slab(0,margin*2+.31,crown+.52,.84,depth,tones[2]);
    slab(0,margin*2+.54,crown+1.36,.21,depth+.34,tones[1]);
    const mat = materials.rock?.clone() || new THREE.MeshStandardMaterial();
    mat.vertexColors = true;
    const geo = mergeGeometries(parts);
    parts.forEach(part=>part.dispose());
    geo.rotateY(p.heading); geo.translate(p.x,p.y,p.z);
    const mesh = new THREE.Mesh(geo,mat);
    mesh.name = 'Dressed stone arch'; mesh.receiveShadow = true; mesh.castShadow = !mobile;
    group.add(mesh);
  }
  function cables(p,kind) {
    const tram = kind === 'tram', lanterns = kind === 'lanterns';
    const rows = tram ? 9 : lanterns ? 6 : 4, step = tram ? 24 : 12;
    let last;
    for(let n=0;n<rows;n++) {
      const q = track.sample(p.s + n*step);
      if (track.id === 'taipei' ? taipeiJunctionAt(track,q.s,3) : urbanJunctionAt(track,q.s,3)) { last = null; continue; }
      const height = tram ? 7.4 : 8.6 + .36*Math.sin(n*2);
      for (const side of [-1,1]) post(q,side*span,height+.2,.14,iron);
      const point = t => position(q, (t*2-1)*span, height-(tram ? .62 : 1.52)*Math.sin(t*Math.PI));
      for(let i=0;i<16;i++) {
        const a = point(i/16), b = point((i+1)/16);
        rod(a,b,.036,iron);
        if (tram) continue;
        const mid = point((i+.5)/16);
        if (lanterns) {
          if (i%2===n%2) continue;
          const bulb = mid.clone().addScaledVector(up,-.59);
          bulbs.push([new THREE.Matrix4().makeScale(.59,.78,.59).setPosition(bulb),color(i%3 ? '#c83518' : '#e8b455')]);
          rod(mid,bulb,.042,iron);
          rod(bulb.clone().addScaledVector(up,-.28),bulb.clone().addScaledVector(up,-.47),.195,iron);
          rod(bulb.clone().addScaledVector(up,-.47),bulb.clone().addScaledVector(up,-.73),.06,'#d79629');
        } else {
          const tip = mid.clone().addScaledVector(up,-.75);
          tip.z += .14;
          triangle(a.clone().lerp(b,.13),b.clone().lerp(a,.13),tip,[accent,white,'#b44f35','#c3923c'][(i+n)%4]);
        }
      }
      if (tram && last) for(const side of [-1,1]) {
        for (const line of [-.32,.32]) {
          const x = side*track.width*.24 + line;
          rod(position(last,x,6.75),position(q,x,6.75),.036,iron);
          rod(position(q,x-.25,6.75),position(q,x+.25,6.75),.095,spar);
        }
      }
      last = q;
    }
  }
  function gondola(p) {
    for(const side of [-1,1]) {
      const x = side*(span+21);
      for(const dx of [-1,1]) rod(position(p,x+dx*3.2,-14),position(p,x+dx,22),.42,iron);
      block(p,x,22,0,4.7,.77,10,spar);
      for(let j=0;j<6;j++) {
        const y = j*4-1;
        rod(position(p,x-2.2,y),position(p,x+1.7,y+4),.18,iron);
      }
      // Use the same straight cable segments as the visible wire, so the
      // clamp stays on the line even where the slope changes near a tower.
      const points = Array.from({length:17},(_,i) => position(p,(i/8-1)*(span+21),
        22.4-6.2*Math.sin(i*Math.PI/16),side*3.84));
      for(let j=0;j<16;j++) rod(points[j],points[j+1],.092,iron);
      const cabin = { ...p, x:0, y:0, z:0 }, start = boxes.length;
      block(cabin,0,0,0,1.27,.23,.38,iron);
      block(cabin,0,-.97,0,.19,1.94,.19,spar);
      block(cabin,0,-1.91,0,3.34,.18,2.87,white);
      block(cabin,0,-1.72,0,2.4,.23,1.87,spar);
      block(cabin,0,-2.89,0,3.2,1.84,2.82,glass);
      block(cabin,0,-3.99,0,3.27,.72,2.89,accent);
      block(cabin,0,-4.39,0,3.03,.11,2.66,iron);
      block(cabin,0,-3.65,0,3.32,.07,2.93,white);
      for(const x of [-1.56,-.59,.59,1.56]) block(cabin,x,-2.81,0,.088,1.71,2.89,iron);
      for(const z of [-1.46,1.46]) {
        block(cabin,0,-3.84,z,1.19,.32,.061,glass);
        block(cabin,0,-3.48,z,.09,1.76,.096,spar);
      }
      lifts.push({ points, side, phase:p.s*.002, first:cabins.length });
      cabins.push(...boxes.splice(start));
    }
  }
  function animateLifts() {
    if (!cabins.length) return;
    const mesh = instances(cabins,new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({
      roughness:.35,metalness:.28 }),'Aerial tramway cabins');
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const offset = new THREE.Vector3(), m = new THREE.Matrix4();
    const update = elapsed => {
      for (const {points,side,phase,first} of lifts) {
        const t = 8+side*7.42*Math.cos(phase+elapsed*.138), j = Math.floor(t);
        offset.lerpVectors(points[j],points[j+1],t-j);
        for (let i=first;i<first+cabins.length/lifts.length;i++) {
          m.copy(cabins[i][0]);
          m.elements[12]+=offset.x; m.elements[13]+=offset.y; m.elements[14]+=offset.z;
          mesh.setMatrixAt(i,m);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
    update(0);
    mesh.boundingSphere = new THREE.Sphere().setFromPoints(lifts.flatMap(l=>l.points));
    mesh.boundingSphere.radius += 6;
    return update;
  }
  function arcade(p,kind) {
    const shed = kind === 'gallery', textile = kind === 'sails', distance = shed ? 68 : 43;
    const side = Math.sign(p.curvature) || 1;
    for(let i=0;i<distance;i+=4) {
      const a = track.sample(p.s+i), b = track.sample(p.s+i+4);
      if (textile) {
        if (i%12) continue;
        const x = -(span+.1), tip = -(span+6.6);
        post(a,x,6,.17,white);
        post(a,tip,4.2,.17,spar);
        const next = track.sample(a.s+11);
        const tone = i%24 ? white : accent;
        triangle(position(a,x,6),position(a,tip,4.2),position(next,x,5.1),tone);
        triangle(position(next,x,5.1),position(a,tip,4.2),position(next,tip,6),tone);
        post(next,tip,6,.15,white); post(next,x,5.1,.15,white);
        continue;
      }
      const height = shed ? 6.7 : 6.1;
      for(const sign of [-1,1]) {
        const x = sign*span;
        block(a,x,height/2-.5,0,shed ? 1.1 : .49,height+1,shed ? 1.3 : .52,shed ? stone : white);
        const left = position(a,x,height), right = position(b,x,height);
        rod(left,right,shed ? .95 : .36,shed ? spar : '#685744');
        if (shed && sign===side) {
          const bottomA = position(a,x,-1), bottomB = position(b,x,-1);
          triangle(left,right,bottomA,stone); triangle(bottomA,bottomB,right,stone);
        }
      }
      block(a,0,height,0,2*span+1,.54,.62,shed ? spar : '#725a40');
      if (shed) {
        const la = position(a,-span-1,height+.27), ra = position(a,span+1,height+.27);
        const lb = position(b,-span-1,height+.27), rb = position(b,span+1,height+.27);
        triangle(la,ra,lb,stone); triangle(lb,ra,rb,stone);
        for(const sign of [-1,1]) block(a,sign*5,height-.325,0,2.2,.13,.4,white);
      }
    }
  }
  const sites = crossingSites(track);
  for(const {kind,p} of sites) {
    if (['bunting','lanterns','market','tram'].includes(kind)) cables(p,kind);
    else if (['aqueduct','arch'].includes(kind)) masonry(p,kind);
    else if (kind === 'gondola') gondola(p);
    else if (['gallery','sails','pergola'].includes(kind)) arcade(p,kind);
    else bridge(p,kind);
  }
  // Parks get a loose second treeline, avenues get pruned crowns. Keep the
  // centre of a waterfront view open and never place trees through a building.
  const trees = materials.trees;
  if (trees) {
    const species = profile.species, conifer = species === 'fir' || species === 'cypress';
    const palm = species === 'palm', autumn = season.id === 'autumn' && season.leafCoverage === 1;
    const tile = palm ? 2 : species === 'fir' ? 3 : species === 'cypress' ? 5 :
      autumn && ['oak','plane'].includes(species) ? 4 : ['camphor','gum','olive'].includes(species) ? 1 : 0;
    const alpine = track.id === 'alpine';
    const spacing = city ? (palm ? 16 : 21) : alpine ? 12 : 15;
    const rows = track.id === 'alpine' ? (mobile ? 2 : 4) : mobile ? 1 : 2;
    for(let s = 12; s < track.length; s += spacing) for (const side of [-1,1]) {
      const district = cityDistrictAt(track,s,side);
      const garden = ['woodland','garden','park','beach'].includes(district?.frontage);
      if (city && !garden && (district.density === 0 || rand() > (track.id === 'newyork' ? .12 : .37))) continue;
      if (track.id === 'paris' && side > 0 && s < 88) continue;
      if (alpine && Math.sin(s/63+side*1.4) + Math.cos(s/38) > .83) continue;
      if (track.id === 'grandprix' && s < 154 || track.id === 'costa' && side < 0 && s < 368) continue;
      const p = track.sample(s+rand()*4);
      if (track.id === 'taipei' ? taipeiJunctionAt(track,p.s,8) : urbanJunctionAt(track,p.s,7)) continue;
      if (sites.some(site => Math.abs(site.p.s-p.s)<9)) continue;
      for (let j=0;j<(city && !garden ? 1 : rows);j++) {
        if (alpine && rand() < .16) continue;
        const setback = city ? (garden ? 7.2 : 4.7) : track.id === 'grandprix' ? 28 : 5.9 + rand()*10;
        const distance = track.wallOffset + setback + j*(8+rand()*9);
        const q = position(p,side*distance,0,j*rand()*6);
        if (track.id === 'costa' && q.x < -194) continue;
        if (!city && p.s < 69 && side===1 && distance>21) continue;
        const near = track.nearest(q.x,q.z);
        if (near.distance < track.wallOffset+3.7) continue;
        if (buildings.some(b=>{
          const dx = q.x-b.x, dz = q.z-b.z, c = Math.cos(b.yaw), sn = Math.sin(b.yaw);
          return Math.abs(dx*c-dz*sn)<b.w/2+2.1 && Math.abs(dx*sn+dz*c)<b.d/2+2.1;
        })) continue;
        const h = (palm ? 12 : conifer ? 14 : species === 'olive' ? 8.7 : 10.4) * (alpine ? .54+rand()*.89 : .79+rand()*.49);
        const width = Math.min(h*(palm ? .65 : conifer ? .67 : .84)*(.83+rand()*.3), (near.distance - track.width/2 - 1.35)*1.85);
        q.y = (city && distance < track.wallOffset+5.5 ? near.y+.1 : groundHeight(q.x,q.z))-.36;
        if (city && q.y<.8) continue;
        const matrix = new THREE.Matrix4().makeRotationY(p.heading + rand()*1.1-.55).scale(new THREE.Vector3(width,h,width)).setPosition(q);
        const light = .74 + rand()*.38;
        groves.push([matrix,new THREE.Color().setRGB(light*.92,light,light*.91)]);
        shades.push([q.x,q.z,width*.41]);
      }
    }
    // Small groves interrupt the bare ground between successive blocks.
    // Preserve the harbour, side streets and sight lines to monuments.
    if (city && buildings.length) {
      for (let s=0;s<track.length;s+=mobile ? 49 : 33) for (const side of [-1,1]) {
        const district = cityDistrictAt(track,s,side);
        if (['beach','quay','port','cliff'].includes(district.frontage) || rand()<.25) continue;
        const p = track.sample(s), offset = 27+rand()*65;
        for(let i=0;i<3;i++) {
          const q = position(p,side*(offset+rand()*11),0,7*i+rand()*4);
          const near = track.nearest(q.x,q.z);
          q.y = groundHeight(q.x,q.z)-.31;
          if (near.distance < track.wallOffset+18 || q.y < 3.1) continue;
          if (track.id === 'taipei' ? taipeiJunctionAt(track,near.s,12) : urbanJunctionAt(track,near.s,9)) continue;
          if (reservations.some(b=>Math.hypot(b.x-q.x,b.z-q.z)<b.radius+5)) continue;
          if (buildings.some(b=>Math.hypot(q.x-b.x,q.z-b.z)<Math.hypot(b.w,b.d)*.5+4)) continue;
          const h = 7.5+rand()*8.3, width = h*(palm || conifer ? .61 : .89);
          const matrix = new THREE.Matrix4().makeRotationY(p.heading+rand()*1.6).scale(new THREE.Vector3(width,h,width));
          const tone = .55+rand()*.3;
          groves.push([matrix.setPosition(q),new THREE.Color().setRGB(tone*.91,tone,tone*.84)]);
          shades.push([q.x,q.z,width*.56]);
        }
      }
    }
    const shrubs = [];
    if (track.id !== 'grandprix') for(let s=4;s<track.length;s+=mobile ? 7 : 4) {
      const side = rand()>.5 ? 1 : -1;
      if (city && !['garden','woodland','park','cliff'].includes(cityDistrictAt(track,s,side)?.frontage)) continue;
      if (Math.sin(s/23+side*3)+Math.sin(s/9)+rand()<.32) continue;
      const p = track.sample(s), d = track.wallOffset+(city ? 6.7 : 1.05)+rand()*5;
      for(let i=0;i<3;i++) {
        const q = position(p,side*(d+rand()*1.85),0,i*1.3);
        if (track.nearest(q.x,q.z).distance < track.wallOffset+1) continue;
        q.y = groundHeight(q.x,q.z)-.17;
        if (city && q.y < 1 || track.id==='costa' && q.x < -202) continue;
        const h = .74+rand()*(alpine ? 1.55 : 1.2);
        const m = new THREE.Matrix4().makeRotationY(rand()*Math.PI).scale(new THREE.Vector3(h*1.59,h,h*1.51));
        const tone = (city ? color('#bfc191') : color(alpine ? '#b9c6ac' : '#efcd87')).clone().multiplyScalar(.5+rand()*.72);
        shrubs.push([m.setPosition(q),tone]); shades.push([q.x,q.z,h]);
      }
    }
    if (groves.length || shrubs.length) {
      const mat = new THREE.MeshLambertMaterial({ map:trees, side:THREE.DoubleSide, alphaTest:.56, vertexColors:true,
        emissiveMap:trees, emissive:'#fffee9', emissiveIntensity:.21, color:season.snow ? '#d5dfe1' : '#f2f3e9' });
      if (groves.length) instances(groves, treeGeometry(tile, mobile),mat,'Avenue and woodland planting');
      if (shrubs.length) instances(shrubs,treeGeometry(0,mobile,true),mat,'Verge undergrowth');
    }
  }
  function instances(parts,geometry,mat,name) {
    const mesh = new THREE.InstancedMesh(geometry,mat,parts.length);
    mesh.name = name;
    parts.forEach(([m,tone],i)=>{ mesh.setMatrixAt(i,m); mesh.setColorAt(i,tone); });
    mesh.receiveShadow = true; mesh.castShadow = !mobile; group.add(mesh);
    return mesh;
  }
  if (boxes.length) instances(boxes,new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({ roughness:.67, metalness:.1 }),'Structural details');
  if (rods.length) instances(rods,new THREE.CylinderGeometry(.5,.5,1,mobile ? 5 : 8),new THREE.MeshStandardMaterial({ roughness:.47,metalness:.4 }),'Cables and spans');
  if (bulbs.length) instances(bulbs,new THREE.SphereGeometry(1,10,7),new THREE.MeshStandardMaterial({ emissive:'#bc4b0e',emissiveIntensity:.42 }),'Lanterns');
  if (cloth.length) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(cloth,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(fabric,3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo,new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true,roughness:.87}));
    mesh.name = 'Canopies'; mesh.receiveShadow = mesh.castShadow = true; group.add(mesh);
  }
  const occlusion = groundOcclusion(track,buildings,sites,shades,mobile);
  scene.traverse(mesh=>{
    const m = mesh.material;
    if (!mesh.isMesh) return;
    if (trees && m.map === trees) {
      // Keep pale sky-coloured fringe texels out of backlit foliage.
      m.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          float neutralLeaf = min(sampledDiffuseColor.r, min(sampledDiffuseColor.g, sampledDiffuseColor.b));
          if (neutralLeaf > .23 || (neutralLeaf > .12 && sampledDiffuseColor.a < .88)) discard;
        `);
      };
      m.customProgramCacheKey = () => 'trackside-leaf-edge-1';
    }
    if (mesh.isInstancedMesh || !m.isMeshStandardMaterial) return;
    if (m!==materials.road && m!==groundMaterial && m!==materials.terrain && m!==materials.shoulder && m!==materials.concrete && !m.userData.seasonGround) return;
    const pos = mesh.geometry.attributes.position, coords = new Float32Array(pos.count*2);
    for (let i=0;i<pos.count;i++) {
      coords[i*2] = .5 + pos.getX(i)/1024; coords[i*2+1] = .5 - pos.getZ(i)/1024;
    }
    mesh.geometry.setAttribute('uv1',new THREE.BufferAttribute(coords,2));
    m.aoMap = occlusion; m.aoMapIntensity = m === materials.road ? .63 : .92;
  });
  return { group, sites, update:animateLifts(), setQuality(level) {
    group.children.forEach(m=>{ m.castShadow = level === 'high' || level !== 'low' && !m.isInstancedMesh; });
  } };
}

// Two bent, intersecting layers per trunk, with rounded lighting normals and
// a third canopy layer on desktop. Always fixed in world space, even in mirrors.
function treeGeometry(tile,mobile,shrub = false) {
  const vertices = [], normals = [], uv = [], colors = [], indices = [];
  const layers = mobile || shrub ? 2 : 3, rows = shrub ? 2 : 4, cols = shrub ? 2 : 4;
  for (let k=0;k<layers;k++) {
    const angle = k*Math.PI/layers, c = Math.cos(angle), s = Math.sin(angle);
    for (let j=0;j<=rows;j++) for (let i=0;i<=cols;i++) {
      const u = i/cols, v = j/rows, x = (u-.5)*(k===2 ? .87 : 1);
      const y = v*(1-k*.021), z = Math.sin(u*2*Math.PI)*.07*v;
      vertices.push(x*c-z*s,y,x*s+z*c);
      const n = new THREE.Vector3(x*1.6,v+.14,.73).normalize();
      normals.push(n.x*c-n.z*s,n.y,n.x*s+n.z*c);
      const light = .47 + v*.58;
      colors.push(light,light,light);
      const leafV = shrub ? .42+.57*v : .009+.982*v;
      uv.push((tile%3+.012+.976*u)/3,(1-Math.floor(tile/3)+leafV)/2);
      if (i<cols && j<rows) {
        const a = vertices.length/3-1, b = a+cols+1;
        indices.push(a,a+1,b,b,a+1,b+1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  for (const [name,values,count] of [['position',vertices,3],['uv',uv,2],['normal',normals,3],['color',colors,3]]) geo.setAttribute(name,new THREE.Float32BufferAttribute(values,count));
  geo.setIndex(indices); return geo;
}

// Bake soft indirect shadows once. World-space UVs keep the same footprint
// on terrain, the raised pavement, the verge and the asphalt below a bridge.
function groundOcclusion(track,buildings,sites,shades,mobile) {
  const canvas = document.createElement('canvas'), n = mobile ? 512 : 1024;
  canvas.width = canvas.height = n;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0,0,n,n);
  c.translate(n/2,n/2); c.scale(n/1024,n/1024); c.fillStyle = '#000';
  function rect(x,z,heading,w,d) {
    c.save(); c.translate(x,z); c.rotate(-heading);
    for(const margin of [5,3.6,2.4,1.4,.7,0]) {
      c.globalAlpha = .15; c.fillRect(-w/2-margin,-d/2-margin,w+2*margin,d+2*margin);
    }
    c.restore();
  }
  for(const b of buildings) if(b.near) rect(b.x,b.z,b.yaw,b.w,b.d);
  for(const {p,kind} of sites) {
    if (['tram','bunting','market','lanterns','gondola','sails','pergola'].includes(kind)) continue;
    if (kind==='gallery') {
      for(let i=4;i<68;i+=9) {
        const q = track.sample(p.s+i); rect(q.x,q.z,q.heading,track.wallOffset*2+5,6);
      }
    } else rect(p.x,p.z,p.heading,track.wallOffset*2+8,kind==='metro' ? 5 : 3);
  }
  for (const [x,z,r] of shades) {
    const g = c.createRadialGradient(x,z,0,x,z,r);
    g.addColorStop(0,'rgba(0,0,0,.75)'); g.addColorStop(.4,'rgba(0,0,0,.36)'); g.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(x-r,z-r,2*r,2*r);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.channel = 1;
  return map;
}

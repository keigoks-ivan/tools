import * as THREE from './vendor/three.module.js';
import { mergeGeometries, mergeVertices } from './vendor/addons/utils/BufferGeometryUtils.js';

// Original G45 M50 game geometry, drawn from BMW's launch photographs and
// dimensional drawing. These surfaces do not reuse the generic SUV body.
export const BMW_X3_DIMENSIONS = Object.freeze({ length: 4.755, width: 1.920, height: 1.660, wheelbase: 2.865 });
export const BMW_X3_RUNNING_GEAR = Object.freeze({ frontZ: 1.4975, rearZ: -1.3675, frontTrack: 1.622, rearTrack: 1.623, frontRadius: .3687, rearRadius: .36645, rimRadius: .2667, frontWidth: .255, rearWidth: .285 });
const mix = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const baseY = .46;
const halfLength = BMW_X3_DIMENSIONS.length / 2;
const halfWidth = BMW_X3_DIMENSIONS.width / 2;
const smooth = t => { const v = clamp(t, 0, 1); return v * v * (3 - 2 * v); };
const gaussian = (x, mean, scale) => Math.exp(-(((x - mean) / scale) ** 2));
const V = (x, y, z) => new THREE.Vector3(x, y - baseY, z);

// Interpolated stations use physical metres; the side shoulder, waist and sill
// are independent bands, rather than one flat wall from tyre to window.
const sideStations = [
  [-2.3775,.928,1.255],[-2.18,.945,1.260],[-1.70,.960,1.260],
  [-1.3675,.960,1.248],[-.95,.935,1.232],[-.25,.922,1.215],
  [.50,.924,1.200],[.98,.942,1.190],[1.4975,.960,1.180],
  [1.92,.945,1.170],[2.18,.942,1.178],[2.3775,.940,1.167],
];
const roofStations = [[-2.295,1.270,.787],[-1.88,1.590,.710],[-1.67,1.623,.720],[-1.25,1.646,.721],[-.40,1.660,.723],[.27,1.639,.712],[.49,1.598,.687],[.99,1.190,.827]];
function stationValue(stations, z, column) {
  if (z <= stations[0][0]) return stations[0][column];
  for (let i = 1; i < stations.length; i++) if (z <= stations[i][0]) {
    const a = stations[i - 1], b = stations[i], t = (z - a[0]) / (b[0] - a[0]);
    const previous = stations[Math.max(0, i - 2)], next = stations[Math.min(stations.length - 1, i + 1)];
    const m0 = (b[column] - previous[column]) / (b[0] - previous[0]);
    const m1 = (next[column] - a[column]) / (next[0] - a[0]);
    const h = b[0] - a[0], t2 = t * t, t3 = t2 * t;
    return (2*t3-3*t2+1)*a[column] + (t3-2*t2+t)*h*m0 + (-2*t3+3*t2)*b[column] + (t3-t2)*h*m1;
  }
  return stations.at(-1)[column];
}
function beltHeight(z) { return stationValue(sideStations, z, 2); }
function sideX(z, y) {
  const shoulder = stationValue(sideStations, z, 1), belt = beltHeight(z);
  const wheelBulge = Math.max(gaussian(z, BMW_X3_RUNNING_GEAR.frontZ, .63), gaussian(z, BMW_X3_RUNNING_GEAR.rearZ, .70));
  const crease=belt-.122-.046*gaussian(z,-.79,.48);
  const waist=.020+.073*gaussian(y,.72,.255)-.020*gaussian(y,crease,.092);
  const shoulderT=clamp((y-belt+.119)/.119,0,1),shoulderRoll=.072*(1-Math.sqrt(Math.max(0,1-shoulderT*shoulderT)));
  const lowerCrease=.409+.042*smooth((z+.88)/1.85);
  const shell=shoulder-waist*(1-wheelBulge*.91)-shoulderRoll
    +.009*gaussian(y,crease,.021)+.018*gaussian(y,lowerCrease,.042)*(1-wheelBulge)
    -.015*gaussian(y,.315,.054);
  if(z>1.61){
    return mix(shell,frontWidth(y),smooth((z-1.61)/(halfLength-1.61)));
  }
  if(z< -1.63){
    return mix(shell,rearWidth(y),smooth((-z-1.63)/(halfLength-1.63)));
  }
  return shell;
}
function archHeight(z, axle) {
  const r = axle > 0 ? BMW_X3_RUNNING_GEAR.frontRadius : BMW_X3_RUNNING_GEAR.rearRadius;
  const dz = Math.abs(z - axle), longitudinal = .425;
  if (dz >= longitudinal-.000001) return .285;
  return Math.max(.285, r + .424 * (1 - (dz / longitudinal) ** 2.23) ** (1 / 2.23));
}
function lowerSide(z) { return Math.max(.285, archHeight(z, BMW_X3_RUNNING_GEAR.frontZ), archHeight(z, BMW_X3_RUNNING_GEAR.rearZ)); }
function bonnetHeight(x, z) {
  const t = clamp((z - .96) / (halfLength - .96), 0, 1), u = Math.abs(x) / Math.max(.1, sideX(z, beltHeight(z)));
  const centre = mix(1.215, 1.132, t*t);
  const outer = beltHeight(z);
  const power = smooth(clamp((u - .45) / .55, 0, 1));
  const front=stationValue([[0,1.132],[.504,1.128],[.773,1.174],[.922,1.167]],Math.abs(x),1);
  const ridge=.021*gaussian(u,.57-.19*t,.073)-.008*gaussian(u,.70-.16*t,.082);
  return mix(mix(centre,outer,power)+ridge*Math.sin(t*Math.PI),front,smooth((z-2.13)/.2475));
}
function bodyTop(x, z) {
  if (z >= .96) return bonnetHeight(x, z);
  const width = sideX(z, beltHeight(z)), u = Math.abs(x) / width;
  return beltHeight(z) - .025 * (1 - u * u);
}
function frontWidth(y) { return stationValue([[.285,.880],[.322,.910],[.495,.937],[.910,.944],[1.167,.922]],y,1); }
function rearWidth(y) { return stationValue([[.285,.843],[.357,.918],[.681,.954],[1.121,.960],[1.228,.950],[1.255,.895]],y,1); }
function roundCorner(x,width,radius,depth) {
  const t=clamp((Math.abs(x)-width+radius)/radius,0,1);
  return depth*(1-Math.sqrt(Math.max(0,1-t*t)));
}
function frontPoint(x, y, depth = 0) {
  const wrap=roundCorner(x,frontWidth(y),.359,.265);
  const profile = .010 * gaussian(y, .43, .17) - .018 * gaussian(y, .81, .18) - .033 * gaussian(y, 1.16, .10)
    -.039*x*x - .024*gaussian(y,.73,.095)*smooth((Math.abs(x)-.44)/.32);
  return [x, y, halfLength - wrap + profile + depth];
}
function rearPoint(x, y, depth = 0) {
  const wrap=roundCorner(x,rearWidth(y),.323,.251)+.035*x*x;
  const shoulder = -.020 * gaussian(y, 1.11, .13);
  const lowerTaper = .084 * (1 - smooth((y - .54) / .40))-.023*gaussian(y,.872,.028);
  const plateY=smooth((y-.548)/.064)*(1-smooth((y-.796)/.071)),plateX=1-smooth((Math.abs(x)-.28)/.28);
  const plateInset=.082*plateY*plateX;
  return [x, y, -halfLength + wrap + shoulder + lowerTaper + plateInset - depth];
}
// Wrap only the bumper overhangs. Deforming the entire flank also pulled the
// wheel arches off their axles, leaving a gap between the tyre and liner.
function sidePoint(side,z,y,inset=0) {
  const front=clamp((z-1.9225)/.455,0,1),rear=clamp((-z-1.8725)/.505,0,1);
  const wrap=t=>t*t*(2-t);
  return [side*(sideX(z,y)+inset),y,z-wrap(front)*(halfLength-frontPoint(frontWidth(y),y)[2])
    +wrap(rear)*(rearPoint(rearWidth(y),y)[2]+halfLength)];
}
function canopySide(z, y, side, offset = 0) {
  const top = stationValue(roofStations, z, 1), roofWidth = stationValue(roofStations, z, 2);
  const bottom = beltHeight(z), lowerWidth = sideX(z, bottom), t = clamp((y-bottom)/(top-bottom || .01), 0, 1);
  const x = mix(lowerWidth, roofWidth, t) + .009 * Math.sin(t * Math.PI);
  const corner=smooth((-z-1.81)/.485);
  return [side * (mix(x,.789,corner)+offset), y, z];
}
function glassPlane(x, t, rear, offset = 0) {
  const u = Math.abs(x) / (rear ? mix(.700,.789,t) : mix(.673,.811,t));
  const y = rear ? mix(1.580,1.270,t) : mix(1.593,1.220,t);
  const z = rear ? mix(-1.889,-2.295,t) : mix(.495,.978,t);
  return [x, y + offset, z + (rear ? -1 : 1) * (.018 * (1-u*u) * Math.sin(t*Math.PI) + offset)];
}
function rounded(points, radius = .015, steps = 3) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i], before = points[(i+points.length-1)%points.length], after = points[(i+1)%points.length];
    const a = Math.hypot(before[0]-p[0], before[1]-p[1]), b = Math.hypot(after[0]-p[0],after[1]-p[1]);
    const k0 = Math.min(.24, radius / a), k1 = Math.min(.24, radius / b);
    const start = [mix(p[0],before[0],k0),mix(p[1],before[1],k0)], end = [mix(p[0],after[0],k1),mix(p[1],after[1],k1)];
    for (let j=0;j<=steps;j++) { const t=j/steps; out.push([(1-t)**2*start[0]+2*(1-t)*t*p[0]+t*t*end[0],(1-t)**2*start[1]+2*(1-t)*t*p[1]+t*t*end[1]]); }
  }
  return out;
}
function scaled(points, scale) {
  const centre = points.reduce((s,p)=>[s[0]+p[0]/points.length,s[1]+p[1]/points.length],[0,0]);
  return points.map(p=>[mix(centre[0],p[0],scale),mix(centre[1],p[1],scale)]);
}
function surfaceGeometry(outline, holes, project, edge, direction, matchBoundary=false) {
  const path = points => { const result = new THREE.Path(); result.moveTo(...points[0]); for(const p of points.slice(1))result.lineTo(...p); result.closePath(); return result; };
  const shape = new THREE.Shape(); shape.moveTo(...outline[0]); for(const p of outline.slice(1))shape.lineTo(...p); shape.closePath();
  for(const hole of holes)shape.holes.push(path(hole));
  const planar = new THREE.ShapeGeometry(shape), p=planar.getAttribute('position'), indexes=planar.index?.array||Array.from({length:p.count},(_,i)=>i), vertices=[],normals=[],faces=[];
  const point = i=>[p.getX(i),p.getY(i)];
  // End caps share the side/top grids' exact 3D edge. Projecting new points on
  // a curved 2D outline would bow the cap away from its neighbour and open a
  // visible triangular hole at a tightly rolled fender corner.
  const position = q => {
    if(matchBoundary)for(let i=0;i<outline.length;i++){
      const a=outline[i],b=outline[(i+1)%outline.length],dx=b[0]-a[0],dy=b[1]-a[1],length2=dx*dx+dy*dy;
      const t=((q[0]-a[0])*dx+(q[1]-a[1])*dy)/length2;
      if(t>=-.00001&&t<=1.00001&&Math.abs((q[0]-a[0])*dy-(q[1]-a[1])*dx)<.00000005){const pa=project(...a),pb=project(...b);return pa.map((v,j)=>mix(v,pb[j],clamp(t,0,1)));}
    }
    return project(...q);
  };
  function split(a,b,c,level) {
    const lengths=[Math.hypot(a[0]-b[0],a[1]-b[1]),Math.hypot(b[0]-c[0],b[1]-c[1]),Math.hypot(c[0]-a[0],c[1]-a[1])];
    const longest=Math.max(...lengths),target=typeof edge==='function'?edge((a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3):edge;
    if(longest>target&&level<12){
      const k=lengths.indexOf(longest), list=[a,b,c], first=list[k],second=list[(k+1)%3],third=list[(k+2)%3], middle=[(first[0]+second[0])/2,(first[1]+second[1])/2];
      split(first,middle,third,level+1);split(middle,second,third,level+1);return;
    }
    const params=[a,b,c],points=params.map(position);
    const va=new THREE.Vector3(...points[0]),vb=new THREE.Vector3(...points[1]),vc=new THREE.Vector3(...points[2]);
    if(vb.sub(va).cross(vc.sub(va)).dot(direction)<0){[points[1],points[2]]=[points[2],points[1]];[params[1],params[2]]=[params[2],params[1]];}
    const begin=vertices.length/3;for(let i=0;i<3;i++){
      const v=points[i],q=params[i],h=.0001;
      const du=new THREE.Vector3(...project(q[0]+h,q[1])).sub(new THREE.Vector3(...project(q[0]-h,q[1])));
      const dv=new THREE.Vector3(...project(q[0],q[1]+h)).sub(new THREE.Vector3(...project(q[0],q[1]-h)));
      const normal=du.cross(dv).normalize();if(normal.dot(direction)<0)normal.negate();
      vertices.push(v[0],v[1]-baseY,v[2]);normals.push(...normal.toArray());
    }faces.push(begin,begin+1,begin+2);
  }
  for(let i=0;i<indexes.length;i+=3)split(point(indexes[i]),point(indexes[i+1]),point(indexes[i+2]),0);
  planar.dispose();const raw=new THREE.BufferGeometry();raw.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));raw.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));raw.setIndex(faces);
  const geometry=mergeVertices(raw,.000002);raw.dispose();return geometry;
}
function gridGeometry(columns,rows,project,direction) {
  const vertices=[],normals=[],faces=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    const u=i/columns,v=j/rows,p=project(u,v),h=.0001;
    const du=new THREE.Vector3(...project(Math.min(1,u+h),v)).sub(new THREE.Vector3(...project(Math.max(0,u-h),v)));
    const dv=new THREE.Vector3(...project(u,Math.min(1,v+h))).sub(new THREE.Vector3(...project(u,Math.max(0,v-h))));
    const normal=du.cross(dv).normalize();if(normal.dot(direction)<0)normal.negate();
    vertices.push(p[0],p[1]-baseY,p[2]);normals.push(...normal.toArray());
  }
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
    const a=j*(columns+1)+i,b=a+1,c=a+columns+1,d=c+1;
    const p=index=>new THREE.Vector3(...vertices.slice(index*3,index*3+3));
    const normal=p(b).sub(p(a)).cross(p(c).sub(p(a)));
    if(normal.dot(direction)>=0)faces.push(a,b,c,b,d,c);else faces.push(a,c,b,b,c,d);
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geometry.setIndex(faces);return geometry;
}
function joinShoulderNormals(geometry, sidePanel) {
  const position=geometry.attributes.position,normals=geometry.attributes.normal;
  for(let i=0;i<position.count;i++){
    const z=position.getZ(i);if(Math.abs(z)>1.65)continue;
    const width=sideX(z,beltHeight(z)),distance=sidePanel?beltHeight(z)-(position.getY(i)+baseY):width-Math.abs(position.getX(i));
    if(distance<-.00001||distance>.045)continue;
    const slope=(beltHeight(z+.0001)-beltHeight(z-.0001))/.0002,target=new THREE.Vector3(0,1,-slope).normalize(),normal=new THREE.Vector3().fromBufferAttribute(normals,i).lerp(target,1-smooth(distance/.045)).normalize();
    normals.setXYZ(i,normal.x,normal.y,normal.z);
  }
  return geometry;
}

function mirroredFrontGeometry(geometry) {
  const position=geometry.getAttribute('position'),normal=geometry.getAttribute('normal'),indices=geometry.index.array,vertices=[],normals=[];
  const vertex=i=>({p:[position.getX(i),position.getY(i),position.getZ(i)],n:[normal.getX(i),normal.getY(i),normal.getZ(i)]});
  for(let i=0;i<indices.length;i+=3){
    const input=[vertex(indices[i]),vertex(indices[i+1]),vertex(indices[i+2])],polygon=[];
    for(let j=0;j<3;j++){
      const a=input[j],b=input[(j+1)%3],inside=a.p[0]>=0,nextInside=b.p[0]>=0;
      if(inside)polygon.push(a);
      if(inside!==nextInside){const t=a.p[0]/(a.p[0]-b.p[0]),n=new THREE.Vector3(...a.n.map((v,k)=>mix(v,b.n[k],t))).normalize();polygon.push({p:[0,mix(a.p[1],b.p[1],t),mix(a.p[2],b.p[2],t)],n:n.toArray()});}
    }
    for(let j=1;j<polygon.length-1;j++){
      const triangle=[polygon[0],polygon[j],polygon[j+1]];
      for(const side of[1,-1])for(const v of side===1?triangle:[triangle[0],triangle[2],triangle[1]]){vertices.push(side*v.p[0],v.p[1],v.p[2]);normals.push(side*v.n[0],v.n[1],v.n[2]);}
    }
  }
  const raw=new THREE.BufferGeometry();raw.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));raw.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));raw.setIndex(Array.from({length:vertices.length/3},(_,i)=>i));
  const result=mergeVertices(raw,.000002);raw.dispose();return result;
}

/** Selected-car constructor; no image downloads, renderer or sound side effects. */
export function createBMWX3({ mobile=false, inspectParts=false }={}) {
  const group=new THREE.Group();group.name='BMW X3 M50 xDrive';
  const chassis=new THREE.Group();chassis.name='suspension-response';chassis.position.y=baseY;group.add(chassis);
  const resources={geometries:new Set(),materials:new Set(),textures:new Set()}, wheels=[];
  const material=(name,Type,values)=>{const m=new Type(values);m.name=name;resources.materials.add(m);return m;};
  const paint=material('body-paint',THREE.MeshPhysicalMaterial,{color:'#e5dfce',metalness:.10,roughness:.28,clearcoat:1,clearcoatRoughness:.055});
  const black=material('gloss-black-trim',THREE.MeshPhysicalMaterial,{color:'#101317',roughness:.21,metalness:.14,clearcoat:.7,clearcoatRoughness:.10});
  const dark=material('recessed-air-intake',THREE.MeshStandardMaterial,{color:'#090b0d',roughness:.85,metalness:.04});
  const rubber=material('tyre',THREE.MeshStandardMaterial,{color:'#131618',roughness:.96});
  const alloy=material('forged-alloy',THREE.MeshStandardMaterial,{color:'#242b31',metalness:.83,roughness:.24,side:THREE.DoubleSide});
  const machined=material('1037m-machined-face',THREE.MeshStandardMaterial,{color:'#d6dcde',metalness:.66,roughness:.22,side:THREE.DoubleSide});
  const discMetal=material('ventilated-brake-steel',THREE.MeshStandardMaterial,{color:'#474c50',metalness:.72,roughness:.42});
  const lens=material('front-smoked-lens',THREE.MeshPhysicalMaterial,{color:'#121b24',metalness:.04,roughness:.09,clearcoat:1,clearcoatRoughness:.035});
  const glass=material('tinted-glass',THREE.MeshPhysicalMaterial,{color:'#31404a',roughness:.08,metalness:0,clearcoat:.48,clearcoatRoughness:.025,transparent:true,opacity:.61,depthWrite:true,side:THREE.DoubleSide,envMapIntensity:1.12});
  const rearGlass=material('privacy-glass',THREE.MeshPhysicalMaterial,{color:'#101b24',roughness:.07,metalness:0,clearcoat:1,clearcoatRoughness:.025,side:THREE.DoubleSide,envMapIntensity:1.15,transparent:true,opacity:.81});
  const tailLens=material('moulded-red-tail-lens',THREE.MeshPhysicalMaterial,{color:'#401017',roughness:.14,metalness:.02,clearcoat:1,clearcoatRoughness:.035});
  const whiteLED=material('led-headlamp',THREE.MeshStandardMaterial,{color:'#f2f4ee',emissive:'#dcefff',emissiveIntensity:1.3,roughness:.28});
  const redLED=material('led-brakelamp',THREE.MeshStandardMaterial,{color:'#b60e1b',emissive:'#ff0d03',emissiveIntensity:1.45,roughness:.21});
  const caliper=material('m-sport-red-caliper',THREE.MeshStandardMaterial,{color:'#b51421',metalness:.35,roughness:.33});
  const plate=material('apex-plate',THREE.MeshStandardMaterial,{color:'#ebe9dc',roughness:.66});
  const blue=material('roundel-blue',THREE.MeshStandardMaterial,{color:'#258bcd',metalness:.2,roughness:.3});
  const chrome=material('bright-cut-metal',THREE.MeshStandardMaterial,{color:'#e2e4e5',metalness:.53,roughness:.23,envMapIntensity:1.6});
  const cabin=material('dark-interior',THREE.MeshStandardMaterial,{color:'#161d24',roughness:.75});
  const mesh=(geometry,mat,parent=chassis,name='')=>{resources.geometries.add(geometry);const node=new THREE.Mesh(geometry,mat);node.name=name;node.castShadow=!(mat===whiteLED||mat===redLED||mat===tailLens||mat===lens);node.receiveShadow=true;parent.add(node);return node;};
  const edge=mobile?.073:.049;
  const surface=(outline,mat,project,name,holes=[],direction=new THREE.Vector3(0,0,1),detail=edge,matchBoundary=false)=>mesh(surfaceGeometry(outline,holes,project,typeof detail==='function'?(x,y)=>detail(x,y)*(mobile?2.70:2.05):detail*(mobile?2.70:2.05),direction,matchBoundary),mat,chassis,name);
  const box=(w,h,d,mat,x,y,z,name,parent=chassis)=>{const node=mesh(new THREE.BoxGeometry(w,h,d),mat,parent,name);node.position.set(x,y-(parent===chassis?baseY:0),z);return node;};
  function line(points,r,mat,name,parent=chassis,segments=mobile?4:6) {
    const vectors=points.map(p=>parent===chassis?V(...p):new THREE.Vector3(...p));
    const path=new THREE.CurvePath();for(let i=1;i<vectors.length;i++)path.add(new THREE.LineCurve3(vectors[i-1],vectors[i]));
    const node=mesh(new THREE.TubeGeometry(path,Math.max(2,points.length),r,segments,false),mat,parent,name);if(r<.010)node.castShadow=false;return node;
  }
  const frontDir=new THREE.Vector3(0,0,1),rearDir=new THREE.Vector3(0,0,-1);
  const kidney=rounded([[.018,1.049],[.114,1.105],[.400,1.102],[.511,1.031],[.512,.824],[.444,.706],[.126,.697],[.026,.775]],.035,4);
  const eyes=rounded([[.502,1.093],[.774,1.161],[.917,1.148],[.916,1.028],[.825,.990],[.602,1.010]],.018,3);
  const intake=rounded([[-.691,.356],[.691,.356],[.727,.583],[.684,.631],[.438,.751],[-.438,.751],[-.684,.631],[-.727,.583]],.023,3);
  const curtain=rounded([[.789,.393],[.906,.394],[.892,.709],[.856,.766],[.810,.709]],.011,3);
  const frontOutline=[],sideRows=mobile?15:24,bonnetColumns=mobile?32:36;
  for(let i=0;i<=sideRows;i++){const y=mix(.285,1.167,Math.sin(i/sideRows*Math.PI/2));frontOutline.push([-frontWidth(y),y]);}
  for(let i=1;i<=bonnetColumns;i++){const x=mix(-.922,.922,i/bonnetColumns);frontOutline.push([x,bonnetHeight(x,halfLength)]);}
  for(let i=sideRows-1;i>=0;i--){const y=mix(.285,1.167,Math.sin(i/sideRows*Math.PI/2));frontOutline.push([frontWidth(y),y]);}
  // The kidneys and cooling mouth share one black surround. One union cutout
  // avoids overlapping holes, which would produce spurious painted triangles.
  const coolingCut=rounded([[-.691,.356],[.691,.356],[.727,.583],[.684,.631],[.481,.735],[.512,.824],[.512,1.031],[.400,1.102],[.114,1.105],[.018,1.049],[-.018,1.049],[-.114,1.105],[-.400,1.102],[-.512,1.031],[-.512,.824],[-.481,.735],[-.684,.631],[-.727,.583]],.016,3);
  const frontHoles=[coolingCut];for(const s of[-1,1])for(const p of[eyes,curtain])frontHoles.push(p.map(([x,y])=>[s*x,y]));
  const frontCap=surface(frontOutline,paint,(x,y)=>frontPoint(x,y),'g45-sculpted-front-fascia',frontHoles,frontDir,edge,true);
  const symmetricFront=mirroredFrontGeometry(frontCap.geometry);resources.geometries.delete(frontCap.geometry);frontCap.geometry.dispose();frontCap.geometry=symmetricFront;resources.geometries.add(symmetricFront);
  // Matching front section is curved back around the fenders, including the
  // bonnet's raised inner creases and its rolled front corners.
  mesh(gridGeometry(mobile?32:36,mobile?30:40,(u,v)=>{
    const z=mix(.98,halfLength,v),w=sideX(z,beltHeight(z)),x=(u*2-1)*w;
    const endX=(u*2-1)*sideX(halfLength,beltHeight(halfLength)),endY=bonnetHeight(endX,halfLength),endpoint=frontPoint(endX,endY);
    const t=clamp((z-1.9225)/.455,0,1);
    return[x,bonnetHeight(x,z),z-(halfLength-endpoint[2])*t*t*(2-t)];
  },new THREE.Vector3(0,1,0)),paint,chassis,'g45-compound-bonnet');
  mesh(joinShoulderNormals(gridGeometry(mobile?12:18,mobile?20:32,(u,v)=>{
    const z=mix(-halfLength,.98,v),w=sideX(z,beltHeight(z)),across=Math.sin((u-.5)*Math.PI);
    const x=across*w,endX=across*.895,t=clamp((-z-1.8725)/.505,0,1);
    return[x,bodyTop(x,z),z+t*t*(2-t)*(rearPoint(endX,bodyTop(endX,-halfLength))[2]+halfLength)];
  },new THREE.Vector3(0,1,0)),false),paint,chassis,'g45-under-greenhouse-shoulder');
  for(const side of[-1,1]) {
    const archSteps=mobile?22:32, columns=mobile?80:112, margin=mobile?8:11;
    const spans=[[0,-halfLength],[margin,-1.7925],[margin+archSteps,-.9425],
      [columns-margin-archSteps,1.0725],[columns-margin,1.9225],[columns,halfLength]];
    function sideStation(u) {
      const index=u*columns;
      for(let i=1;i<spans.length;i++){
        const [from,a]=spans[i-1],[to,b]=spans[i];
        if(index<=to||i===spans.length-1){
          const t=(index-from)/(to-from);
          return mix(a,b,i===2||i===4?.5-.5*Math.cos(t*Math.PI):t);
        }
      }
    }
    mesh(joinShoulderNormals(gridGeometry(columns,mobile?15:24,(u,v)=>{
      const z=sideStation(u), y=mix(lowerSide(z),beltHeight(z),Math.sin(v*Math.PI/2));
      return sidePoint(side,z,y);
    },new THREE.Vector3(side,0,0)),true),paint,chassis,`g45-${side>0?'right':'left'}-sculpted-body`);
    for(const [axle,r]of[[BMW_X3_RUNNING_GEAR.frontZ,BMW_X3_RUNNING_GEAR.frontRadius],[BMW_X3_RUNNING_GEAR.rearZ,BMW_X3_RUNNING_GEAR.rearRadius]]){
      const archZ=u=>axle-.425*Math.cos(u*Math.PI);
      const arch=[];for(let i=0;i<=archSteps;i++){const z=archZ(i/archSteps);arch.push([z,archHeight(z,axle)]);}
      mesh(gridGeometry(archSteps,4,(u,v)=>{
        const a=archZ(u),b=archHeight(a,axle),z=a+(a-axle)*.115*v,y=b+Math.max(0,b-r)*.115*v;
        return sidePoint(side,z,y,.002+.015*Math.sin(v*Math.PI));
      },new THREE.Vector3(side,0,0)),paint,chassis,'g45-rounded-square-arch-bevel');
      mesh(gridGeometry(archSteps,1,(u,v)=>{const z=archZ(u),y=archHeight(z,axle);return[side*mix(sideX(z,y)+.002,.585,v),y-.012*v,z];},new THREE.Vector3(0,-1,0)),dark,chassis,'closed-wheel-arch-liner');
      const backing=surfaceGeometry([[-.425,.275],[.425,.275],...arch.slice().reverse().map(([z,y])=>[z-axle,y])],[],(z,y)=>[side*.587,y,z+axle],1.2,new THREE.Vector3(side,0,0));
      mesh(backing,dark,chassis,'closed-wheel-well-back');
    }
    const outline=[[.991,1.190],[.498,1.598],[.27,1.625],[-.40,1.646],[-1.25,1.632],[-1.67,1.609],[-1.88,1.576],[-2.295,1.270]];
    for(let j=0;j<=18;j++){const z=mix(-2.295,.991,j/18);outline.push([z,beltHeight(z)]);}
    const frontWindow=rounded([[.888,1.223],[.450,1.559],[.258,1.592],[-.216,1.605],[-.280,1.242],[.722,1.219]],.036,4);
    const rearWindow=rounded([[-.350,1.604],[-1.248,1.593],[-1.298,1.275],[-.404,1.246]],.032,4);
    const quarterWindow=rounded([[-1.366,1.584],[-1.637,1.566],[-1.741,1.486],[-1.819,1.351],[-1.741,1.311],[-1.402,1.284]],.036,4);
    const windowHoles=[frontWindow,rearWindow,quarterWindow];
    surface(outline,paint,(z,y)=>canopySide(z,y,side),`g45-${side}-continuous-window-pillars`,windowHoles,new THREE.Vector3(side,0,0));
    for(const [i,window]of windowHoles.entries()){
      surface(scaled(window,1.024),black,(z,y)=>canopySide(z,y,side,.004),`g45-window-${side}-${i}-seal`,[scaled(window,.984)],new THREE.Vector3(side,0,0));
      surface(scaled(window,.998),i===0?glass:rearGlass,(z,y)=>canopySide(z,y,side,.003),`g45-window-${side}-${i}`,[],new THREE.Vector3(side,0,0));
    }
    const bPillar=[[-.413,1.239],[-.355,1.613],[-.209,1.611],[-.276,1.236]];
    surface(bPillar,black,(z,y)=>canopySide(z,y,side,.008),'g45-gloss-b-pillar',[],new THREE.Vector3(side,0,0));
    const cPillar=[[-1.408,1.275],[-1.372,1.591],[-1.242,1.601],[-1.291,1.270]];
    surface(cPillar,black,(z,y)=>canopySide(z,y,side,.007),'g45-gloss-c-pillar',[],new THREE.Vector3(side,0,0));
    const windowSill=[];for(let j=0;j<=44;j++){const z=mix(-1.798,.89,j/44),y=beltHeight(z)+.023+.043*smooth((-z-1.28)/.52);windowSill.push(canopySide(z,y,side,.010));}line(windowSill,.009,black,'g45-rising-window-sill');
    const upperTrim=[[-1.80,1.316],[-1.838,1.365],[-1.748,1.511],[-1.647,1.581],[-1.25,1.603],[-.36,1.615],[.27,1.603],[.456,1.568],[.884,1.226]];
    line(upperTrim.map(([z,y])=>canopySide(z,y,side,.011)),.011,black,'g45-shadowline');
    const seamPoints=[[[.995,1.181],[1.045,.990],[1.031,.508],[.938,.314],[-.25,.315],[-.319,.455],[-.320,1.242]],[[-.320,1.242],[-.319,.455],[-.377,.315],[-.966,.315],[-1.055,.490],[-1.27,.920],[-1.40,1.260]]];
    for(const [i,seam]of seamPoints.entries()){
      const samples=[];for(let j=1;j<seam.length;j++){const a=seam[j-1],b=seam[j],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.035);for(let k=j===1?0:1;k<=steps;k++){const z=mix(a[0],b[0],k/steps),y=mix(a[1],b[1],k/steps);samples.push([side*(sideX(z,Math.min(y,beltHeight(z)))+.0025),y,z]);}}
      line(samples,.0025,dark,`g45-${side}-${i}-door-shutline`,chassis,4);
    }
    for(const z of[.025,-.96]){
      const y=beltHeight(z)-.104,x=side*(sideX(z,y)+.008);
      const handle=mesh(new THREE.SphereGeometry(1,12,6),paint,chassis,'g45-sculpted-door-handle');
      handle.position.copy(V(x,y,z));handle.scale.set(.016,.022,.104);handle.rotation.x=.016;
      const recess=mesh(new THREE.SphereGeometry(1,12,5),dark,chassis,'g45-handle-recess');
      recess.position.copy(V(x-side*.006,y-.019,z));recess.scale.set(.013,.015,.085);
    }
    const sill=[];for(let j=0;j<=40;j++){const z=mix(-.935,1.045,j/40);sill.push([side*(sideX(z,.332)+.003),.332,z]);}line(sill,.014,black,'g45-gloss-black-rocker');
    const mirrorPosition=[side*.955,1.262,.780];
    line([[side*.807,1.243,.806],[side*.923,1.250,.795]],.023,black,'g45-mirror-stem');
    const mirror=mesh(new THREE.SphereGeometry(1,mobile?12:24,mobile?8:14),black,chassis,'g45-mirror-cap');mirror.scale.set(.148,.079,.116);mirror.position.copy(V(...mirrorPosition));mirror.rotation.y=side*.17;
    const mirrorLower=mesh(new THREE.SphereGeometry(1,mobile?12:20,8,0,Math.PI*2,Math.PI/2,Math.PI/2),paint,chassis,'g45-mirror-lower-shell');mirrorLower.scale.set(.143,.068,.109);mirrorLower.position.copy(V(mirrorPosition[0],mirrorPosition[1]-.015,mirrorPosition[2]));
    const mirrorPane=mesh(new THREE.CircleGeometry(1,mobile?16:24),glass,chassis,'g45-mirror-glass');mirrorPane.scale.set(.118,.053,1);mirrorPane.rotation.y=Math.PI+side*.17;mirrorPane.position.copy(V(mirrorPosition[0],mirrorPosition[1]-.007,mirrorPosition[2]-.103));
  }
  // Roof and windscreen have their own bounded surfaces and share the sill
  // boundary with the painted pillars; no scaled hemispherical canopy.
  mesh(gridGeometry(mobile?26:34,mobile?28:32,(u,v)=>{const z=mix(-1.889,.495,v),w=stationValue(roofStations,z,2),x=(u*2-1)*w,y=stationValue(roofStations,z,1)-.014*(Math.abs(x)/w)**3;return[x,y,z];},new THREE.Vector3(0,1,0)),paint,chassis,'g45-gently-crowned-roof');
  for(const rear of[false,true]){
    const project=(u,t,offset=0)=>glassPlane(u*(rear?mix(.700,.789,t):mix(.673,.811,t)),t,rear,offset);
    const dir=rear?rearDir:frontDir, cols=mobile?12:24, rows=mobile?6:10;
    const frameWidth=rear?.91:.958;
    mesh(gridGeometry(cols,rows,(u,v)=>project((u*2-1)*frameWidth,mix(.04,.96,v),.004),dir),
      rear?rearGlass:glass,chassis,rear?'g45-rear-window':'g45-front-windscreen');
    for(const side of [-1,1]){
      mesh(gridGeometry(2,rows,(u,v)=>project(side*mix(frameWidth,1.022,u),v,.005),dir),black,chassis,'g45-glass-side-seal');
      mesh(gridGeometry(cols,1,(u,v)=>project(u*2-1,side===1?v*.042:1-v*.042,.005),dir),black,chassis,'g45-glass-cross-seal');
    }
  }
  mesh(gridGeometry(mobile?12:18,2,(u,v)=>{
    const across=Math.sin((u-.5)*Math.PI),x=across*.895,y=bodyTop(x,-halfLength),lower=rearPoint(x,y),upper=[across*.789,1.270,-2.295];
    return upper.map((value,i)=>mix(value,lower[i],v));
  },new THREE.Vector3(0,.6,-.7)),paint,chassis,'g45-continuous-rear-window-lower-sill');
  for(const side of[-1,1]){
    const rail=[];for(let j=0;j<=34;j++){const z=mix(-1.75,.32,j/34),w=stationValue(roofStations,z,2),y=stationValue(roofStations,z,1)-.014*(.690/w)**3+.010;rail.push([side*.690,y,z]);}line(rail,.011,black,'g45-low-roof-rail');
    const aSeal=[];for(let j=0;j<=18;j++){const t=j/18;const p=glassPlane(side*mix(.673,.811,t),t,false,.002);aSeal.push(p);}line(aSeal,.017,paint,'g45-painted-a-pillar-outer-edge');
  }
  const spoiler=mesh(gridGeometry(mobile?24:40,7,(u,v)=>{const x=(u*2-1)*.745,y=mix(1.602,1.569,v)-.018*(Math.abs(x)/.745)**3,z=mix(-1.867,-2.087,v);return[x,y,z];},new THREE.Vector3(0,1,0)),black,chassis,'g45-integrated-roof-spoiler');
  mesh(gridGeometry(22,2,(u,v)=>{
    const x=(2*u-1)*.744;
    return [x,1.568-.018*Math.abs(x/.745)**3-.031*v,-2.087+.022*v];
  },rearDir),black,chassis,'g45-spoiler-lower-lip');
  for(const side of [-1,1]) {
    mesh(gridGeometry(6,2,(v,t)=>{
      const z=mix(-1.877,-2.087,v),top=mix(1.582,1.551,v);
      return [side*mix(.745,.722,t),mix(top,1.572-.155*v,t),z];
    },new THREE.Vector3(side,0,0)),black,chassis,'g45-spoiler-side-return');
    mesh(gridGeometry(3,10,(u,t)=>{
      const p=glassPlane(side*mix(.700,.789,t),t,true,.005);
      const outer=canopySide(mix(-1.889,-2.295,t),p[1],side);
      return p.map((value,i)=>mix(value,outer[i],u));
    },rearDir),black,chassis,'g45-rear-quarter-glass-edge');
  }
  line([[-.703,1.547,-2.095],[0,1.563,-2.096],[.703,1.547,-2.095]],.013,black,'g45-spoiler-trailing-edge');
  line([[-.27,1.301,-2.272],[.34,1.298,-2.274]],.010,black,'g45-rear-glass-wiper');
  line([[-.23,1.272,-2.309],[.072,1.296,-2.284]],.013,black,'g45-wiper-arm');
  line([[-.204,1.546,-2.098],[.204,1.546,-2.098]],.008,redLED,'g45-high-brake-light');
  const shark=mesh(new THREE.SphereGeometry(1,16,10),paint,chassis,'g45-shark-fin');shark.scale.set(.037,.038,.079);shark.position.copy(V(0,1.614,-1.510));
  // The rear hatch has a broad sculpted plate well and narrows into the lower
  // bumper. Tail lenses wrap around the shoulders and sit on that surface.
  const rearOutline=[],shoulderColumns=mobile?12:18;
  for(let i=0;i<=sideRows;i++){const y=mix(.285,1.255,Math.sin(i/sideRows*Math.PI/2));rearOutline.push([-rearWidth(y),y]);}
  for(let i=1;i<=shoulderColumns;i++){const x=Math.sin((i/shoulderColumns-.5)*Math.PI)*.895;rearOutline.push([x,bodyTop(x,-halfLength)]);}
  for(let i=sideRows-1;i>=0;i--){const y=mix(.285,1.255,Math.sin(i/sideRows*Math.PI/2));rearOutline.push([rearWidth(y),y]);}
  const lowerBumper=rounded([[-.714,.291],[.714,.291],[.889,.324],[.899,.403],[.849,.491],[.773,.538],[.552,.533],[.466,.489],[-.466,.489],[-.552,.533],[-.773,.538],[-.849,.491],[-.899,.403],[-.889,.324]],.017,3);
  const reflector=rounded([[.793,.609],[.863,.623],[.885,.881],[.849,.941],[.795,.871]],.012,3);
  const tail=rounded([[.250,1.057],[.268,1.143],[.599,1.155],[.723,1.234],[.899,1.225],[.939,1.192],[.941,1.038],[.898,1.016],[.731,1.015],[.609,1.050],[.285,1.044]],.014,3);
  const rearHoles=[lowerBumper];for(const side of[-1,1])for(const p of[tail,reflector])rearHoles.push(p.map(([x,y])=>[side*x,y]));
  surface(rearOutline,paint,(x,y)=>rearPoint(x,y),'g45-sculpted-hatch-and-bumper',rearHoles,rearDir,(x,y)=>Math.abs(x)<.66&&y>.52&&y<.93?(mobile?.027:.020):Math.abs(x)>.76&&y>1.00?(mobile?.033:.025):edge,true);
  surface(lowerBumper,black,(x,y)=>rearPoint(x,y,.011),'g45-lower-gloss-black-bumper',[],rearDir);
  for(const side of[-1,1]){
    const p=tail.map(([x,y])=>[side*x,y]);
    surface(p,black,(x,y)=>rearPoint(x,y,.004),'g45-tail-lamp-deep-smoked-housing',[],rearDir);
    surface(scaled(p,.94),tailLens,(x,y)=>rearPoint(x,y,.011),'g45-tail-lamp-moulded-lens',[],rearDir,.035);
    const ledShapes=[
      [[.280,1.124],[.608,1.135],[.727,1.213],[.905,1.203],[.904,1.185],[.732,1.189],[.620,1.114],[.280,1.108]],
      [[.280,1.084],[.617,1.094],[.735,1.058],[.914,1.061],[.913,1.037],[.726,1.036],[.611,1.071],[.280,1.064]],
      [[.663,1.104],[.746,1.166],[.798,1.166],[.737,1.111],[.791,1.075],[.746,1.071]],
    ];
    for(const shape of ledShapes)surface(rounded(shape,.003,2).map(([x,y])=>[side*x,y]),redLED,(x,y)=>rearPoint(x,y,.017),'g45-opposed-L-thick-light-guide',[],rearDir,.033);
    surface([[.775,1.103],[.919,1.112],[.919,1.131],[.802,1.127]].map(([x,y])=>[side*x,y]),alloy,(x,y)=>rearPoint(x,y,.019),'g45-tail-clear-reverse-chamber',[],rearDir,.040);
    surface([[.838,1.143],[.929,1.149],[.929,1.178],[.829,1.174]].map(([x,y])=>[side*x,y]),redLED,(x,y)=>rearPoint(x,y,.020),'g45-tail-outer-led',[],rearDir,.030);
    surface(reflector.map(([x,y])=>[side*x,y]),dark,(x,y)=>rearPoint(x,y,-.008),'g45-vertical-reflector-recess',[],rearDir);
    surface([[.813,.582],[.885,.608],[.883,.864],[.851,.921],[.819,.865]].map(([x,y])=>[side*x,y]),black,(x,y)=>rearPoint(x,y,.002),'g45-vertical-vent',[],rearDir);
    surface([[.821,.610],[.841,.617],[.855,.852],[.844,.894],[.826,.859]].map(([x,y])=>[side*x,y]),caliper,(x,y)=>rearPoint(x,y,.017),'g45-bumper-red-reflector',[],rearDir,.023);
    surface([[.422,.467],[.556,.515],[.765,.516],[.843,.451],[.801,.433],[.544,.467]].map(([x,y])=>[side*x,y]),alloy,(x,y)=>rearPoint(x,y,.033),'g45-bumper-cutback',[],rearDir,.041);
    for(const x of[.565,.683]){
      const tip=rearPoint(side*x,.37,.041)[2];
      const outlet=mesh(new THREE.CylinderGeometry(.055,.053,.065,mobile?16:28,1,true),alloy,chassis,'g45-black-quad-exhaust-tip');outlet.rotation.x=Math.PI/2;outlet.position.copy(V(side*x,.37,tip+.0325));
      const rolled=mesh(new THREE.TorusGeometry(.051,.0045,5,mobile?16:28),chrome,chassis,'g45-rolled-tailpipe');rolled.position.copy(V(side*x,.37,tip));
      const interior=mesh(new THREE.CircleGeometry(.049,mobile?16:28),dark,chassis,'g45-exhaust-dark-bore');interior.rotation.y=Math.PI;interior.position.copy(V(side*x,.37,tip+.004));
    }
  }
  const plateBorder=rounded([[-.267,.768],[.267,.768],[.267,.643],[-.267,.643]],.010,3);
  surface(plateBorder,black,(x,y)=>rearPoint(x,y,.008),'g45-inset-plate-frame',[],rearDir);
  const platePixels=new Uint8Array(256*64*4);
  for(let i=0;i<platePixels.length;i+=4){platePixels[i]=235;platePixels[i+1]=234;platePixels[i+2]=222;platePixels[i+3]=255;}
  // Draw the competition plate in texture space without requiring a DOM.
  const letters={
    A:[[[0,0],[9,37],[12,37],[21,0]],[[4,12],[17,12]]],
    P:[[[0,0],[0,37],[15,37],[20,32],[20,23],[15,18],[0,18]]],
    E:[[[20,37],[0,37],[0,0],[20,0]],[[0,19],[17,19]]],
    X:[[[0,37],[20,0]],[[0,0],[20,37]]],
    0:[[[5,0],[0,5],[0,32],[5,37],[15,37],[20,32],[20,5],[15,0],[5,0]]],
    4:[[[16,0],[16,37],[0,12],[0,10],[21,10]]],
    5:[[[20,37],[1,37],[0,20],[15,20],[20,15],[20,5],[15,0],[0,0]]],
  };
  const ink=[16,24,32,255],stripe=[21,63,126,255];
  for(let y=0;y<64;y++)for(let x=0;x<20;x++)platePixels.set(stripe,(y*256+x)*4);
  for(const [i,char]of Array.from('APEX045').entries())for(const path of letters[char]){
    for(let j=1;j<path.length;j++){
      const [x,y]=path[j-1],[u,v]=path[j],left=32+i*29+(i>=4?14:0);
      for(let py=Math.min(y,v)-3;py<=Math.max(y,v)+3;py++)for(let px=Math.min(x,u)-3;px<=Math.max(x,u)+3;px++){
        const t=clamp(((px-x)*(u-x)+(py-y)*(v-y))/((u-x)**2+(v-y)**2),0,1);
        if(Math.hypot(px-mix(x,u,t),py-mix(y,v,t))<=3)platePixels.set(ink,((py+13)*256+px+left)*4);
      }
    }
  }
  const plateTexture=new THREE.DataTexture(platePixels,256,64);plateTexture.colorSpace=THREE.SRGBColorSpace;plateTexture.needsUpdate=true;plateTexture.magFilter=THREE.LinearFilter;plateTexture.generateMipmaps=true;plateTexture.minFilter=THREE.LinearMipmapLinearFilter;plateTexture.anisotropy=mobile?1:4;resources.textures.add(plateTexture);
  const plateInk=material('rear-number-plate-artwork',THREE.MeshStandardMaterial,{map:plateTexture,roughness:.65,metalness:0});
  const plateNode=surface(scaled(plateBorder,.933),plateInk,(x,y)=>rearPoint(x,y,.018),'g45-inset-original-apex-plate',[],rearDir);
  const platePosition=plateNode.geometry.getAttribute('position'),plateUV=[];for(let i=0;i<platePosition.count;i++)plateUV.push(1-(platePosition.getX(i)+.2491)/.4982,(platePosition.getY(i)+baseY-.6472)/.1166);plateNode.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(plateUV,2));plateNode.castShadow=false;
  const hatchSeam=[[-.710,1.243],[-.621,1.153],[-.621,1.054],[-.577,.884],[-.546,.866],[.546,.866],[.577,.884],[.621,1.054],[.621,1.153],[.710,1.243]];
  const seam=[];
  for(let i=1;i<hatchSeam.length;i++){
    const a=hatchSeam[i-1],b=hatchSeam[i];
    for(let j=0;j<8;j++)seam.push(rearPoint(mix(a[0],b[0],j/8),mix(a[1],b[1],j/8),.005));
  }
  line(seam,.0032,dark,'g45-tailgate-shutline');
  // Slanted, raised model lettering follows the curvature of the tailgate.
  const badgePaths={
    X:[[[0,0],[1,1]],[[0,1],[1,0]]],
    3:[[[0,1],[.90,1],[1,.83],[.90,.52],[1,.17],[.90,0],[0,0]],[[.9,.52],[.25,.52]]],
    M:[[[0,0],[0,1],[.5,.38],[1,1],[1,0]]],
    5:[[[1,1],[.05,1],[0,.54],[.9,.54],[1,.40],[1,.13],[.9,0],[0,0]]],
    0:[[[.14,0],[0,.15],[0,.85],[.14,1],[.86,1],[1,.85],[1,.15],[.86,0],[.14,0]]],
  };
  for(const [label,start]of[['X3',.521],['M50',-.398]]){
    for(const [i,char]of Array.from(label).entries())for(const path of badgePaths[char]){
      const points=path.map(([u,v])=>V(...rearPoint(start-(i*1.37+u)*.034-v*.008,.947+.041*v,.010)));
      for(let j=1;j<points.length;j++){
        const a=points[j-1],b=points[j],delta=b.clone().sub(a);
        const stroke=mesh(new THREE.BoxGeometry(delta.length()+.004,.009,.008),chrome,chassis,'g45-'+label+'-script');
        stroke.position.lerpVectors(a,b,.5);
        stroke.quaternion.setFromUnitVectors(new THREE.Vector3(1,0,0),delta.normalize());
        stroke.castShadow=false;
      }
    }
  }
  for(const [i,mat]of[blue,alloy,caliper].entries()){
    const x=.348+i*.014;
    surface([[x,.947],[x+.013,.947],[x+.021,.988],[x+.008,.988]],mat,(x,y)=>rearPoint(-x,y,.009),'g45-tailgate-tricolour',[],rearDir);
    surface([[x,.977],[x+.012,.977],[x+.020,1.011],[x+.008,1.011]],mat,(x,y)=>frontPoint(x,y,.023),'g45-kidney-tricolour');
  }
  box(.156,.019,.028,black,0,.851,-2.386,'g45-hatch-release');
  box(.923,.171,.131,black,0,.374,-2.273,'g45-diffuser-core');
  for(const x of[-.414,-.302,-.227,.227,.302,.414]){
    const fin=box(.019,.118,.147,alloy,x,.358,-2.294,'g45-short-diffuser-vane');
    fin.rotation.z=-Math.sign(x)*.24;
  }
  box(.233,.046,.025,alloy,0,.383,-2.341,'g45-rear-trim');
  function frontRecess(points,name,depth=.032,frameMaterial=black) {
    const mouth=scaled(points,.903);
    surface(scaled(points,1.013),frameMaterial,(x,y)=>frontPoint(x,y,.007),name+'-outer-frame',[mouth],frontDir);
    surface(points,dark,(x,y)=>frontPoint(x,y,-depth),name+'-deep-interior',[],frontDir);
    const walls=gridGeometry(points.length,1,(u,v)=>{
      const t=u*points.length,i=Math.floor(t),a=mouth[i%points.length],b=mouth[(i+1)%points.length];
      return frontPoint(mix(a[0],b[0],t-i),mix(a[1],b[1],t-i),mix(.007,-depth,v));
    },frontDir);
    mesh(walls,alloy,chassis,name+'-bevel');
  }
  surface(scaled(coolingCut,1.015),dark,(x,y)=>frontPoint(x,y,-.064),'g45-radiator-shroud',[],frontDir,.091);
  frontRecess(intake,'g45-wide-front-cooling-aperture',.052);
  for(const side of[-1,1]){
    const p=kidney.map(([x,y])=>[side*x,y]);frontRecess(p,'g45-octagonal-kidney',.056);
    surface(scaled(p,.982),machined,(x,y)=>frontPoint(x,y,.013),'g45-kidney-polished-edge',[scaled(p,.953)],frontDir,.040);
    for(const y of[.793,.898,1.000]){
      const slat=rounded([[.100,y-.026],[.442,y-.026],[.474,y+.014],[.433,y+.024],[.124,y+.024],[.094,y+.006]],.012,3).map(([x,v])=>[side*x,v]);
      surface(slat,alloy,(x,v)=>frontPoint(x,v,.016),'g45-three-thick-horizontal-grille-bars',[],frontDir,.042);
      surface([[.125,y+.015],[.439,y+.015],[.443,y+.023],[.123,y+.023]].map(([x,v])=>[side*x,v]),machined,(x,v)=>frontPoint(x,v,.019),'g45-grille-slat-highlight',[],frontDir,.045);
    }
    const e=eyes.map(([x,y])=>[side*x,y]);frontRecess(e,'g45-encased-front-headlamp',.021);
    surface(scaled(e,.955),lens,(x,y)=>frontPoint(x,y,.010),'g45-front-headlamp-clear-lens',[],frontDir,.038);
    const guides=[[[.854,1.130],[.871,1.129],[.853,1.041],[.806,1.021],[.619,1.039],[.608,1.052],[.804,1.038],[.834,1.052]],[[.762,1.110],[.781,1.109],[.762,1.068],[.728,1.056],[.580,1.068],[.562,1.080],[.727,1.071]]];
    for(const guide of guides)surface(rounded(guide,.003,2).map(([x,y])=>[side*x,y]),whiteLED,(x,y)=>frontPoint(x,y,.018),'g45-double-L-front-light-guide',[],frontDir,.030);
    for(const[x,y]of[[.686,1.119],[.736,1.129]]){
      const optic=mesh(new THREE.CircleGeometry(.012,mobile?12:20),machined,chassis,'g45-headlamp-projector');optic.position.copy(V(...frontPoint(side*x,y,.019)));optic.rotation.y=-side*.25;
    }
    frontRecess(curtain.map(([x,y])=>[side*x,y]),'g45-swept-vertical-air-curtain',.03);
    for(const y of[.424,.482,.541])surface([[.055,y-.007],[.666,y-.007],[.671,y+.007],[.055,y+.007]].map(([x,v])=>[side*x,v]),alloy,(x,v)=>frontPoint(x,v,-.005),'g45-lower-cooling-horizontal-vane',[],frontDir,.060);
    for(const x of[.164,.322,.482,.611])surface([[x,.378],[x+.013,.378],[x+.013,.589],[x,.592]].map(([u,y])=>[side*u,y]),dark,(u,y)=>frontPoint(u,y,.002),'g45-lower-cooling-divider',[],frontDir,.060);
    const blade=[[.683,.368],[.886,.378],[.902,.433],[.806,.429],[.687,.409]];
    surface(blade.map(([x,y])=>[side*x,y]),black,(x,y)=>frontPoint(x,y,.014),'g45-front-corner-blade');
  }
  surface([[-.701,.573],[.701,.573],[.702,.612],[.614,.637],[-.614,.637],[-.702,.612]],black,(x,y)=>frontPoint(x,y,.014),'g45-lower-intake-bridge');
  box(.563,.146,.041,black,0,.624,2.395,'g45-front-plate-carrier');
  const registration=mesh(new THREE.PlaneGeometry(.527,.119),plateInk,chassis,'g45-front-plate');
  registration.position.copy(V(0,.624,2.417));
  surface([[-.033,.353],[.033,.353],[.027,.634],[-.027,.634]],paint,(x,y)=>frontPoint(x,y,.021),'g45-body-colour-lower-central-divider',[],frontDir);
  surface([[-.746,.314],[.746,.314],[.724,.339],[-.724,.339]],black,(x,y)=>frontPoint(x,y,.005),'g45-front-lower-lip');
  function roundel(position,rotation) {
    const rim=mesh(new THREE.CircleGeometry(.044,32),chrome,chassis,'g45-roundel-rim');rim.position.copy(V(...position));rim.rotation.set(...rotation);
    const back=mesh(new THREE.CircleGeometry(.040,32),black,chassis,'g45-original-roundel-base');back.position.copy(rim.position);back.rotation.copy(rim.rotation);back.translateZ(.001);
    for(let i=0;i<4;i++){
      const quadrant=mesh(new THREE.CircleGeometry(.029,8,i*Math.PI/2,Math.PI/2),i%2?plate:blue,chassis,'g45-original-roundel-quarter');quadrant.position.copy(back.position);quadrant.rotation.copy(back.rotation);quadrant.translateZ(.001);
    }
  }
  roundel([0,bonnetHeight(0,2.158)+.009,2.158],[-Math.PI/2+.11,0,0]);roundel(rearPoint(0,1.130,.023),[0,Math.PI,0]);
  // A shallow cabin volume prevents transparent gaps through the passenger
  // compartment while the real game cockpit remains a separate camera mesh.
  box(1.22,.42,2.20,cabin,0,.966,-.60,'g45-interior-occlusion');
  mesh(gridGeometry(10,12,(u,v)=>{
    const z=mix(-1.96,.992,v),x=(u*2-1)*sideX(z,beltHeight(z));
    return[x,beltHeight(z)+.009,z];
  },new THREE.Vector3(0,1,0)),cabin,chassis,'g45-cabin-shelf');
  box(1.45,.068,.331,cabin,0,1.203,.753,'g45-dashboard');
  const steering=mesh(new THREE.TorusGeometry(.163,.018,6,24),black,chassis,'g45-sport-wheel');
  steering.position.copy(V(.368,1.218,.481));steering.rotation.x=-.39;
  for(const side of[-1,1])for(const z of[.08,-.89]){
    const seat=mesh(new THREE.SphereGeometry(1,12,8),cabin,chassis,'g45-visible-seat-back');seat.position.copy(V(side*.365,1.128,z));seat.scale.set(.222,.262,.099);seat.rotation.x=-.10;
    const head=mesh(new THREE.SphereGeometry(1,10,6),cabin,chassis,'g45-visible-head-rest');head.scale.set(.122,.092,.065);head.position.copy(V(side*.365,1.407,z-.034));
  }
  box(1.40,.021,3.81,dark,0,.244,-.065,'g45-closed-underbody');
  for(const front of[true,false])for(const side of[-1,1]){
    const gear=BMW_X3_RUNNING_GEAR,r=front?gear.frontRadius:gear.rearRadius,w=front?gear.frontWidth:gear.rearWidth,track=front?gear.frontTrack:gear.rearTrack;
    const pivot=new THREE.Group();pivot.name=`${front?'front':'rear'}-${side<0?'left':'right'}-steer`;pivot.position.set(side*track/2,r,front?gear.frontZ:gear.rearZ);group.add(pivot);
    const spin=new THREE.Group();spin.name='wheel-spin';pivot.add(spin);wheels.push({pivot,spin,front,radius:r,angle:0});
    const radial=mobile?40:72;
    const tyreVertices=[],tyreFaces=[];
    const section=[[-w*.48,.263],[-w*.515,r-.033],[-w*.46,r-.005],[-w*.30,r],[w*.30,r],[w*.46,r-.005],[w*.515,r-.033],[w*.48,.263]];
    for(let i=0;i<=radial;i++)for(const[x,radius]of section){const a=i/radial*Math.PI*2;tyreVertices.push(x,Math.sin(a)*radius,Math.cos(a)*radius);}
    for(let i=1;i<=radial;i++)for(let j=1;j<section.length;j++){const a=i*section.length+j,b=a-1,c=a-section.length,d=c-1;tyreFaces.push(a,b,c,b,d,c);}
    const tyreGeometry=new THREE.BufferGeometry();tyreGeometry.setAttribute('position',new THREE.Float32BufferAttribute(tyreVertices,3));tyreGeometry.setIndex(tyreFaces);tyreGeometry.computeVertexNormals();mesh(tyreGeometry,rubber,spin,'g45-255-285-low-profile-tyre');
    const barrel=mesh(new THREE.CylinderGeometry(gear.rimRadius-.009,gear.rimRadius-.009,w*.81,radial,1,true),alloy,spin,'g45-21-inch-rim-barrel');barrel.rotation.z=Math.PI/2;
    const inner=mesh(new THREE.CircleGeometry(gear.rimRadius-.006,radial),dark,spin,'g45-inner-wheel-dish');inner.rotation.y=side*Math.PI/2;inner.position.x=-side*w*.39;
    const outer=side*w*.482;
    const ring=mesh(new THREE.TorusGeometry(gear.rimRadius-.008,.008,6,radial),alloy,spin,'g45-forged-rim-lip');ring.rotation.y=Math.PI/2;ring.position.x=outer;
    const lip=mesh(new THREE.TorusGeometry(gear.rimRadius-.008,.0025,4,radial),machined,spin,'g45-diamond-cut-rim-edge');lip.rotation.y=Math.PI/2;lip.position.x=outer+side*.007;
    const disc=mesh(new THREE.CylinderGeometry(.222,.222,.015,radial,1),discMetal,pivot,'g45-brake-disc');disc.rotation.z=Math.PI/2;disc.position.x=side*w*.23;
    const brake=mesh(new THREE.TorusGeometry(.185,.036,6,9,1.02),caliper,pivot,'g45-fixed-red-brake-caliper');
    brake.rotation.y=side*Math.PI/2;brake.rotation.z=side>0?.22:Math.PI-1.24;brake.position.x=side*w*.28;brake.scale.z=.72;
    for(let i=0;i<5;i++)for(const branch of[-1,1]){
      const a=i/5*Math.PI*2,innerA=a+branch*.021,outerA=a+branch*.17;
      const point=(radius,angle,tangential)=>[Math.sin(angle)*radius+Math.cos(angle)*tangential,Math.cos(angle)*radius-Math.sin(angle)*tangential];
      const shape=[point(.035,innerA,-.024),point(.189,outerA,-.023),point(.262,outerA,-.033),point(.262,outerA,.022),point(.046,innerA,.027)];
      const blade=[point(.059,innerA,branch*.004),point(.209,outerA,-.010),point(.257,outerA,-.015),point(.257,outerA,.013),point(.089,innerA,branch*.022)];
      const cast=(y,z)=>outer+side*(.004-.020*(1-smooth((Math.hypot(y,z)-.045)/.18)));
      const spoke=surfaceGeometry(shape,[],(y,z)=>[cast(y,z),y+baseY,z],.105,new THREE.Vector3(side,0,0));mesh(spoke,alloy,spin,'g45-1037m-split-spoke');
      const highlight=surfaceGeometry(blade,[],(y,z)=>[cast(y,z)+side*.004,y+baseY,z],.087,new THREE.Vector3(side,0,0));mesh(highlight,machined,spin,'g45-machined-spoke-face');
    }
    const hub=mesh(new THREE.CylinderGeometry(.055,.055,.038,20,1),alloy,spin,'g45-wheel-center');hub.rotation.z=Math.PI/2;hub.position.x=outer;
    const badge=mesh(new THREE.CircleGeometry(.021,16),machined,spin,'g45-hub-medallion');badge.rotation.y=side*Math.PI/2;badge.position.x=outer+side*.021;
    for(let i=0;i<5;i++){const a=i/5*Math.PI*2;const bolt=mesh(new THREE.CylinderGeometry(.006,.006,.009,8,1),machined,spin,'g45-wheel-bolt');bolt.rotation.z=Math.PI/2;bolt.position.set(outer+side*.023,Math.sin(a)*.033,Math.cos(a)*.033);}
  }
  // A small original soft-contact mask is generated only for this selected car.
  const shadowWidth=BMW_X3_DIMENSIONS.width*1.28,shadowLength=BMW_X3_DIMENSIONS.length*1.13,data=new Uint8Array(64*128*4);
  for(let y=0;y<128;y++)for(let x=0;x<64;x++){
    const px=(x/63-.5)*shadowWidth,pz=(.5-y/127)*shadowLength,index=(y*64+x)*4;
    let darkness=.65*Math.exp(-((px/(BMW_X3_DIMENSIONS.width*.44))**4+(pz/(BMW_X3_DIMENSIONS.length*.46))**4)*1.5);
    for(const front of[true,false])for(const side of[-1,1]){
      const gear=BMW_X3_RUNNING_GEAR,z=front?gear.frontZ:gear.rearZ,width=front?gear.frontWidth:gear.rearWidth,radius=front?gear.frontRadius:gear.rearRadius,wheelX=side*(front?gear.frontTrack:gear.rearTrack)/2;
      const contact=.83*Math.exp(-(((px-wheelX)/(width*.70))**2+((pz-z)/(radius*.46))**2)*1.7);darkness=1-(1-darkness)*(1-contact);
    }
    data[index+3]=Math.round(darkness*clamp(Math.min(x,63-x,y,127-y)/3,0,1)*255);
  }
  const contactTexture=new THREE.DataTexture(data,64,128);contactTexture.needsUpdate=true;contactTexture.minFilter=contactTexture.magFilter=THREE.LinearFilter;resources.textures.add(contactTexture);
  const contactMaterial=material('contact-shadow',THREE.MeshBasicMaterial,{map:contactTexture,transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const contact=mesh(new THREE.PlaneGeometry(shadowWidth,shadowLength),contactMaterial,group,'contact-shadow');contact.rotation.x=-Math.PI/2;contact.position.y=.008;contact.renderOrder=1;contact.castShadow=false;contact.receiveShadow=false;
  // Batch fixed parts by material; the four steering/spin hierarchies remain
  // separate. The inspection option preserves semantic names for geometry QA.
  if(!inspectParts){
    for(const parent of[chassis,...wheels.flatMap(w=>[w.pivot,w.spin])]){
      const batches=new Map();for(const child of parent.children)if(child.isMesh){const key=child.material;const list=batches.get(key)||[];list.push(child);batches.set(key,list);}
      for(const[mat,list]of batches)if(list.length>1){
        const geometries=list.map(child=>{child.updateMatrix();const clone=child.geometry.clone().applyMatrix4(child.matrix);if(!mat.map)clone.deleteAttribute('uv');return clone;});
        const combined=mergeGeometries(geometries,false);for(const geometry of geometries)geometry.dispose();if(!combined)throw new Error('X3 static geometry batching failed');
        const replacement=mesh(combined,mat,parent,`${parent.name}-${mat.name}`);replacement.castShadow=list.some(node=>node.castShadow);
        for(const child of list){parent.remove(child);resources.geometries.delete(child.geometry);child.geometry.dispose();}
      }
    }
  }
  let triangles=0,meshCount=0;group.traverse(node=>{if(node.isMesh){triangles+=(node.geometry.index?.count||node.geometry.attributes.position.count)/3;meshCount++;}});
  group.userData.model={name:group.name,vehicle:'bmwX3',author:'APEX project',license:'Original procedural game artwork',source:'https://www.press.bmwgroup.com/usa/photo/compilation/T0443207EN_US/the-all-new-2025-bmw-x3',...BMW_X3_DIMENSIONS,wheelRadius:BMW_X3_RUNNING_GEAR.frontRadius,openTop:false,triangles,meshes:meshCount,signatures:['g45-independent-compound-body','rising-window-beltline','narrow-swept-d-pillars','three-bar-octagonal-kidneys','thick-opposed-L-tail-lenses','deep-trapezoid-tailgate-plate-well','1037m-21-inch-split-spoke-wheels']};
  let disposed=false,steer=0,pitch=0,roll=0;
  return{group,dimensions:BMW_X3_DIMENSIONS,
    setPaint(color){paint.color.set(color);const luminance=paint.color.r*.2126+paint.color.g*.7152+paint.color.b*.0722;paint.metalness=luminance>.42?.08:.16;paint.roughness=luminance>.42?.29:.27;},
    update(state={},dt=1/60){
      const step=clamp(Number.isFinite(dt)?dt:0,0,.1),value=x=>Number.isFinite(x)?x:0;
      const actual=Number.isFinite(state.steeringAngle)?state.steeringAngle:state.steerAngle,target=Number.isFinite(actual)?clamp(actual,-.55,.55):clamp(value(state.steering),-1,1)*.42;
      steer=THREE.MathUtils.damp(steer,target,13,step);const speed=value(state.speed)*(state.reverse?-1:1);
      for(const wheel of wheels){wheel.pivot.rotation.y=wheel.front?steer:0;wheel.angle=(wheel.angle-speed*step/wheel.radius)%(Math.PI*2);wheel.spin.rotation.x=wheel.angle;}
      pitch=THREE.MathUtils.damp(pitch,clamp(-value(state.longitudinalAccel)*.0035,-.045,.045),7,step);roll=THREE.MathUtils.damp(roll,clamp(value(state.lateralAccel)*.0045,-.052,.052),7,step);chassis.rotation.x=pitch;chassis.rotation.z=roll;
      redLED.emissiveIntensity=1.45+clamp(value(state.brake),0,1)*4.4;
    },
    dispose(){if(disposed)return;disposed=true;for(const geometry of resources.geometries)geometry.dispose();for(const mat of resources.materials)mat.dispose();for(const texture of resources.textures)texture.dispose();},
  };
}

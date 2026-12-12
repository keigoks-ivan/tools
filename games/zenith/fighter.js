import * as THREE from '../../game/lib/three.module.js';

// The panel map tiles in local metres. Black joints have a bright bevel on the sunward lip.
function plating() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d');
  let state = 872;
  const rnd = () => (state = Math.imul(state, 1664525) + 1013904223 >>> 0) / 4294967296;
  c.fillStyle = '#e6e6e6';
  c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 4; i++) {
    const x = i * 256;
    const dy = Math.round(rnd() * 210);
    for (let j = -1; j < 3; j++) {
      const y = dy + j * 342;
      const v = Math.floor(193 + rnd() * 55);
      c.fillStyle = `rgb(${v},${v},${v})`;
      c.fillRect(x, y, 256, 342);
      c.fillStyle = '#464e5a';
      c.fillRect(x, y, 256, 2);
      c.fillRect(x, y, 2, 342);
      c.fillStyle = '#ffffff';
      c.fillRect(x + 2, y + 2, 254, 2);
      c.fillRect(x + 2, y + 2, 2, 339);
      c.fillStyle = '#85878a';
      for (let n = 0; n < 4; n++) {
        c.fillRect(x + 11, y + 13 + 104 * n, 4, 4);
        c.fillRect(x + 242, y + 13 + 104 * n, 4, 4);
      }
      c.fillStyle = '#525966';
      c.fillRect(x + 24, y + 13, 24, 4);
      c.fillRect(x + 24, y + 18, 15, 2);
      // Recessed access ports, inspection strips and runoff from the seams.
      const wear=c.createLinearGradient(x,y,x+57,y);
      wear.addColorStop(0,'#111e3490');
      wear.addColorStop(.12,'#3445642b');
      wear.addColorStop(1,'#34456400');
      c.fillStyle=wear;
      c.fillRect(x+4,y,55,342);
      c.fillStyle='#333e4c';
      c.fillRect(x+68,y+9,94,6);
      c.fillRect(x+73,y+18,46,3);
      for(let k=0;k<6;k++) c.fillRect(x+178+8*k,y+10,4,12);
      c.strokeStyle='#68707b';
      c.lineWidth=2;
      c.beginPath();
      c.moveTo(x+196,y+342);
      c.lineTo(x+196,y+164);
      c.lineTo(x+216,y+142);
      c.lineTo(x+216,y+90);
      c.stroke();
      if (rnd() > .4) {
        c.strokeStyle = '#929499';
        c.lineWidth = 2;
        c.strokeRect(x + 40, y + 257, 70, 56);
        for (let n = 0; n < 4; n++) c.fillRect(x + 50, y + 266 + 10 * n, 50, 5);
      }
    }
  }
  for (let j = 0; j < 8100; j++) {
    c.fillStyle = rnd() < .5 ? '#00000010' : '#ffffff1c';
    c.fillRect(rnd() * 1024, rnd() * 1024, rnd() * 3, rnd() * 70);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// Share vertices across the skin so the normals follow the camber. Separate
// patches retain a hard edge at panel breaks, control surfaces and cooling ribs.
function surface(ship, material, escort) {
  const positions=[], colors=[], uv=[], indices=[];
  const c=new THREE.Color();
  function patch(tint, nu, nv, sample) {
    if(escort){
      nu=Math.ceil(nu/2);
      nv=Math.ceil(nv/2);
    }
    const offset=positions.length/3;
    c.setHex(tint);
    for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++) {
      const [x,y,z,u=x,v=z,ao=1]=sample(i/nu,j/nv);
      positions.push(x,y,z);
      uv.push(u*.36,v*.36);
      colors.push(c.r*ao,c.g*ao,c.b*ao);
      if(i && j) {
        const d=offset+j*(nu+1)+i, a=d-nu-2;
        indices.push(a,a+1,d,a,d,d-1);
      }
    }
  }
  function finish(){
    const g=new THREE.BufferGeometry();
    g.setIndex(indices);
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    ship.add(new THREE.Mesh(g,material));
  }
  return {patch,finish};
}

// The bright horizon and the sun move across curved metal and smoked glass
// as the aircraft banks. Evaluate them in world space for all the escorts.
function finish(map, canopy=false) {
  const material=new THREE.MeshPhongMaterial({
    vertexColors:true,side:THREE.DoubleSide,map,bumpMap:map,bumpScale:.006,
    specular:canopy?0xffdfae:0x4d515d,shininess:canopy?154:83
  });
  material.customProgramCacheKey=()=>canopy?'canopy':'titanium';
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 V = normalize(vViewPosition);
      vec3 R = inverseTransformDirection(reflect(-V,normal),viewMatrix);
      float grazing = pow(1.-max(0.,dot(normal,V)),3.);
      float line = R.y+.26+.09*R.x;
      float star = max(0., dot(R,normalize(vec3(.14,.28,-1.))));
      vec3 sky = mix(vec3(.095,.19,.37),vec3(.016,.031,.076),smoothstep(-.42,.3,line));
      sky += vec3(.32,.59,1.)*exp(-abs(line)*12.);
      sky += vec3(1.,.78,.49)*(1.45*pow(star,24.)+2.7*pow(star,247.));
      ${canopy?`
        outgoingLight = outgoingLight*.47 + sky*vec3(1.,.59,.21)*(.78+.98*grazing);
        outgoingLight += vec3(.62,.78,1.)*grazing;
      `:`
        float coat = .085+.255*diffuseColor.r;
        float paint = smoothstep(.12,.45,diffuseColor.r-diffuseColor.g);
        sky *= mix(vec3(1.),vec3(.73,.22,.19),paint);
        outgoingLight = outgoingLight*(.80+.48*paint) + sky*(coat+grazing*.41);
        outgoingLight += vec3(.37,.62,1.)*grazing*.115;
      `}
      #include <opaque_fragment>`);
  };
  return material;
}

const black=0x0c111d, hullBlue=0x1c273c, iron=0x3c4b61, titanium=0x8195ad, silver=0xd8ecff;
const gold=0xffba62, cyan=0x54f5ff, blue=0x147cfa;
const mix=THREE.MathUtils.lerp, smooth=THREE.MathUtils.smoothstep;
const {sin,cos,PI}=Math;
const tau=2*PI;
const driveX=1.54, driveY=-.086, exitZ=3.82;

// Loft a fairing along its spine. A rounded diamond section picks up a
// moving highlight down each chine without faceting the underlying surface.
function fairing(hull,profile,shape=1) {
  const power=t=>Math.sign(t)*Math.abs(t)**shape;
  return (tint,start=0,end=1,left=-PI,right=PI,rise=0,mat=hull,rows=20,cols=32)=>{
    mat.patch(tint,cols,rows,(i,j)=>{
      const t=mix(start,end,j);
      const [x,y,z,width,height]=profile(t);
      const u=mix(typeof left==='function'?left(t):left,typeof right==='function'?right(t):right,i);
      return [x+(width+rise)*power(sin(u)),y+(height+rise)*power(cos(u)),z,
              u*.75,z,.64+.36*smooth(cos(u),-.48,.92)];
    });
  };
}

// A spanwise airfoil. The same cambered face carries all the narrow strips
// of enamel, seams and lights, including the undersides seen during rolls.
function foil(hull,point,color,depth=1) {
  function ribbon(tint,a,b,left,right,h,mat=hull,n=16,m=4) {
    mat.patch(tint,n,m,(i,j)=>{
      const u=mix(a,b,i);
      const v=mix(typeof left==='function'?left(u):left,typeof right==='function'?right(u):right,j);
      const r=.018+.137*depth*(1-u)**1.18*Math.sqrt(Math.max(0,sin(v*PI)));
      return point(u,v,(r+Math.abs(h))*(h<0?-1:1));
    });
  }
  ribbon(color,0,1,0,1,0,hull,22,12);
  ribbon(hullBlue,0,1,0,1,-.001,hull,18,8);
  for(const v of [0,1]) hull.patch(v?iron:titanium,22,1,(u,i)=>point(u,v,mix(-.019,.018,i)));
  hull.patch(iron,1,6,(i,v)=>point(1,v,mix(-.019,.018,i)));
  return ribbon;
}

// Central keel, flush canopy with a dark surround, and an exposed cooling spine.
function fuselage(hull,glass,light,paint) {
  const body=fairing(hull,t=>{
    const q=sin(t*PI);
    return [0,.035-.23*(1-t)**2,-8.12+11.64*t,
            .026+q**.9*(.6+1.12*t),.02+q**.84*(.38+.52*t)];
  },1.32);
  body(hullBlue,0,1,-PI,PI,0,hull,36,40);
  body(iron,.02,.85,-.84,.84,.012);
  body(black,.16,.91,-.51,.51,.025);
  body(paint,.032,.346,-.27,.27,.034,hull,12,10);
  for(const s of [-1,1]){
    body(titanium,.043,.45,s*1.36,s*1.56,.021,hull,12,4);
    body(gold,.107,.411,s*.69,s*.736,.024,hull,12,2);
    body(cyan,.265,.397,s*1.13,s*1.23,.025,light,8,3);
    body(iron,.084,.889,s*1.87,s*2.92,.018,hull,29,14);
    body(paint,.065,.545,s*2.05,s*2.22,.03,hull,20,4);
    body(titanium,.112,.638,s*2.257,s*2.31,.028,hull,20,2);
    body(black,.339,.757,s*2.54,s*3.14,.029,hull,16,9);
    body(cyan,.363,.581,s*2.667,s*2.72,.052,light,11,3);
    const chine=foil(hull,(u,v,d)=>{
      const x=.18+1.51*u;
      return [s*x,.02+.082*u+d,mix(-6.82+4.19*u,-.17+u*.2,v),x,v*3];
    },iron,1.47);
    chine(titanium,0,1,.02,.10,.013);
    chine(paint,0,.975,.11,.205,.016);
    chine(hullBlue,.04,.98,.22,.91,.025);
    // Short forward blades set off the long lancet nose.
    const canard=foil(hull,(u,v,d)=>{
      const x=.61+2.72*u, z=mix(-4.58+3.29*u,-2.29+1.22*u,v);
      return [s*x,.01+.16*u-.11*v+d,z,x,z];
    },black,.64);
    canard(silver,.11,1,.018,.086,.018);
    canard(paint,.34,1,.116,u=>.31+.49*u,.027);
    canard(iron,.14,.88,.77,.95,.014);
    canard(cyan,.46,.85,.88,.94,.023,light,10,2);
    canard(paint,.14,1,.08,.39,-.022);
  }
  const canopy=fairing(hull,t=>[0,.148+.48*t,-5.49+5.23*t,.028+.643*sin(PI*t)**.94,.035+.67*sin(PI*t)**.82]);
  canopy(black,0,1,-1.85,1.85,.031,hull,28,28);
  canopy(0x9b410e,.044,.894,-1.39,1.39,.059,glass,32,32);
  for(const s of [-1,1]){
    canopy(gold,.085,.89,s*1.31,s*1.4,.069,hull,20,2);
    canopy(titanium,.064,.934,s*1.42,s*1.59,.054,hull,20,4);
  }
  canopy(black,.686,.709,-1.48,1.48,.075,hull,2,28);
  canopy(titanium,.699,.704,-1.45,1.45,.081,hull,1,28);

  const spine=fairing(hull,t=>[0,.651-.458*t*t,-1.28+4.72*t,
    .025+.62*(1-t**1.44),.018+.253*(1-t*t)+.104*sin(PI*t)]);
  spine(hullBlue,0,1,-1.99,1.99,0,hull,22,28);
  spine(black,.14,.813,-.90,.90,.012);
  for(let i=0;i<11;i++){
    const f=.17+.052*i;
    spine(i===10?gold:iron,f,f+.028,-.81,.81,.028,hull,2,10);
    spine(titanium,f,f+.006,-.8,.8,.031,hull,1,10);
  }
  for(const s of [-1,1]){
    spine(paint,.02,.96,s*.97,s*1.33,.026,hull,18,5);
    spine(cyan,.27,.837,s*.81,s*.89,.037,light,12,2);
  }
  spine(gold,.765,.938,-.61,.61,.02,hull,5,8);
}

// The outboard sections rotate around buried spars. The secondary blade
// sits below the main wing, leaving a visible slot between their tips.
function wing(hull,light,s,paint) {
  function point(u,v,d) {
    const x=4.63*u;
    const front=-2.34+5.78*u+.55*u*u;
    const rear=1.94+2.71*u-.45*sin(PI*u);
    const z=mix(front,rear,v);
    return [s*x,-.58*u+.46*u**4+.17*sin(PI*v)*(1-u)+d,z,x,z,.45+.55*smooth(u,.06,.28)];
  }
  const blade=foil(hull,point,hullBlue,1.58);
  blade(silver,0,.995,.012,.046,.015);
  blade(paint,.035,1,.054,u=>.093+.394*u,.029);
  blade(black,.039,.995,u=>.129+.39*u,.834,.02,hull,23,8);
  blade(iron,.132,.65,u=>.207+.37*u,.723,.032);
  blade(titanium,.174,.615,u=>.275+.345*u,u=>.303+.345*u,.042);
  blade(gold,.494,.934,u=>.124+.39*u,u=>.147+.39*u,.047);
  blade(paint,.663,1,.638,.938,.037);
  blade(iron,.61,.918,u=>.232+.34*u,.59,.043);
  blade(silver,.665,.953,.6,.628,.038);
  blade(silver,.686,.973,.927,.954,.042);
  blade(silver,.204,.65,.772,.815,.025);
  blade(black,.145,.648,.843,.962,.014);
  blade(cyan,.277,.629,.894,.937,.024,light,16,2);
  blade(paint,.1,1,.054,.31,-.017);
  blade(titanium,.08,1,.378,.433,-.023);
  for(let i=0;i<5;i++) {
    const u=.235+.048*i;
    blade(black,u,u+.021,.54,.696,.045,hull,2,5);
  }
  // Luminous edge, visible from the chase camera even at a shallow angle.
  light.patch(cyan,20,1,(i,j)=>{
    const p=point(.22+.408*i,1,.019-.039*j);
    p[2]+=.008;
    return p;
  });
  const split=foil(hull,(u,v,d)=>{
    const x=3.43*u, z=mix(1.24+3.04*u,3.23+1.58*u,v);
    return [s*x,-.07-.67*u+d,z,x,z];
  },iron,.87);
  split(black,0,.992,.052,.856,.019);
  split(titanium,.075,.976,.08,.238,.037);
  split(paint,.1,.982,u=>.85-.536*u,.935,.045);
  split(cyan,.272,.929,.873,.93,.054,light,16,2);
  split(paint,.2,.962,.305,.602,-.016);
  for(let i=0;i<4;i++){
    const span=.242+i*.094;
    split(titanium,span,span+.037,.427,.68,.041,hull,2,3);
  }
  const edge=point(.982,.626,.061);
  light.patch(cyan,4,2,(i,j)=>point(.908+.082*i,.47+.227*j,.061));
  return new THREE.Vector3(...edge.slice(0,3));
}

// Each stabiliser is formed from two tapered swept planes. A bright inlay
// outlines the slot where the smaller trailing blade separates from the fin.
function tail(hull,light,s,paint) {
  const main=foil(hull,(u,v,d)=>{
    const x=1.91+1.64*u+.119*v;
    const y=.14+2.19*u;
    const z=mix(-.67+4.43*u,2.96+.96*u,v);
    return [s*(x-d*.85),y+d*.53,z,y,z,.57+.43*smooth(u,0,.4)];
  },hullBlue,.84);
  for(const side of [-1,1]){
    main(iron,.038,.93,.025,.728,.015*side);
    main(black,.078,.971,.187,.696,.026*side);
    main(paint,.222,1,.014,u=>.076+.575*u,.041*side);
    main(silver,.062,.985,.04,.088,.052*side);
    main(titanium,.068,.896,.749,.906,.02*side);
    main(paint,.414,.971,.819,.99,.031*side);
    main(cyan,.225,.702,.918,.965,.04*side,light,12,2);
    for(let j=0;j<3;j++){
      const a=.278+j*.072;
      main(j===2?gold:silver,a,a+.032,.432,.67,.036*side,hull,2,3);
    }
  }
  const aft=foil(hull,(u,v,d)=>{
    const z=mix(2.18+2.33*u,3.4+1.18*u,v);
    return [s*(1.993+1.008*u-d*.8),.046+1.18*u+d*.57,z,u,z];
  },black,.6);
  aft(titanium,.096,.953,.061,.41,.024);
  aft(paint,.42,.977,.435,.90,.033);
  aft(cyan,.093,.838,.811,.938,.037,light,12,2);
}

function drive(hull,light,s,paint,escort){
  const shell=fairing(hull,t=>{
    const width=.027+.912*(1-(1-t)**3)+.09*sin(t*PI);
    return [s*(.765+.775*smooth(t,.02,.69)),driveY+.089*sin(t*PI),
      -3.845+6.966*t,width,width*(.79-.188*t)];
  },.83);
  shell(black,0,1,-PI,PI,0,hull,26,40);
  shell(iron,.075,.923,-1.27,1.27,.015,hull,24,28);
  shell(hullBlue,.116,.912,-.84,.84,.027,hull,24,20);
  shell(black,.273,.867,-.389,.389,.042,hull,16,12);
  shell(paint,.097,.415,-.19,.19,.054,hull,12,6);
  for(const side of [-1,1]){
    const a=side*.441;
    shell(iron,.119,.839,side*1.74,side*2.525,.016,hull,20,11);
    shell(paint,.234,.801,side*1.867,side*2.108,.027,hull,18,6);
    shell(titanium,.41,.833,side*2.24,side*2.322,.029,hull,10,2);
    shell(cyan,.34,.55,side*2.536,side*2.616,.028,light,10,2);
    shell(titanium,.164,.77,a,a*1.17,.048,hull,16,2);
    shell(paint,.16,.896,side*.89,side*1.138,.038,hull,22,5);
    shell(silver,.382,.689,side*1.196,side*1.228,.039,hull,11,2);
    shell(cyan,.315,.589,side*.63,side*.683,.053,light,10,2);
  }
  for(let j=0;j<9;j++){
    const f=.465+.043*j;
    if(!escort){
      shell(iron,f,f+.026,2.739,3.55,.045,hull,2,8);
      shell(titanium,f,f+.004,2.739,3.55,.048,hull,1,8);
    }
    shell(iron,f,f+.028,-.35,.35,.066,hull,1,8);
    shell(j===0?gold:titanium,f,f+.007,-.35,.35,.071,hull,1,8);
  }
  shell(black,.85,.994,-PI,PI,.043,hull,4);
  shell(titanium,.86,.875,-PI,PI,.048,hull,2);
  shell(paint,.889,.918,-PI,PI,.048,hull,2);

  // Raked, nested apertures. The outer lip remains visible under acceleration.
  const profile=(u,r,z)=>{
    const sn=sin(u*tau), cs=cos(u*tau);
    const x=Math.sign(sn)*Math.abs(sn)**.81;
    const y=Math.sign(cs)*Math.abs(cs)**.782;
    return [s*(driveX+r*x),driveY+r*(y*.451+x*.144),z+.13*x,u*3,z];
  };
  function ring(mat,tint,r1,z1,r2,z2,segments=1) {
    for(let n=0;n<segments;n++) mat.patch(tint,segments===1?48:3,1,(i,j)=>{
      const u=(n+i*(segments===1?1:.88))/segments;
      return profile(u,mix(r1,r2,j),mix(z1,z2,j));
    });
  }
  ring(hull,black,.955,2.853,.93,exitZ);
  ring(hull,iron,.934,2.944,1.041,3.264);
  ring(hull,titanium,1.043,3.235,1.044,3.27);
  ring(light,blue,.963,3.251,.942,3.39);
  ring(light,cyan,.964,3.31,.959,3.355);
  ring(hull,hullBlue,1.047,3.383,.932,exitZ,escort?12:24);
  ring(hull,titanium,1.053,3.376,1.044,3.46,escort?12:24);
  ring(hull,iron,.964,3.718,.939,exitZ,escort?12:24);
  ring(hull,silver,.939,exitZ,.881,exitZ+.01);
  ring(hull,black,.881,exitZ+.01,.775,exitZ-.056);
  ring(light,blue,.8,exitZ-.042,.611,exitZ+.004);
  ring(hull,black,.763,exitZ-.009,0,exitZ+.036);
  // Emit light through two separate vents with a dark divider between them.
  for(const side of [-1,1]){
    function vent(material,tint,span,lo,hi,depth){
      material.patch(tint,24,2,(i,j)=>{
        const a=(2*i-1)*span;
        const width=Math.pow(1-Math.abs(2*i-1)**2.6,.61);
        const y=lo+(hi-lo)*j;
        return [s*(driveX+a),driveY+.147*a+side*(.028+y*width),exitZ+.13*a+depth,a,y];
      });
    }
    vent(light,blue,.779,.006,.253,.062);
    vent(light,cyan,.714,.025,.226,.067);
    vent(light,0xebffff,.647,.059,.191,.072);
    vent(hull,titanium,.736,.256,.282,.069);
  }
  hull.patch(black,16,1,(i,j)=>{
    const a=(2*i-1)*.83;
    return [s*(driveX+a),driveY+.147*a+(j-.5)*.124,exitZ+.13*a+.091,a,j];
  });

  // The ventral keels and the shoulder where the wing pivots meet.
  const fair=foil(hull,(u,v,d)=>{
    const x=.91+1.67*u,z=mix(-3.48+2.5*u,2.453-.77*u,v);
    return [s*x,.025-.162*u+d,z,x,z];
  },hullBlue,1.65);
  fair(titanium,.02,1,.034,.11,.025);
  fair(paint,.31,1,.14,.26,.033);
  const keel=foil(hull,(u,v,d)=>{
    const z=mix(.42+3.55*u,2.71+1.32*u,v);
    return [s*(1.88+.971*u+d*.74),-.18-.72*u+d*.77,z,u,z];
  },black,.8);
  keel(iron,.05,.958,.09,.571,.021);
  keel(paint,.25,.99,.19,.32,.038);
  keel(cyan,.39,.93,.816,.917,.029,light);
}

// Recessed aft power cell, framed by two interlocking chevrons.
function core(hull,light,paint){
  for(const s of [-1,1]){
    const casing=foil(hull,(u,v,d)=>{
      const x=.76*u;
      return [s*x,.602-.262*u-.67*v+d,mix(1.09,4.075-u*.69,v),x,v*3];
    },black,.95);
    casing(iron,.035,.896,.05,.936,.022);
    casing(titanium,.091,.231,.073,.94,.037);
    casing(paint,.279,.724,.35,.814,.028);
    casing(black,.351,.56,.056,.737,.041);
    for(const side of [-1,1]){
      const rib=(tint,x1,x2,y1,y2,z,mat=hull)=>mat.patch(tint,8,1,(u,v)=>{
        const x=mix(x1,x2,u);
        return [s*x,-.058+side*(1-x/.84)*mix(y1,y2,v),z-.907*x,x,v];
      });
      rib(black,0,.84,0,.536,4.089);
      rib(iron,0,.824,.34,.493,4.099);
      rib(gold,0,.536,.345,.403,4.116);
      rib(black,0,.62,0,.334,4.109);
      rib(0xff1830,0,.561,.211,.285,4.114,light);
      rib(0xffc070,0,.21,0,.098,4.118,light);
    }
  }
}

export function createFighter(leader) {
  const ship=new THREE.Group();
  ship.name=leader?'Escort':'Night Falcon 07';
  const paint=leader?0x84a5cd:0xff2636;
  const alloy=leader?.children[0].material??finish(plating());
  const lamps=leader?.children[2].material??new THREE.MeshBasicMaterial({
    vertexColors:true,side:THREE.DoubleSide
  });
  const hull=surface(ship,alloy,leader);
  const glass=surface(ship,leader?.children[1].material??finish(null,true),leader);
  const light=surface(ship,lamps,leader);
  fuselage(hull,glass,light,paint);
  core(hull,light,paint);
  for(const side of [-1,1]){
    drive(hull,light,side,paint,leader);
    tail(hull,light,side,paint);
  }
  hull.finish();
  glass.finish();
  light.finish();

  const wakes=ship.userData.wakes=[];
  const spars=[1,-1].map(s=>{
    const pivot=new THREE.Group();
    pivot.position.set(s*1.521,-.07,.04);
    const skin=surface(pivot,alloy,leader), edge=surface(pivot,lamps,leader);
    const tip=wing(skin,edge,s,paint);
    skin.finish();
    edge.finish();
    ship.add(pivot);
    const end=new THREE.Vector3();
    wakes.push(new THREE.Vector3(s*driveX,driveY,exitZ+.136),end);
    return {pivot,s,tip,end};
  });
  const jets=addExhaust(ship);
  ship.userData.update=(time,boost=0,salvo=0,fold=boost)=>{
    const sweep=smooth(fold,0,1);
    for(const {pivot,s,tip,end} of spars){
      pivot.rotation.set(0,s*(-.326*sweep+.109*salvo),s*(.127*sweep+.125*salvo),'YZX');
      end.copy(tip).applyQuaternion(pivot.quaternion).add(pivot.position);
    }
    jets(time,boost);
  };
  ship.userData.update(0);
  return ship;
}

// Billboard hot cores sit inside tapered transparent plumes. Depth testing keeps them behind the hull.
function addExhaust(ship) {
  const shared = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const data = new Uint8Array(128 * 128 * 4);
  for (let i = 0; i < data.length; i += 4) {
    const x = (i/4 % 128 - 63.5)/63.5, y = (Math.floor(i/512)-63.5)/63.5;
    const d = Math.hypot(x,y);
    data[i] = 74;
    data[i+1] = 162;
    data[i+2] = 255;
    data[i+3] = 255 * Math.pow(Math.max(0,1-d),3);
  }
  const texture = new THREE.DataTexture(data,128,128);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const halo = new THREE.SpriteMaterial({ ...shared, map: texture });
  const jet = new THREE.ShaderMaterial({
    ...shared, uniforms: { power: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float power;
      void main() {
        float falloff = pow(1.-vUv.y,2.4);
        float cells = .75+.25*cos(vUv.y*36.);
        vec3 color = mix(vec3(.12,.43,1.),vec3(.73,.94,1.),falloff);
        gl_FragColor = vec4(color,falloff*cells*(.29+.51*power));
      }`
  });
  const cone = new THREE.CylinderGeometry(.08,.44,1,32,1,true);
  cone.translate(0,.5,0);
  cone.rotateX(Math.PI/2);
  const engines = [-1,1].map(s => {
    const glow = new THREE.Sprite(halo);
    glow.position.set(s*driveX,driveY,exitZ+.142);
    const plume = new THREE.Mesh(cone,jet);
    plume.position.set(s*driveX,driveY,exitZ+.104);
    plume.scale.set(1.31,.38,1);
    plume.rotation.z=s*.147;
    ship.add(glow,plume);
    return { glow, plume };
  });
  return (time,boost)=>{
    jet.uniforms.power.value = boost;
    engines.forEach(({glow,plume},i) => {
      const wave = .055*Math.sin(time*52+i) + .04*Math.cos(time*39+i);
      glow.scale.set(2.96+boost+wave,1.29+boost+wave,1);
      plume.scale.z = (.59 + 3.75*boost)*(1 + wave);
    });
  };
}

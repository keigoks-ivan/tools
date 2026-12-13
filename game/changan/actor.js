import { sampleGait, sampleIdle } from './mocap.js';
import { sampleMove } from './movement.js';
import { createMoonMotion } from './moon-motion.js';

// Millimetre patterns in the bind pose, converted to metres for the scene.
// Each costume shares its buffers across wearers, but never its skeleton.
const wardrobe = new WeakMap();
const { sin, cos, PI, abs, exp, sqrt, min, max } = Math;
const tau = PI * 2, clamp = n => max(0, min(1, n));
const mix = (a,b,t) => a + (b-a)*t;
const ease = t => { t = clamp(t); return t*t*(3-2*t); };
const bell = (n,r) => exp(-((n/r)**2));
const sides = [-1,1];

function tailor(T, mats, hero) {
  const cloth = hero ? 0x456574 : 0x783524;
  const trim = hero ? 0x192e35 : 0x492c24;
  const leather = hero ? 0x703d28 : 0x463327;
  const skin = hero ? 0xb97c58 : 0x986044;
  const hair = 0x201c19;
  const cap = hero ? 0x25262c : 0x29201e, brass = 0xab7b44;
  const boots = 0x31241f, lining = 0xede0c6, bands = hero ? 52 : 16;
  const fabrics = new Map(), palette = new Map();
  function material(kind) {
    const clothMap = kind==='silk' ? mats.cloth?.map : null;
    const m = new T.MeshStandardMaterial({
      map: kind==='face' ? mats.face : clothMap || null,
      vertexColors:true, roughness:kind==='copper' ? .36 : kind==='hide' ? .61 : .83,
      metalness:kind==='copper' ? .64 : 0,
      side: kind==='silk' ? T.DoubleSide : T.FrontSide,
    });
    m.name = 'Changan ' + kind;
    if (kind==='silk') {
      m.onBeforeCompile = shader => {
        shader.vertexShader = 'attribute float brocade; varying float jacquard;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\njacquard=brocade;');
        shader.fragmentShader = 'varying float jacquard;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
          #ifdef USE_MAP
            float grain = texture2D(map, vMapUv * 2.45).g;
            diffuseColor.rgb *= .71 + grain * .61;
            if(jacquard>.5) {
              vec2 stepUv = vMapUv * vec2(4., 3.9);
              stepUv.x += .5*mod(floor(stepUv.y),2.);
              vec2 p = fract(stepUv)-.5;
              float r = length(p), a = atan(p.y,p.x);
              float bead = smoothstep(.972,.999,cos(28.*a))*(1.-smoothstep(.018,.037,abs(r-.37)));
              float loop = 1.-smoothstep(.006,.018,abs(abs(r-.37)-.044));
              float petal = .16+.115*cos(8.*a);
              float flower = 1.-smoothstep(.008,.019,abs(r-petal));
              float fade = 1.-smoothstep(.012,.052,fwidth(r));
              diffuseColor.rgb *= 1.-fade*.12*(flower+loop);
              diffuseColor.rgb += fade*vec3(.021,.019,.014)*(bead+.33*flower);
            }
          #endif
        `);
      };
      m.customProgramCacheKey = ()=>'traveller-silk';
    }
    if (kind==='face') {
      m.onBeforeCompile = shader => {
        shader.vertexShader = 'varying vec3 skull;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nskull=position;');
        shader.fragmentShader = 'varying vec3 skull;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          float fade = 1.-smoothstep(.006,.063,skull.z);
          vec3 cheek = vec3(.455,.188,.101);
          diffuseColor.rgb = mix(diffuseColor.rgb,cheek,fade);
          ${hero ? '' : `
            vec2 q = vec2(abs(skull.x),skull.y-1.577)*1000.;
            float beard = 1.-smoothstep(-31.,-22.,q.y+q.x*.12);
            float lip = 1.-smoothstep(1.,6.,abs(q.y+.016*q.x*q.x));
            float moustache = lip*smoothstep(.4,4.,q.x)*(1.-smoothstep(23.,31.,q.x));
            float tone = .76+.16*sin(q.x*1.97+.3*q.y);
            diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.021,.015,.013),max(moustache,beard)*tone*(1.-fade));
          `}
        `).replace('#include <opaque_fragment>', `
          outgoingLight = mix(outgoingLight,diffuseColor.rgb,.265);
          #include <opaque_fragment>
        `);
      };
      m.customProgramCacheKey = ()=>hero ? 'traveller-head' : 'pursuer-head';
    }
    return m;
  }
  let sleeves=false;
  function batch(kind) {
    if (!hero && kind==='hide') kind='silk';
    const key=sleeves ? kind+'-sleeves' : kind;
    if (!fabrics.has(key)) fabrics.set(key,{
      sleeves,
      material:material(kind), p:[], c:[], uv:[], triangles:[], joints:[], weights:[], motif:[],
    });
    return fabrics.get(key);
  }
  function vertex(b, bind, color, x,y,z, gain=1,u=0,v=0) {
    b.p.push(x*.001,y*.001,z*.001);
    if (!palette.has(color)) palette.set(color,new T.Color(color));
    const c = palette.get(color);
    b.c.push(c.r*gain,c.g*gain,c.b*gain);
    b.uv.push(u,v);
    b.motif.push(color===cloth && hero ? 1 : 0);
    const bones = typeof bind==='function' ? bind(x,y,z) : bind;
    if (Array.isArray(bones)) {
      const [j,k,a,l=0,q=0,m=0,r=0] = bones;
      b.joints.push(j,k,l,m);
      b.weights.push(1-a-q-r,a,q,r);
    } else {
      b.joints.push(bones,0,0,0);
      b.weights.push(1,0,0,0);
    }
  }
  function quad(b, p, step) {
    b.triangles.push(p,p+1,p+step, p+step,p+1,p+step+1);
  }
  // Rings run upwards, looking down the positive Z axis at angle zero.
  function pattern(kind, bind, color, rows, segments=bands, sculpt=null) {
    const b = batch(kind);
    for (let j=0; j<rows.length; j++) {
      const [y,rx,rz,cz=0,cx=0,shade=1] = rows[j];
      for (let i=0; i<=segments; i++) {
        const a = i/segments*tau-PI, s=sin(a), c=cos(a);
        const v = {x:cx+rx*s,y,z:cz+rz*c, shade, color, u:i/segments, v:y*.001};
        if (sculpt) sculpt(v,a,s,c,j);
        const p = b.p.length/3;
        vertex(b,bind,v.color,v.x,v.y,v.z,v.shade,v.u,v.v);
        if (i<segments && j<rows.length-1) quad(b,p,segments+1);
      }
    }
  }
  function part(kind, bind, color, g) {
    const b = batch(kind), offset = b.p.length/3, {position:p,uv} = g.attributes;
    for (let i=0; i<p.count; i++) vertex(b,bind,color,p.getX(i),p.getY(i),p.getZ(i),1,uv?.getX(i),uv?.getY(i));
    for (let i=0; i<(g.index?.count || p.count); i++) b.triangles.push(offset+(g.index?.getX(i) ?? i));
    g.dispose();
  }
  function round(kind,bind,color,x,y,z,w,h,d,tilt=0) {
    const small = max(w,h,d)<11;
    const g = new T.SphereGeometry(1,hero ? (small ? 8 : 16) : 8,hero && !small ? 10 : 5);
    part(kind,bind,color,g.scale(w,h,d).rotateZ(tilt).translate(x,y,z));
  }
  function cord(kind,bind,color,pts,r,closed=false) {
    const curve = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)),closed);
    part(kind,bind,color,new T.TubeGeometry(curve,hero && pts.length<24 ? pts.length*2 : pts.length,r,hero ? 5 : 3,closed));
  }
  const ring = (y,x,z) => Array.from({length:20},(_,i)=>[sin(tau*i/20)*x,y,cos(tau*i/20)*z]);
  const torso = (x,y) => [0,1,ease((y-1030)/130)];
  const neck = (x,y) => [1,2,ease((y-1496)/80)];
  const sleeve = side => (x,y) => {
    const arm = side<0 ? 3 : 5;
    return y>1270 ? [1,arm,ease((abs(x)-101+(1450-y)*.42)/93)] : [arm,arm+1,ease((1180-y)/102)];
  };
  // A separate front and back drape keep the long hem over the leading
  // and trailing legs as their order reverses during a stride.
  function hem(x,y,z) {
    const rear=ease(-z/82);
    const k=ease((965-27*rear-y)/(204+20*rear));
    const edge=.72*ease((abs(x)-53)/135);
    const alpha=ease((z+105)/210);
    const drape=k*(1-edge);
    return [0,13,drape*alpha,14,drape*(1-alpha),x<0 ? 27:28,k*edge];
  }
  const folds = (v,a,s,c) => {
    const y = v.y, k = ease((1050-y)/330);
    const pleat = sin(13*a+sin(7*a)*.96+y*.005)+.56*cos(21*a-y*.006)+.4*sin(32*a);
    const drape = (hero ? pleat : sin(a*6))*k;
    v.x += s*drape*8;
    v.z += c*drape*11;
    v.y += k*(5*sin(a*7)+8*s+3*sin(a*4));
    v.shade *= 1+.138*drape-.207*k*ease((560-y)/200)-.13*bell(abs(s)-1,.16);
  };
  const chest = [
    [994,139,104,1,0,.67],[1040,141,107,1,0,.6],[1071,141,108,0,0,.5],
    [1084,160,121,0,0,.73],[1097,164,128,0,0,.9],[1118,156,119,0,0,.95],[1175,155,118],
    [1260,174,129,3],[1340,192,133,6],[1404,210,118,2],[1443,206,102,-3],
    [1460,182,94,-6],[1472,150,86,-7],[1485,102,75,-6],[1494,74,59,-4],
  ];
  const dense = [];
  for (let i=0;i<chest.length-1;i++) {
    const row=chest[i], next=chest[i+1];
    const n=hero ? Math.ceil((next[0]-row[0])/8) : 1;
    for(let j=0;j<n;j++) dense.push([0,1,2,3,4,5].map(k=>mix(row[k]??+(k===5),next[k]??+(k===5),j/n)));
  }
  dense.push(chest.at(-1));
  pattern('silk',torso,cloth,dense,bands,(v,a,s,c)=>{
    const y=v.y, k = bell(y-1120,105), seam = bell(y-1400,93)*s*s;
    const pleat = sin(a*13+sin(a*4)+y*.016)+.5*sin(a*20-y*.012);
    const diagonal = sin(.071*y+8*s+4*c+4*s*s)*bell(y-1136,108);
    const wrinkle = (k*6+1.7)*pleat + diagonal*5.3 + 6.2*seam*sin(y*.073-5*c+3*s);
    const cut = ease((y-1390)/105);
    v.x+=s*wrinkle;
    v.z+=c*wrinkle;
    v.y-=cut*(23*abs(s)+18*max(0,c));
    v.shade *= (1+.073*pleat+.072*diagonal)*(1-.17*cut-.32*bell(abs(s)-1,.127)-.19*bell(y-1075,35));
  });
  const hemY = hero ? 421 : 449;
  const skirt = [
    [hemY,198,157,0,0,.8],[hemY+8,199,159],[hemY+18,198,158],
    [hemY+47,196,159],[570,192,155],[685,189,151],[741,185,144],[857,177,141],
    [924,171,130],[972,159,118,0,0,.85],[1003,150,112,0,0,.71],[1044,145,108,0,0,.57],
  ];
  pattern('silk',hem,cloth,skirt,bands,folds);
  if (hero) {
    pattern('silk',hem,trim,[[hemY-3,200,159],[hemY+5,202,162],[hemY+40,201,162]],bands,folds);
    for (const h of [8,32,49]) pattern('silk',hem,0xbe975f,[[hemY+h,204,165],[hemY+h+3,204,165]],bands,folds);
    cord('silk',torso,0x344752,[[0,1494,-71],[0,1464,-102],[0,1423,-116],[0,1372,-130],[0,1340,-129],[0,1260,-126],[0,1160,-119],[0,1092,-122]],1.7);
  }
  pattern('skin',neck,skin,[[1444,70,60,-3,0,.45],[1504,58,61,-5,0,.49],[1539,56,64,-10,0,.37],[1577,59,67,-13,0,.52],[1620,61,72,-12,0,.46]],hero ? 32 : 16);
  for (const [y,r,h,color] of [[1463,116,38,trim],[1497,88,11,lining]]) {
    pattern('silk',torso,color,[[y,r,r*.82,-5],[y+h-5,r*.83,r*.72,-4],[y+h,r*.77,r*.69,-4],[y+h,57,58,-4]],hero?38:20,(v,a,s,c)=>{
      v.y-=max(0,c)*22+abs(s)*8;
    });
  }
  if (hero) {
    for(const y of [1473,1493]) {
      const r = 119-(y-1463)*.58, d=97-(y-1463)*.345;
      pattern('silk',1,0xb88d55,[[y,r,d,-4],[y+2.5,r-1,d-1,-4]],38,(v,a,s,c)=>{
        v.y-=max(0,c)*22+abs(s)*8;
      });
    }
    cord('silk',1,trim,[[6,1462,84],[-48,1447,100],[-115,1428,95],[-149,1394,90],[-171,1339,73]],3);
    cord('silk',1,0x768e94,[[16,1471,70],[-48,1447,95],[-116,1419,97],[-150,1387,85]],1.7);
    round('hide',1,leather,-49,1453,95,6,6,4);
  }

  for (const side of sides) {
    // Keep the player's cuffs and hands separate from the cinematic costume.
    sleeves=hero;
    const arm = sleeve(side);
    const lower = side<0 ? 4 : 6;
    const thigh = side<0 ? 7 : 10;
    const leg = (x,y) => y<185 ? [thigh+1,thigh+2,ease((150-y)/80)] : [thigh,thigh+1,ease((566-y)/135)];
    const X = n => side*n;
    const arms = [
      [871,35,38,33,X(251),.6],[889,41,43,30,X(253)],
      [927,45,46,21,X(255)],[955,56,59,13,X(254)],[995,54,60,11,X(254)],
      [1040,56,61,2,X(252)],[1105,58,63,-8,X(248)],[1133,71,72,-11,X(245)],
      [1156,65,69,-10,X(242)],[1222,71,75,-9,X(233)],
      [1303,70,78,-1,X(216)],[1383,75,85,-1,X(196)],
      [1412,69,79,0,X(188)],[1438,49,64,-2,X(168)],[1447,25,41,-3,X(158)],[1450,0,0,-4,X(142)],
    ];
    const sleeveRows = [];
    for (let j=0;j<arms.length-1;j++) {
      const n=hero ? 3 : 1;
      for(let i=0;i<n;i++) sleeveRows.push(arms[j].slice(0,5).map((v,k)=>mix(v,arms[j+1][k],i/n)));
    }
    sleeveRows.push(arms.at(-1));
    pattern('silk',arm,cloth,sleeveRows,hero ? 32 : 10,(v,a,s,c)=>{
      const fold = 2.4*sin(a*6+v.y*.024)+8*bell(v.y-1104,127)*sin(v.y*.106+2*c+3*s)+4*bell(v.y-1370,81)*sin(v.y*.088+6*c);
      v.x += s*fold; v.z += c*fold;
      v.shade *= 1+fold*.018-.32*max(0,-s*side);
    });
    pattern('silk',lower,trim,[[859,39,44,35,X(251)],[874,46,51,31,X(252)],[923,53,56,22,X(253)],[928,53,55,22,X(253)]],hero?24:8);
    if(hero) for(const [y,r,z] of [[869,48,33],[913,55,24],[922,56,22]]) {
      pattern('silk',lower,0xb9985f,[[y,r,r+2,z,X(252)],[y+3,r,r+2,z,X(252)]],26);
    }
    if (hero) pattern('silk',lower,lining,[[853,34,37,37,X(251)],[861,38,43,35,X(251)]],21);
    const wrist=side<0 ? 17:18, fingers=side<0 ? 19:21;
    const palm=(x,y)=>[lower,wrist,ease((878-y)/34)];
    pattern('skin',palm,skin,[
      [764,9,20,44,X(255)],[777,17,37,44,X(257)],[795,20,42,42,X(256)],
      [831,22,39,41,X(254)],[850,21,32,37,X(252)],[875,22,32,29,X(252)],
    ],hero ? 17 : 7);
    if (hero) {
      for (let i=0;i<4;i++) {
        const x=X(254), z=68-i*18, y=716+[5,0,4,14][i];
        const fingertip = [[y,3,3,z-3,x-X(9)],[y+6,7,7,z-2,x-X(7)],
          [y+17,7.5,7.5,z-1,x-X(2)],[745,8,8,z,x],[751,8,8,z,x],
          [763,8,8,z,x],[776,9,9,z,x],[790,10,9,z,x]];
        const joint=side<0 && i>=2 ? 25:fingers;
        const flex=(x,y)=>y>767 ? [wrist,joint,ease((791-y)/30)] :
          [joint,joint+1,ease((758-y)/20)];
        pattern('skin',flex,skin,fingertip,9);
      }
      const thumb=(x,y)=>[wrist,wrist+6,ease((827-y)/25)];
      cord('skin',thumb,skin,[[X(243),829,60],[X(237),808,76],[X(233),789,84],[X(228),767,80]],11);
      round('skin',thumb,skin,X(228),767,80,10,10,10);
    } else round('skin',wrist,skin,X(244),768,41,21,33,34);
    sleeves=false;
    const trousers = [[293,52,55,-4,X(92)],[361,58,61,0,X(92)],[383,62,66,0,X(92)],
      [422,59,60,6,X(92)],[497,57,60,2,X(92)],[581,55,61,3,X(92)],
      [656,50,51,1,X(92)],[729,41,42,0,X(87)],[789,17,18,0,X(83)],[820,0,0,0,X(76)]];
    pattern('silk',leg,0x3f352e,trousers,hero?24:8);
    const gaiter = [[54,44,52,-3,X(92)],[102,47,51,0,X(92)],[132,49,56,-2,X(92)],
      [146,47,52,-4,X(92)],[178,50,57,-6,X(92)],[238,57,63,-9,X(92)],
      [304,62,65,-4,X(92)],[341,60,68,-4,X(92)],[360,61,67,-4,X(92)]];
    pattern('hide',leg,boots,gaiter,hero ? 23 : 8,(v,a,s,c)=>{
      const fold = 4*sin(.109*v.y+4*c)*bell(v.y-117,72);
      v.x+=s*fold; v.z+=c*fold;
    });
    if (hero) {
      pattern('hide',leg,0x46332a,[[345,63,69,-4,X(92)],[367,65,72,-4,X(92)],[372,64,71,-4,X(92)]],20);
      cord('hide',leg,0x56433a,gaiter.map(([y,w,d,z,x])=>[x+X(.96*w),y,z-.3*d]),2);
    }
    const shoe = [[1,0,0,60,X(92)],[1,55,127,60,X(92)],[11,60,135,60,X(92)],[22,60,135,60,X(92)],
      [40,58,130,60,X(92)],[61,53,116,49,X(92)],[73,50,94,30,X(92)],
      [88,46,71,13,X(92)],[106,46,50,0,X(92)]];
    pattern('hide',thigh+2,boots,shoe,hero ? 24 : 9,(v,a,s,c,j)=>{
      if(j<3) v.color = 0x171516;
      v.y+=16*ease((v.z-120)/78);
    });
  }
  {
    pattern('hide',0,leather,[[1010,154,118],[1023,157,122],[1064,157,122],[1071,154,118]],hero?46:14);
    if (hero) {
      pattern('hide',0,0x502619,[[1022,157,122],[1026,161,126],[1057,161,126],[1061,157,122]],52);
      for(const y of [1015,1027,1056,1067]) cord('hide',0,0xc78756,ring(y,161,126),1.6,true);
      for(let i=0;i<6;i++) {
        const a = i*tau/6;
        const point = (x,y,z=0) => [(161+z)*sin(a)+x*cos(a),1042+y,(126+z)*cos(a)-x*sin(a)];
        cord('copper',0,brass,[[-17,-13],[0,-14],[17,-13],[18,0],[17,13],[0,14],[-17,13],[-18,0]].map(p=>point(...p,2)),3.2,true);
        if(i!==0) {
          part('hide',0,0x4e2d1e,new T.BoxGeometry(28,22,5).rotateY(a).translate(...point(0,0,2)));
          round('copper',0,brass,...point(0,0,7),4,4,4);
        } else cord('copper',0,brass,[point(-17,0,5),point(0,0,7),point(20,0,5)],2.8);
      }
      for (const x of [-147,-85]) {
        cord('hide',15,0x502b1d,[[x*.84,1064,-82],[x,1016,-108],[x,960,-159]],8);
        round('copper',15,brass,x,1007,-121,5,5,5);
      }
      const bag = [[804,16,26,-165,-121],[816,57,30,-165,-121],[841,79,37,-166,-121],
        [914,75,36,-166,-121],[945,68,31,-165,-121],[962,54,27,-163,-121],[966,20,3,-161,-121]];
      pattern('hide',15,leather,bag,30,(v,a,s,c)=>{v.z-=s*32;});
      pattern('hide',15,0x9e5837,[[880,45,25,-184,-121],[897,70,29,-182,-121],
        [929,76,32,-178,-121],[955,69,32,-166,-121],[965,61,30,-161,-121],[970,38,12,-155,-121]],
      32,(v,a,s,c)=>{v.z-=s*32;v.y+=s*s*10;});
      cord('hide',15,0x5e3020,[[-183,907,-170],[-156,890,-186],[-121,877,-204],[-86,885,-213],[-56,896,-216]],2.4);
      round('copper',15,brass,-121,903,-211,9,9,4);
      cord('hide',15,0xbc8154,[[-180,911,-173],[-155,896,-191],[-121,886,-208],[-86,888,-221],[-59,902,-224]],1.3);
      for (const side of sides) {
        const design = [[0,915],[15,923],[29,920],[41,930],[38,936],[32,930]];
        cord('hide',15,0x76442f,design.map(([x,y])=>[-121+x*side,y,-211-.42*x*side+.003*x*x]),1.6);
      }
      cord('hide',0,0x61402c,[[112,1040,-87],[133,1005,-89],[136,985,-108],[131,968,-123]],5.5);
      round('copper',0,brass,131,962,-124,7,8,7);
    }
  }

  if (hero) {
    // Broad hide sling, doubled over the shoulder and stitched along both
    // edges. The strap and its fittings follow the same bend as the robe.
    const route = [
      [-129,939,-161],[-138,1002,-115],[-127,1040,-94],[-100,1091,-112],
      [-69,1137,-124],[-36,1189,-132],[-3,1245,-145],[24,1290,-146],
      [57,1333,-143],[91,1386,-119],[122,1430,-93],[142,1457,-65],
      [153,1465,-27],[154,1466,6],[145,1461,37],[132,1448,68],
      [106,1411,111],[81,1373,134],[44,1321,146],[7,1266,145],
      [-34,1204,136],[-72,1148,134],[-113,1096,119],[-143,1052,82],[-161,1034,15],
      [-172,1000,-54],[-170,951,-112],
    ];
    const sling = (x,y,z) => y<1038 && z<0 ? [0,15,ease((1038-y)/88)] : torso(x,y);
    const path = new T.CatmullRomCurve3(route.map(p=>new T.Vector3(...p)));
    const samples=84;
    const frames = Array.from({length:samples+1},(_,i)=>{
      const t=i/samples, p=path.getPoint(t), tangent=path.getTangent(t);
      const cross = new T.Vector3(.89,-.44,.03);
      cross.addScaledVector(tangent,-cross.dot(tangent)).normalize();
      const out = new T.Vector3().crossVectors(tangent,cross);
      const width = 20 + 9*bell(t-.5,.13);
      const point = (u,v) => p.clone().addScaledVector(cross,u*width).addScaledVector(out,v).toArray();
      return point;
    });
    const b=batch('hide'), width=14;
    for (let i=0;i<=samples;i++) {
      for (let j=0;j<=width;j++) {
        const theta = j*tau/width;
        const idx = b.p.length/3;
        vertex(b,sling,0x78402a,...frames[i](sin(theta),cos(theta)*5),.86+.12*cos(i*.56),j/width,i/samples);
        if(i<samples && j<width) quad(b,idx,width+1);
      }
    }
    for (const side of sides) {
      const border = frames.map(point=>point(.74*side,4));
      cord('hide',sling,0xc38255,border,1.15);
      cord('hide',torso,0x4c241b,frames.map(point=>point(.97*side,1)),1.65);
      for(const i of [22,28,49,56,65]) round('copper',sling,brass,...frames[i](side*.63,5),3.1,3.1,3.1);
    }
    for (const i of [26,53,56]) {
      cord('copper',sling,0xb78d54,[frames[i](-1.14,-1),frames[i](-.95,7),frames[i](0,8),
        frames[i](.95,7),frames[i](1.14,-1),frames[i](0,-7)],2.7,true);
    }
    // A small decorative bronze mirror at the other hip. The tied cord
    // keeps the relief medallion visible from the travelling camera.
    cord('hide',0,0x643124,[[74,1058,-114],[89,1009,-121],[96,981,-138],[98,950,-159]],5);
    const medallion=(a,r,z)=>[98+r*cos(a),917+r*sin(a),-155+z];
    part('copper',0,0x936033,new T.CylinderGeometry(41,42,9,40).rotateX(PI/2).translate(98,917,-155));
    for(const r of [27,38]) cord('copper',0,0xc59855,Array.from({length:24},(_,i)=>medallion(i*PI/12,r,-5)),2,true);
    for(let i=0;i<8;i++) {
      const a=i*PI/4;
      cord('copper',0,0xbc8f4e,[medallion(a,7,-5),medallion(a-.29,18,-6),medallion(a,24,-6),medallion(a+.29,18,-6),medallion(a,7,-5)],1.6);
    }
    round('copper',0,brass,98,917,-161,8,8,5);
  }

  // Frontal landmarks from the original 1254px portrait. Only the face uses
  // this UV projection. The nape, ears, hair and lower jaw have their own form.
  const contour = [
    [-124,1,51,51],[-121,25,77,21],[-113,40,83,-3],[-102,52,86,-25],[-87,62,86,-54],
    [-67,70,84,-74],[-48,74,83,-91],[-25,77,85,-101],[0,78,84,-108],
    [17,78,88,-111],[48,80,86,-108],[75,77,76,-98],[100,63,54,-82],[120,41,29,-60],[127,1,-9,-9],
  ];
  const skull = [];
  for (let i=1;i<contour.length;i++) {
    const from=contour[i-1], to=contour[i];
    const n = Math.ceil((to[0]-from[0])/(hero ? 3.35 : 8));
    for(let j=0;j<n;j++) {
      const [y,rx,front,back] = from.map((v,k)=>mix(v,to[k],j/n));
      skull.push([1645+y,rx,(front-back)*.5,15+(front+back)*.5]);
    }
  }
  const textured = mats.face;
  pattern(textured?'face':'skin',2,textured ? 0xffffff : skin,skull,hero ? 92 : 34,(v,a,s,c)=>{
    const y = v.y-1645, x=abs(v.x);
    const hill = (u,h,w,d) => bell(x-u,w)*bell(y-h,d);
    if(c>0) {
      const nose = 16*hill(0,-23,11,25)+16*hill(0,-41,11,10)+7*hill(13,-45,7,6)-1.7*hill(11,-48,3,2);
      const eyes = 4.6*hill(32,13,21,10)-8*hill(34,0,23,12)+4.6*hill(34,-1,14,8);
      const cheek = 4.2*hill(46,-24,20,18)-2*hill(54,-55,19,22);
      const mouth = 6*hill(0,-68,32,21)+2.7*hill(0,-73,18,4)+4*hill(0,-81,20,5)-1.7*hill(0,-90,18,5)+3*hill(0,-103,21,9);
      v.z += (nose+eyes+cheek+mouth)*ease(c*4);
    }
    const edge = ease((abs(a)-.89)/.7);
    const faceX = v.x*5.63;
    v.u = (631+faceX*(1-.104*edge))/1254;
    v.v = min(1192,max(110,495-y*5.73))/1254;
    if (c<0) {
      v.u = .28+.14*(-c); v.v = .57;
    }
    if (!hero) {
      v.x *= 1+.095*bell(y+78,44);
      v.z += 2.8*bell(y+99,22);
      v.shade *= .78-.58*ease((-y-71)/41);
    }
    v.shade *= 1-.25*ease((y-20)/29)-.55*ease((y+29)/30)*edge-.34*ease((-y-96)/28);
  });
  for (const side of sides) {
    round('skin',2,skin,77*side,1626,13,11,28,14,-.15*side);
    if(hero) {
      round('skin',2,0x8a513a,85*side,1627,14,4,16,9,-.2*side);
      cord('skin',2,0xb77c5c,[[80*side,1602,14],[84*side,1615,6],[89*side,1644,3],
        [88*side,1652,17],[83*side,1649,28],[80*side,1637,24]],3.7);
      cord('skin',2,skin,[[82*side,1618,22],[88*side,1625,16],[88*side,1640,13]],2.2);
    }
    if(!textured) {
      round('skin',2,0x41281f,34*side,1643,92,12,3,3,.05*side);
      round('silk',2,hair,34*side,1659,91,21,4,6,.2*side);
    }
  }
  if (!hero) {
    pattern('silk',2,0x31241e,[[1507,9,5,84],[1512,21,9,86],[1522,25,11,89],
      [1538,26,10,93],[1549,19,9,97],[1552,8,5,101]],17,(v,a,s,c)=>{
      v.y+=s*s*8+2*sin(7*a); v.shade=.91+.22*sin(7*a);
    });
  }
  if (!textured) round('skin',2,0x8a443a,0,1566,112,20,3,4);
  const scalp = [
    [1624,73,86,-14],[1641,80,104,-1],[1668,84,109,1],
    [1702,87,110,3],[1740,80,102,-2],[1775,56,70,-9],[1784,0,0,-11],
  ];
  pattern('silk',2,hair,scalp,hero?58:15,(v,a,s,c,j)=>{
    const k = ease((4-j)/4);
    v.y += (102*max(0,c)**1.4-49*max(0,-c)+3*sin(a*29))*k;
    v.shade*=.88+.16*cos(a*44);
  });
  {
    // Early and middle Tang soft foot headcloth. A rounded wrapped crown
    // and two flexible ties at the nape, without lateral court-hat wings.
    const crown = [
      [1674,83,105,1],[1683,87,110,3],[1699,89,111,3],[1713,88,111,2],
      [1732,89,108,0],[1756,85,103,-6],[1775,73,91,-13],
      [1790,64,69,-20],[1802,51,56,-26],[1808,37,43,-28],[1811,0,0,-29],
    ];
    pattern('silk',2,cap,crown,hero ? 64 : 16,(v,a,s,c,j)=>{
      const k = ease((6-j)/6);
      if (!hero) v.y -= 17*ease((j-4)/6);
      v.y+=k*(17*c-12*s*s+3*sin(3*a))+ease((j-6)/4)*(-15*bell(v.x,11)+3*s);
      v.shade*=.85+.13*sin(a*9+.12*v.y)-.28*k;
    });
    if(hero) {
      for(let j=0;j<3;j++) {
        pattern('silk',2,j===0 ? 0x292932 : 0x232329,[[1674,87,110,3,0,.57],
          [1678,89,112,3],[1684,89,112,3],[1692,87,110,3,0,.85]],64,(v,a,s,c)=>{
          v.y+=17*c-12*s*s+3*sin(3*a)+j*11+s*j*5;
        });
      }
      for (const side of sides) {
        for (let j=0;j<7;j++) {
          const z=32+3*j;
          cord('silk',2,hair,[[76*side,1670,z],[74*side,1648,z+2],[73*side,1628,z],[71*side,1610+j*2,z-4]],1.8);
        }
        cord('silk',2,0x302e31,[[7*side,1664,-110],[41*side,1704,-101],[68*side,1738,-70],[66*side,1782,-41],[17*side,1803,-15]],6);
      }
    }
    round('silk',2,cap,1,1656,-109,34,21,15,-.21);
    for (const side of sides) {
      const knots = [];
      for(let j=0;j<9;j++) {
        const k=1-j/8;
        knots.push([1655-k*(side<0 ? 213 : 176),13+7*k,4+2*sin(k*PI),
          -108-50*k*k,side*(12+34*k)+12*sin(k*5),.87+.13*sin(k*9)]);
      }
      pattern('silk',hero ? (x,y)=>[2,16,ease((1655-y)/106)] : 2,cap,knots,hero?17:6,(v,a,s,c,j)=>{
        v.z+=sin(s*5)*2; v.y+=s*5*ease((3-j)/3);
      });
    }
  }
  return [...fabrics.values()].map(b=>{
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
    if (b.material.name==='Changan silk') g.setAttribute('brocade',new T.Float32BufferAttribute(b.motif,1));
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(b.joints,4));
    g.setAttribute('skinWeight',new T.Float32BufferAttribute(b.weights,4));
    g.setIndex(b.triangles);
    g.computeVertexNormals();
    return {geometry:g,material:b.material,sleeves:b.sleeves};
  });
}

export function createActor(T, mats, variant=0) {
  const id = variant ? 1 : 0, hero = !id;
  if (!wardrobe.has(mats)) wardrobe.set(mats, new Map());
  const cache = wardrobe.get(mats);
  if (!cache.has(id)) cache.set(id,tailor(T,mats,hero));
  const root = new T.Group(), bones = [];
  root.name = hero ? 'Traveller' : 'Pursuer';
  function bone(parent,x,y,z) {
    const b = new T.Bone();
    b.position.set(x,y,z);
    (parent<0 ? root : bones[parent]).add(b);
    bones.push(b);
    return b;
  }
  const hip = bone(-1,0,.957,0), chest = bone(0,0,.097,0), head = bone(1,0,.455,0);
  const arms = sides.map(s=>[bone(1,s*.193,.375,0),bone(s<0 ? 3 : 5,s*.052,-.296,-.011)]);
  const legs = sides.map(s=>[bone(0,s*.092,-.024,0),bone(s<0 ? 7 : 10,0,-.429,0),bone(s<0 ? 8 : 11,0,-.421,0)]);
  const front = bone(0,0,-.024,0), back = bone(0,0,-.024,0);
  const bag = bone(0,-.11,.082,-.09), ties = bone(2,0,.141,-.11);
  const wrists=sides.map(s=>bone(s<0 ? 4:6,s*.007,-.276,.048));
  const fingers=sides.map((s,i)=>[bone(17+i,s*.002,-.079,.004),bone(19+2*i,0,-.03,0)]);
  const thumbs=sides.map((s,i)=>bone(17+i,-s*.012,-.039,.03));
  const ringFinger=[bone(17,-.002,-.079,.004),bone(25,0,-.03,0)];
  const panels=sides.map(s=>bone(0,s*.092,-.024,0));
  root.updateMatrixWorld(true);
  const skeleton = new T.Skeleton(bones);
  const costume=[];
  for (const {geometry,material,sleeves} of cache.get(id)) {
    const fabric=variant>=2&&material.name==='Changan silk'?material.clone():material;
    if(fabric!==material){
      fabric.onBeforeCompile=material.onBeforeCompile;
      fabric.color.setHex(variant===2?0xb09276:0xf8b985);
      if(variant===3)fabric.emissive.setHex(0x341205);
    }
    const m = new T.SkinnedMesh(geometry,fabric);
    m.bind(skeleton);
    m.castShadow = m.receiveShadow = true;
    if(!sleeves)costume.push(m);
    root.add(m);
  }
  if (!hero) root.scale.setScalar(variant===2?1.035:variant===3?.937:.988);
  function mount(parent,x,y,z) {
    const g = new T.Group();
    g.position.set(x,y,z);
    parent.add(g);
    return g;
  }
  // Local +Y points toward the wrist and +Z follows the thumb.
  const rightHand = mount(wrists[0],.029,-.079,.004);
  const leftHand = mount(wrists[1],-.029,-.079,.004);
  const backMount = mount(chest,0,.29,-.155);
  const hipMount = mount(hip,.203,.013,.064);
  const turnVector=new T.Vector3(), offset=new T.Vector3(), angles=new T.Euler();
  const q=new T.Quaternion(), invHip=new T.Quaternion(), footPose=new T.Quaternion();
  const legPose=new T.Quaternion(), ankle=new T.Vector3(), sole=new T.Vector3();
  let phase=id*1.71, last=null, yaw=0, turn=0, stride=0, gait=0, start=0, landing=1;
  let prior='idle', cloth=0, lift=0, liftSpeed=0, bow=0, grip=0, curl=0;

  // Keep the soles flat through weight shifts, pivots and the touchdown
  // after a jump. Solve in actor space so a twist of the hips cannot tow a foot.
  function plant(i,x,y,z,direction,toe){
    const [thigh,knee,foot]=legs[i];
    offset.copy(thigh.position).applyQuaternion(hip.quaternion).add(hip.position);
    turnVector.set(x,y,z).sub(offset).applyAxisAngle(up,-direction);
    const down=-turnVector.y;
    const span=Math.hypot(turnVector.x,down);
    const reach=min(.84999,max(.05,turnVector.length()));
    const bend=Math.acos((reach*reach-.429**2-.421**2)/(2*.429*.421));
    const pitch=Math.atan2(-turnVector.z,span)-Math.atan2(.421*sin(bend),.429+.421*cos(bend));
    legPose.setFromEuler(angles.set(pitch,direction,Math.atan2(turnVector.x,down),'YZX'));
    thigh.quaternion.copy(invHip).multiply(legPose);
    knee.rotation.set(bend,0,0);
    footPose.setFromEuler(angles.set(toe,direction,0,'YXZ'));
    foot.quaternion.copy(legPose).multiply(knee.quaternion).invert().multiply(footPose);
  }
  const up=new T.Vector3(0,1,0);
  function lowest(i){
    const [thigh,knee,foot]=legs[i];
    ankle.copy(thigh.position).applyQuaternion(hip.quaternion).add(hip.position);
    legPose.copy(hip.quaternion).multiply(thigh.quaternion);
    ankle.add(offset.copy(knee.position).applyQuaternion(legPose));
    legPose.multiply(knee.quaternion);
    ankle.add(offset.copy(foot.position).applyQuaternion(legPose));
    legPose.multiply(foot.quaternion).invert();
    sole.copy(up).applyQuaternion(legPose);
    // Project the heel and the raised toe onto the floor normal.
    const {x,y,z}=sole;
    return ankle.y+min(-.082*y+.029*z-Math.hypot(.054*x,.096*z),
      -.07*y+.157*z-Math.hypot(.038*x,.032*z));
  }

  // Preserve the captured ankle roll. Retarget the knee when the scene
  // covers a different distance than the mocap stage in a support phase.
  const plants=sides.map(()=>({active:false,point:new T.Vector3()}));
  const lastRoot=new T.Vector3(), ball=new T.Vector3(), change=new T.Vector3();
  const pivotQ=new T.Quaternion(), ankleQ=new T.Quaternion(), upperQ=new T.Quaternion();
  function adjustLeg(i,delta) {
    const [thigh,knee,foot]=legs[i];
    const source=offset.copy(thigh.position).applyQuaternion(hip.quaternion).add(hip.position);
    aim.copy(ankle).sub(source);
    joint.copy(aim).add(delta);
    const reach=min(.84999,max(.05,joint.length()));
    const bend=Math.acos((reach*reach-.429**2-.421**2)/(2*.429*.421));
    const bias=a=>Math.atan2(.421*sin(a),.429+.421*cos(a));
    upperQ.copy(hip.quaternion).multiply(thigh.quaternion);
    ankleQ.copy(upperQ).multiply(knee.quaternion).multiply(foot.quaternion);
    pivotQ.setFromUnitVectors(aim.normalize(),joint.normalize());
    upperQ.premultiply(pivotQ).multiply(q.setFromAxisAngle(lateral,bias(knee.rotation.x)-bias(bend)));
    thigh.quaternion.copy(invHip).multiply(upperQ);
    knee.rotation.set(bend,0,0);
    foot.quaternion.copy(upperQ).multiply(knee.quaternion).invert().multiply(ankleQ);
  }
  const lateral=new T.Vector3(1,0,0);
  function support(i,run,amount,release) {
    const hold=plants[i];
    const f=(phase/tau+(i===0 ? .5:0))%1;
    const end=mix(.50,.218,run);
    if(amount<=0 && (!hold.active||release<=0)) {hold.active=false;return;}
    if(f>end+.146){hold.active=false;return;}
    lowest(i);
    ball.set(0,-.082,.098).applyQuaternion(legPose.invert()).add(ankle)
      .multiply(root.scale).applyQuaternion(root.quaternion).add(root.position);
    if(!hold.active){hold.active=true;hold.point.copy(ball);}
    let height=0;
    if(amount>0){
      hold.time=0;
      hold.weight=amount*ease(f/.045)*(1-ease((f-end)/.146));
    } else {
      // Roll off a planted foot before bringing it back under the hips.
      hold.time+=release;
      if(hold.time>=.193){hold.active=false;return;}
      height=.063*sin(hold.time*PI/.193);
    }
    const strength=hold.weight*(1-ease((hold.time-.024)/.169));
    change.copy(hold.point).sub(ball);
    change.y=0;
    change.clampLength(0,.2).applyQuaternion(q.copy(root.quaternion).invert()).divide(root.scale);
    change.multiplyScalar(strength);
    change.y=height;
    adjustLeg(i,change);
  }

  // Ledges supply world-space contacts. Gestures supply actor-space poses.
  // Solve the two arm segments in chest space after sampling the body pose.
  const chestFrame=new T.Quaternion(), upperPose=new T.Quaternion(), lowerPose=new T.Quaternion();
  const handPose=new T.Quaternion(), aim=new T.Vector3(), elbowDir=new T.Vector3();
  const pole=new T.Vector3(), rest=new T.Vector3(), joint=new T.Vector3();
  function guideArm(i,target,weight,orientation=null,across=0,swing=0) {
    if(weight<=0)return;
    const [upper,lower]=arms[i],s=sides[i],wrist=wrists[i];
    const socket=i===0 ? rightHand:leftHand;
    chestFrame.copy(hip.quaternion).multiply(chest.quaternion).invert();
    if(orientation) {
      handPose.copy(orientation);
      aim.copy(target);
    } else {
      handPose.setFromEuler(angles.set(-1.38,-.22*s,.31*s,'YXZ'));
      aim.set(target.x,target.y,target.z).sub(root.position).applyAxisAngle(up,-root.rotation.y);
    }
    aim.sub(rest.copy(socket.position).applyQuaternion(handPose));
    aim.sub(hip.position).sub(rest.copy(chest.position).applyQuaternion(hip.quaternion));
    aim.applyQuaternion(chestFrame).sub(upper.position);
    // Blend the wrist trajectory, not three independent joint angles. The
    // latter can choose opposite arcs near a 180-degree overhead reach.
    joint.copy(lower.position).applyQuaternion(upper.quaternion);
    upperPose.copy(upper.quaternion).multiply(lower.quaternion);
    elbowDir.copy(wrist.position).applyQuaternion(upperPose).add(joint);
    aim.lerpVectors(elbowDir,aim,weight);
    aim.z+=.087*sin(weight*PI);
    const a=lower.position.length(), b=wrist.position.length();
    const len=aim.length(), span=min(a+b-.002,max(.04,len));
    aim.normalize();
    if(len>span)upper.position.addScaledVector(aim,weight*min(.036,len-span));
    const along=(a*a-b*b+span*span)/(2*span);
    pole.copy(joint).addScaledVector(aim,-joint.dot(aim)).normalize();
    pole.lerp(orientation ? rest.set((.79-.31*across-.44*swing)*s,-.69,-.16+1.95*across-.4*swing):rest.set(.67*s,-.32,-.78),weight);
    pole.addScaledVector(aim,-pole.dot(aim)).normalize();
    elbowDir.copy(aim).multiplyScalar(along).addScaledVector(pole,sqrt(max(0,a*a-along*along)));
    joint.copy(aim).multiplyScalar(span).sub(elbowDir).normalize();
    upperPose.setFromUnitVectors(rest.copy(lower.position).normalize(),elbowDir.normalize());
    lowerPose.setFromUnitVectors(rest.copy(wrist.position).normalize(),joint);
    upper.quaternion.copy(upperPose);
    lower.quaternion.copy(q.copy(upperPose).invert().multiply(lowerPose));
    wrist.quaternion.slerp(q.copy(lowerPose).invert().multiply(chestFrame).multiply(handPose),weight);
  }

  function rotate(bone,track,amount,mirror=1) {
    q.setFromEuler(angles.set(track[0],track[1]*mirror,track[2]*mirror,'XYZ'));
    bone.quaternion.slerp(q,amount);
  }
  function capture(pose,amount,arm=1,leg=1,mirror=1) {
    const {shift}=pose;
    hip.position.x=mix(hip.position.x,shift[0]*mirror,amount);
    hip.position.y=mix(hip.position.y,.957+shift[1],amount);
    hip.position.z=mix(hip.position.z,shift[2],amount);
    rotate(hip,pose.hip,amount,mirror);
    rotate(chest,pose.chest,amount,mirror);
    rotate(head,pose.head,amount,mirror);
    for(let i=0;i<2;i++) {
      const part=sides[i]*mirror<0 ? pose.right:pose.left;
      for(let j=0;j<2;j++)rotate(arms[i][j],part[j],amount*arm,mirror);
      for(let j=0;j<3;j++)rotate(legs[i][j],part[j+2],amount*leg,mirror);
    }
  }

  function jumpPose(p,state) {
    const run=state?.run||0,drop=state?.stage==='drop';
    const recovery=state?.landing;
    const settle=recovery!==undefined;
    const weight=settle ? 1-ease((recovery-.18)/.82):drop ? ease(state.air/.18):
      ease(p/(.155+.184*run));
    // The two CMU clips have different lift-off and touchdown frames.
    // Match both to the simulation clock so a long drop never lands in midair.
    const time=(off,land)=>settle ? mix(land,1,recovery):p<.2 ? off*(p/.2+.128*sin(PI*p/.2)):
      mix(off,land,clamp((p-.2)/.58));
    if(run<1)capture(sampleMove('jump',time(.42,.69)),weight,.73);
    if(run>0)capture(sampleMove('runningJump',time(.32,.72)),weight*run,.84,1,lead);
    if(!drop) {
      const lift=settle ? 0:ease((p-.055)/.29)*(1-ease((p-.44)/.34));
      const load=settle ? 0:ease(p/.104)*(1-ease((p-.104)/.139));
      const absorb=settle ? sin(PI*recovery)**2:0;
      for(let i=0;i<2;i++){
        const s=lead*sides[i];
        arms[i][0].rotation.x+=(.78*load-1.41*lift-.23*absorb)*(1-run)+.41*s*run*lift;
        arms[i][0].rotation.z+=sides[i]*(.28*lift+.19*absorb);
        arms[i][1].rotation.x-=.18*lift+.17*absorb;
      }
      chest.rotation.x+=run*(.28*weight+.11*lift)+.16*absorb;
      head.rotation.x-=run*.19*weight+.09*absorb;
    }
    if(!settle&&!drop) {
      const tuck=sin(PI*clamp((p-.2)/.58))**2;
      // Keep the two take-offs distinct while adding knee clearance for
      // the longer in-game gap and the traveller's heavier costume.
      for(let i=0;i<2;i++){
        const k=tuck*(.51+.26*run*lead*sides[i]);
        legs[i][0].rotation.x-=k;
        legs[i][1].rotation.x+=k*1.38;
        legs[i][2].rotation.x-=k*.53;
        arms[i][0].rotation.z+=sides[i]*tuck*.117;
      }
      chest.rotation.x+=tuck*(.079+.079*run);
      head.rotation.x-=tuck*.079;
    }
    if(drop) {
      // Catch balance after leaving a ledge. Tuck the trailing leg, then
      // reach for the landing with the feet as the ground approaches.
      const brace=ease(state.air/.166)*ease(state.clearance/.47);
      const reach=brace*(1-ease((state.air-.22)/.44));
      chest.rotation.x+=.21*brace;
      chest.rotation.z-=.082*reach;
      head.rotation.x+=.095*brace;
      for(let i=0;i<2;i++){
        const s=sides[i],tuck=(.42+.21*s)*brace;
        arms[i][0].rotation.z+=s*(.55*brace+.23*reach);
        arms[i][0].rotation.x-=(.27-.37*s)*brace;
        arms[i][1].rotation.x-=.24*reach;
        legs[i][0].rotation.x-=tuck;
        legs[i][1].rotation.x+=tuck+.39*reach;
        legs[i][2].rotation.x-=.17*reach;
      }
    }
  }
  function climbPose(p,state) {
    const {ledge,wall,gap,boost,rail}=state;
    const ramp=(a,b)=>ease((p-a)/(b-a));
    // CMU clips provide weight shifts, reaching, pulling and stepping.
    // Blending just the pull at full strength would swing the hips under
    // the original gymnastics bar, through the facade in this scene.
    if(p<.22)capture(sampleMove('crouch',min(.62,p*5)),ramp(0,.09)*(1-ramp(.105,.22)),.58);
    if(p>.09&&p<.56){
      const stretch=clamp((p-.10)/.35);
      const k=.86*ramp(.09,.26)*(1-ramp(.35,.56));
      capture(sampleMove('climb',stretch),k);
      if(boost>.3)capture(sampleMove('ladder',stretch),k*.53);
    }
    const pull=ramp(.43,.68);
    const load=ramp(.28,.35)*(1-ramp(.67,.81));
    const over=ramp(.54,.748)*(1-ramp(.8,.98));
    if(load)capture(sampleMove('pullUp',pull),load*.35);
    if(over)capture(sampleMove('stepUp',.46+.54*ramp(.57,.95)),over*.63);
    if(rail)capture(sampleMove('stepUp',.43+.57*rail),.59*sin(PI*rail));

    // Keep shoulder height within reach, then bring the centre of mass
    // over the planted knee before letting the trailing foot clear the tiles.
    const lock=ramp(.215,.34)*(1-ramp(.677,.82));
    const body=max(lock,over);
    const press=ramp(.54,.74);
    hip.position.y=mix(hip.position.y,.926-.182*press-.039*pull,body);
    hip.position.z=mix(hip.position.z,-.036+.087*press,body);
    hip.position.x=mix(hip.position.x,.016*sin(p*tau*2)+.036*press,body);
    hip.rotation.x=mix(hip.rotation.x,.024+.22*press,body);
    hip.rotation.y=mix(hip.rotation.y,-.052+.139*press,body);
    hip.rotation.z=mix(hip.rotation.z,.038-.074*press,body);
    chest.rotation.x=mix(chest.rotation.x,.049+.18*pull+.54*press,body);
    chest.rotation.y=mix(chest.rotation.y,.038-.17*press,body);
    chest.rotation.z*=1-.77*body;
    head.rotation.x=mix(head.rotation.x,-.33-.13*pull-.21*press,body);
    invHip.copy(hip.quaternion).invert();
    const legWeight=ramp(.235,.37)*(1-ramp(ledge.canopy ? .929:.878,.99));
    for(let i=0;i<2;i++){
      const s=sides[i];
      const hand=ramp(.117+.019*i,.329+.015*i)*(1-ramp(.682+.023*i,.806+.018*i));
      guideArm(i,ledge.hands[i],hand);
      if(!legWeight)continue;
      const [thigh,knee,foot]=legs[i];
      saved[0].copy(thigh.quaternion);
      saved[1].copy(knee.quaternion);
      saved[2].copy(foot.quaternion);
      const step=i===1 ? ramp(.535,.665):ramp(.69,.824);
      const rest=i===1 ? .22:.137;
      const plantY=ledge.lipY-1.79+rest-root.position.y;
      const anchor=wall ? ramp(.375,.431)*(1-ramp(.484,.562)):0;
      const raised=mix(rest+.12*pull,plantY,anchor);
      const height=ledge.lipY-root.position.y;
      const across=i===1 ? ramp(.712,.81):ramp(.774,.866);
      let h=mix(raised,max(.088,min(.552,height+.117+(wall ? .092:0)))+.052*(1-across),step);
      const toe=mix(wall ? .68:.46,.025,step);
      const brace=wall ? gap+.039:ledge.canopy ? -.08:.064-.068*s;
      let z=mix(brace,gap+mix(-.24,i===1 ? .19:.094,across),step);
      if(rail) {
        const rise=i===0 ? ramp(.807,.89):ramp(.884,.934);
        const cross=i===0 ? ramp(.886,.944):ramp(.927,.984);
        const lift=max(.084,min(.56,ledge.y-root.position.y+.058));
        h=mix(h,lift+.073*(1-cross),rise);
        z=mix(z,gap+mix(.309,.782,cross),rise);
      }
      plant(i,s*(.139+.036*step),h,z,s*.113,toe);
      thigh.quaternion.slerp(saved[0],1-legWeight);
      knee.quaternion.slerp(saved[1],1-legWeight);
      foot.quaternion.slerp(saved[2],1-legWeight);
    }
  }
  const saved=[new T.Quaternion(),new T.Quaternion(),new T.Quaternion()];

  const moon=hero ? createMoonMotion(T,hip,chest,head,arms,wrists,legs):null;
  const palmPoint=new T.Vector3(), palmPose=new T.Quaternion();
  const sealFrame=new T.Quaternion().setFromEuler(angles.set(-2.24,-.36,.02,'YXZ'));
  const sealOffset=new T.Vector3(0,-.108,0).applyQuaternion(sealFrame).add(hipMount.position);
  sealFrame.multiply(q.setFromAxisAngle(lateral,PI/2));
  function carryPose(entry,carry,gait,step,breath){
    palmPoint.set(-.343+.026*gait,1.055+.008*breath-(.16-.034*step)*gait,.365-(.229-.123*step)*gait);
    palmPose.setFromEuler(angles.set(-.41+(.51-.23*step)*gait,-.48+(.136+.082*step)*gait,-.08+.144*gait,'YXZ'));
    if(entry!==null){
      const away=ease((entry-.406)/.594);
      // During the hand-off the gold seal moves with the waist, including
      // the compression of the knees. Then arc out around the coat.
      rest.copy(sealOffset).applyQuaternion(hip.quaternion).add(hip.position);
      palmPoint.lerp(rest,1-away);
      palmPoint.z+=.14*sin(PI*away);
      palmPoint.y+=.15*sin(PI*away);
      palmPose.slerp(q.copy(hip.quaternion).multiply(sealFrame),1-away);
    }
    guideArm(0,palmPoint,carry,palmPose,entry===null ? 0:1-ease((entry-.468)/.35),gait);
  }
  function sunPose(p,charge,bloom,follow,breath){
    const rise=ease(p/.34)*(1-ease((p-.74)/.26));
    const bob=.006*breath;
    palmPoint.set(.166-.066*charge+.045*bloom,1.33+.09*charge+bob+.047*bloom,
      .48+.216*charge+.039*bloom);
    palmPose.setFromEuler(angles.set(-1.39-.12*charge,.06,-.14+.077*charge,'YXZ'));
    guideArm(1,palmPoint,rise,palmPose);
    palmPoint.set(-.07-.097*charge-.283*follow,1.26+.16*charge+bob+.056*bloom,
      .453-.265*charge-.091*follow);
    palmPose.setFromEuler(angles.set(-1.47,.42+.46*charge-.41*follow,.27+.22*follow,'YXZ'));
    guideArm(0,palmPoint,rise,palmPose);
  }

  let spin=1,orient=1,lead=1,alert=0;
  function update(t,speed=0,move='idle',skillProgress=0,form='blade',combo=1,state=null) {
    const cut=last===null || t<last || t-last>.3;
    const dt=cut ? 1/60 : min(.1,t-last);
    last=t;
    const p=clamp(skillProgress);
    const walk=move==='walk' || (move==='idle' && speed>.04);
    const jump=move==='jump', climb=move==='climb', air=jump||climb;
    const slice=move==='slash', charging=move==='cast';
    const cutIndex=hero&&slice ? combo:0;
    moon?.begin(cutIndex,dt,cut||!(slice||state?.drawn));
    const airborne=prior==='jump'||prior==='climb';
    const delta=root.rotation.y-yaw;
    yaw=root.rotation.y;
    if(cut) {
      stride=walk ? speed:0; gait=walk ? 1:0;
      turn=start=lift=liftSpeed=0; landing=1;
    }
    const damp=k=>1-exp(-k*dt);
    const yawSpeed=dt>0 ? Math.atan2(sin(delta),cos(delta))/dt:0;
    const intent=.48*(state?.turn||0)+yawSpeed*.114;
    turn=mix(turn,!cut && (walk||move==='idle') ? Math.tanh(intent):0,damp(15));
    const target=walk||jump ? speed:0;
    start=mix(start,air ? 0:state?.accel??Math.tanh((target-stride)*.68),damp(15));
    stride=mix(stride,target,damp(walk?18:11));
    const run=ease((stride-2)/2.32), cycle=mix(1.59,2.86,ease((speed-2)/2.32));
    // Phase zero is a left contact. The other contact is at pi.
    if(walk&&prior==='idle'&&gait<.075&&speed<2.4)phase=.823*tau;
    const pace=walk||jump ? speed:0;
    phase=(phase+dt*tau*min(1.99,pace/cycle))%tau;
    gait=mix(gait,walk||jump ? ease(speed/.8):0,damp(slice||charging?32:16));
    if(!air && airborne && !cut && state?.landing===undefined)landing=0;
    landing+=dt;
    const land=landing<.31 ? sin(PI*landing/.31)*exp(-landing*3.5):0;
    if(jump&&!airborne)lead=sin(phase+.41)>0 ? -1:1;
    prior=move;
    bow=mix(bow,form==='bow'?1:0,damp(14));
    const breath=sin(t*1.87+.24*sin(t*.59)+id), inhale=.67*breath+.33*sin(t*3.74-.6);
    const drift=sin(t*.78+.4*sin(t*.39)+id), still=1-gait;
    const swing=sin(phase), step=cos(phase);
    const idle=sampleIdle(t+.61*id);
    const data=gait>.001 ? sampleGait(run,phase):null;
    const sample=(base,track,idx)=>data ? mix(base,track[idx],gait):base;
    const shift=data?.shift;
    const window=(a,b,c,d)=>ease((p-a)/(b-a))*(1-ease((p-c)/(d-c)));
    const reach=climb&&!state?.ledge ? window(0,.18,.42,.76):0;
    const vault=climb&&!state?.ledge ? window(.29,.56,.76,1):0;
    const cross=climb ? sin((p-.09)*tau*1.14):0;
    const dodge=move==='dodge' ? window(0,.26,.62,1):0;
    const recoil=move==='hurt' ? window(0,.24,.34,1):0;
    const fall=move==='down' ? ease(p/.84):0;
    const flinch=move==='down' ? window(0,.19,.27,.72):0;
    const entry=move==='draw' ? p:move==='sheathe' ? 1-p:null;
    const touch=entry===null ? 0:ease(entry/.36)*(1-ease((entry-.406)/.594));
    const carry=entry!==null ? ease(entry/.36):slice || (state?.drawn && form==='blade' && (walk||move==='idle')) ? 1:0;
    const cast=charging ? window(0,.34,.74,1):0;
    const charge=charging ? window(.196,.56,.72,.95):0;
    const bloom=charging ? window(.57,.66,.67,.805):0;
    const release=charging ? window(.59,.707,.744,.956):0;
    const gather=move==='burst' ? window(0,.24,.28,.52):0;
    const flash=move==='burst' ? window(.23,.43,.55,1):0;

    // Separate the lead of the pelvis from the upper body's follow-through.
    const sign=combo===2 ? -1:1;
    const whirl=combo===3;
    const beat=.435;
    const wash=slice&&!hero ? window(0,.26,beat+.167,1):0;
    const heave=slice&&!hero ? window(.015,.284,beat+.22,1):0;
    const travel=wash*sign*(2*ease((p-beat+.32)/.47)-1);
    const sweep=heave*sign*(2*ease((p-beat+.257)/.45)-1);
    const trail=heave*sign*(2*ease((p-beat+.181)/.45)-1);
    const dip=whirl&&slice&&!hero ? .092*window(.46,.66,.716,1):0;
    alert=mix(alert,state?.alert&&!carry&&!charging&&(walk||move==='idle') ? 1:0,damp(17));
    const poised=alert*(1-.43*gait);
    const brace=wash+cast+.7*flash+(cutIndex ? 1:0)+.7*poised;
    const tuck=.084*land+.044*abs(start)+.056*abs(turn)*still;
    const tilt=.085*poised+.12*start+.23*reach+.68*vault+.57*dodge-.33*recoil-.14*flinch;
    const sideLoad=idle.shift[0]+.013*drift;
    const pivot=abs(turn)*still;
    const sidestep=sin(t*13);
    hip.position.set(sample(sideLoad,shift,0)+.023*turn+.037*travel-.042*cast+.04*dodge,
      .957+sample(idle.shift[1]+.002*inhale,shift,1)-tuck-.042*reach-.125*vault
        -.098*wash-dip-.052*touch-.068*cast-.132*gather-.052*flash-.185*dodge-.056*recoil-.083*flinch-.786*fall,
      sample(idle.shift[2]+.005*breath,shift,2)+.059*wash+.031*touch+.045*bloom-.065*dodge-.051*recoil-.105*fall);
    const hy=sample(idle.hip[1]+.043+.031*drift,data?.hip,1)-.18*turn+.35*travel+.2*touch-.21*cast+.19*recoil+.17*dodge-.08*fall;
    hip.rotation.set(sample(idle.hip[0]+.012*inhale,data?.hip,0)+.21*tilt-.11*flash-1.48*fall,hy,
      sample(idle.hip[2]-.01-.013*drift,data?.hip,2)-.049*turn+.043*wash-.08*dodge+.13*recoil+.16*flinch);
    chest.position.y=.097+.004*inhale-.005*(tuck+wash);
    const twist=sample(idle.chest[1]-.075-.036*drift,data?.chest,1)+.21*turn+.54*sweep+.41*touch-.17*cast-.23*charge
      +.14*release+.21*recoil-.25*gather+.14*flash-.14*flinch;
    const lean=sample(idle.chest[0]-.013+.011*breath,data?.chest,0)+.78*tilt+.175*land+.121*wash
      +.18*gather-.12*flash+.123*touch+.12*cast-.082*charge+.099*bloom+.16*flinch+.16*fall+.044*run*gait;
    chest.rotation.set(lean,twist,sample(idle.chest[2]+.021*drift,data?.chest,2)-.099*turn
      +.078*travel-.076*cast+.094*flash-.084*recoil+.12*dodge+.065*cross*reach);
    head.rotation.set(sample(idle.head[0]+.015*breath,data?.head,0)-.65*tilt-.07*wash+.077*recoil+.23*fall,
      sample(idle.head[1]+.035+.09*sin(t*.92+id),data?.head,1)+.29*turn-.67*sweep-.46*touch+.32*cast+.173*charge-.23*recoil,
      sample(idle.head[2]+.016*sin(t*1.7)-.015*drift,data?.head,2)+.057*turn-.06*travel-.11*flinch);
    if (move==='look') {
      head.rotation.x += .17*(1-ease(p*3))-.066*sin(p*PI);
      head.rotation.y += .31*ease(p*3)-.61*ease((p-.42)*4)+.3*ease((p-.8)*5);
      head.rotation.z += .038*sin(p*tau);
    }
    invHip.copy(hip.quaternion).invert();
    grip=mix(grip,move==='burst'||!hero ? 1:charge*(1-release)+carry,damp(carry||charging||entry!==null?45:14));
    curl=mix(curl,charging||form==='bow'?1:0,damp(24));
    for(let i=0;i<2;i++){
      const s=sides[i], track=i===0 ? data?.right:data?.left;
      const [upper,lower]=arms[i], wrist=wrists[i];
      const [thigh,knee,foot]=legs[i];
      const hand=i===1 ? curl:grip;
      const [relaxed,bent]=i===0 ? idle.right:idle.left;
      const armTrack=track?.[0], elbowTrack=track?.[1];
      const progress=phase+(i===0 ? PI:0);
      const strideArm=cos(progress), drive=sin(progress);
      const shrug=.004*breath+.009*gait*drive+.026*reach+.016*wash-.013*recoil;
      upper.position.set(s*.193,.375+shrug,-.016*gait*strideArm+.023*(wash+cast)+.012*reach);
      let ax=sample(relaxed[0]+.068+.021*breath-.027*s*drift,armTrack,0);
      let ay=sample(relaxed[1]*.63-s*(.085+.032*breath),armTrack,1);
      let az=sample(relaxed[2]*.62+.009*drift*s,armTrack,2);
      let elbow=sample(bent[0]-.068-s*.029-.034*breath,elbowTrack,0);
      let ey=sample(bent[1],elbowTrack,1), ez=sample(bent[2]*.55,elbowTrack,2);
      if(i===1) {
        // Keep the arm carrying the sun apparition clear of the long robe.
        ax=mix(ax,.016+.19*strideArm*gait-.065*run,bow);
        ay=mix(ay,-.18,bow);
        az=mix(az+(hero ? .088:0),.214+.067*run,bow);
        elbow=mix(elbow,-.42-.22*run+.071*drive*gait,bow);
        ey=mix(ey,-.024,bow); ez=mix(ez,.021,bow);
        if(hero){
          ax+=.42*touch;
          az+=.39*touch;
          elbow-=.58*touch;
        } else {
          ax+=.49*heave-.15*sweep;
          az+=.33*heave;
          elbow-=.46*wash;
        }
      } else if(!hero) {
        ax-=heave*(whirl ? 1.21:1.42)+.31*trail;
        ay+=.54*trail;
        az+=.59*trail-.32*heave;
        elbow-=.75*heave-.46*wash*ease((p-.19)/.29);
      }
      const guard=poised*(1+.06*breath);
      ax-=guard*(i===1?.62:.31);az+=s*.19*guard;
      elbow-=guard*(i===1?.88:1.22);
      ax+=(.68*s-.06)*dodge-1.98*gather-.58*flash+.45*recoil;
      az+=s*(.25*dodge+.17*gather+.90*flash+.57*recoil+.59*fall+.31*flinch);
      elbow-=.62*dodge+.25*gather+.41*recoil+.51*flinch;
      ax=mix(ax,-2.11-.44*s*cross,reach);
      elbow=mix(elbow,-.29-.51*ease(p/.49),reach);
      ax=mix(ax,-.54+.38*cross*s,vault);
      elbow=mix(elbow,-.64+.31*cross*s,vault);
      upper.rotation.set(ax,ay,az);
      lower.rotation.set(elbow,ey,ez);
      wrist.rotation.set(.037+.048*breath+.11*gait*drive+.12*reach-.079*release,
        -.058*s-.059*drive*gait+.12*s*hand,-s*(.071+.046*gait*strideArm));
      const seal=i===0 ? cast*(1-charge+charge*release):0;
      const flex=clamp(.16+.036*breath+.21*run+.81*hand-.19*reach-.13*vault-.24*seal);
      fingers[i][0].rotation.z=-s*(.045+1.02*flex);
      fingers[i][1].rotation.z=-s*(.19+1.39*flex);
      thumbs[i].rotation.set(.15+.42*flex,0,-s*(.08+.43*flex));

      if(i===0) {
        ringFinger[0].rotation.z=mix(fingers[0][0].rotation.z,1.04,seal);
        ringFinger[1].rotation.z=mix(fingers[0][1].rotation.z,1.52,seal);
        thumbs[0].rotation.z+=.41*seal;
      }
      const spread=.116+.052*brace+.035*dodge+.036*recoil+.031*pivot;
      const pivotFoot=pivot*max(0,s*sidestep);
      const stepRise=(i===1 ? 1:0)*(slice ? window(0,.121,.13,.285)+window(.65,.81,.826,1):
        charging ? window(0,.135,.159,.336)+window(.744,.87,.899,1):0);
      const toe=.22*vault+.14*reach+.091*pivotFoot+.12*stepRise;
      const h=.083+.059*stepRise+.038*pivotFoot
        +(.23+.137*s*cross)*reach+(.19-.13*s)*vault+.093*dodge*max(0,s*(2*p-1));
      const z=s*(.05+.176*cast+.161*wash*sign-.089*recoil
        +.28*dodge+.021*flash+.094*turn)+.12*vault-.105*reach;
      const yaw=s*.126+.099*turn-.22*cast+.19*travel;
      plant(i,s*spread,h,z,yaw,toe);
      if(track){
        const [,,leg,k,ank]=track;
        const extra=(.079+.064*run)*ease(stride/1.94)*strideArm;
        q.setFromEuler(angles.set(leg[0]-extra,leg[1],leg[2],'XYZ'));
        thigh.quaternion.slerp(q,gait);
        knee.rotation.x=mix(knee.rotation.x,k[0],gait);
        q.setFromEuler(angles.set(ank[0]+extra,ank[1],ank[2],'XYZ'));
        foot.quaternion.slerp(q,gait);
      }
      if(fall){
        // Let the ankles slide out with the descending hips. Replant after
        // the boots turn up, using the heel rather than the ankle as contact.
        const x=s*(spread+.067*fall),forward=mix(z,.713+s*.029,fall);
        const angle=yaw+.32*s*fall,roll=toe-1.19*fall;
        plant(i,x,h,forward,angle,roll);
        plant(i,x,h-lowest(i),forward,angle,roll);
      }
    }
    if(jump || (state?.landing!==undefined && (walk||move==='idle')))jumpPose(p,state);
    if(climb && state?.ledge)climbPose(p,state);
    if(dodge)capture(sampleMove('sidestep',p),.51*dodge,.51,.86);
    if(abs(turn)>.52 && spin>=1) {
      spin=0;orient=turn<0 ? 1:-1;
    }
    if(spin<1) {
      spin=min(1,spin+dt/.41);
      if(move==='idle'||walk){
        const sway=.6*(1-.65*gait)*sin(spin*PI);
        capture(sampleMove('turn',spin),sway,.77,1,orient);
      }
    }
    if(hero&&carry&&!slice)carryPose(entry,carry,gait,step,breath);
    const ready=(entry===null ? carry:ease((entry-.45)/.55))*(1-gait);
    const hover=moon?.apply(cutIndex,p,ready,breath)||0;
    let floor=Infinity, kick=0;
    for(let i=0;i<2;i++) {
      floor=min(floor,lowest(i));
      kick=max(kick,ease((ankle.y-.164)/.205)*ease((-ankle.z-.195)/.193));
    }
    if((!air || state?.stage==='load' || (climb && p<.11)) && !fall) {
      hip.position.y-=(1-hover)*(cutIndex||ready ? floor:max(-.14,min(.13*(1-run*gait),floor)));
    }

    if(state?.landing!==undefined&&(walk||move==='idle')){
      const impact=(state.impact||1)*ease(state.landing/.31)*(1-ease((state.landing-.31)/.64));
      const depth=(.041+.039*state.run)*impact;
      hip.position.y-=depth;
      invHip.copy(hip.quaternion).invert();
      for(let i=0;i<2;i++){
        lowest(i);
        adjustLeg(i,change.set(0,depth,0));
      }
    }
    const moved=lastRoot.distanceTo(root.position);
    const active=walk && !cut && dt>0 && moved<.24 && moved>dt*speed*.37;
    const lock=active ? (1-.58*ease(abs(turn)/.92)) : 0;
    invHip.copy(hip.quaternion).invert();
    const recover=move==='idle' && !cut && moved<.01 ? dt:0;
    for(let i=0;i<2;i++)support(i,run,lock*(state?.landing??1),recover);
    if((walk||move==='idle')&&state?.landing===undefined){
      const slow=1-ease(speed/2.2);
      const settle=ease((.74-gait)/.74)*ease(gait/.16);
      for(let i=0;i<2;i++){
        const f=(phase/tau+(i===0 ? .5:0))%1;
        const sway=ease((f-.45)/.15)*(1-ease((f-.84)/.15));
        const carry=walk ? sway*(1-gait)*.1+.048*ease((f-.72)/.14)*(1-ease((f-.91)/.09))*max(0,start):0;
        const liftOff=slow*settle*(f<.5 ? .022:.047)+carry;
        if(liftOff>.001) {
          lowest(i);
          adjustLeg(i,change.set(0,liftOff,0));
        }
      }
    }
    lastRoot.copy(root.position);
    if(charging)sunPose(p,charge,bloom,release,breath);

    // Drape inertia and independent scarf, satchel and lower-hem motion.
    const near=min(legs[0][0].rotation.x,legs[1][0].rotation.x);
    const far=max(legs[0][0].rotation.x,legs[1][0].rotation.x);
    const flutter=.012*sin(t*5.8)+.019*gait*sin(2*phase-.53)+.086*run;
    const twistLoad=cutIndex ? .34*chest.rotation.y:.22*sweep;
    cloth=mix(cloth,turn*.12+twistLoad+.06*cast-.062*gait*swing,damp(8));
    const targetLift=max(.02,.87*far)+.075*reach+.29*kick+flutter;
    const decay=exp(-dt*17), gap=lift-targetLift, impulse=liftSpeed+17*gap;
    lift=targetLift+(gap+dt*impulse)*decay;
    liftSpeed=(liftSpeed-dt*17*impulse)*decay;
    front.rotation.set(min(.019,.89*near)-.014*flutter,-cloth*.62,-.039*turn);
    const billow=max(kick,.71*lift)*max(gait,hover);
    back.position.set(0,-.024-.049*billow,-.068*billow);
    back.rotation.set(max(.83*far+.125*brace,lift,.73*kick+.15*run)+.021,-cloth,.023*turn);
    // Leave room over the raised knee in the turn and gather the train
    // behind the boots as the traveller settles into the low pose.
    const highKnee=cutIndex===3 ? window(.075,.204,.51,.62):0;
    const crouch=cutIndex===3 ? window(.50,.62,.73,.87):0;
    back.scale.y=1-.22*crouch;
    const flare=1+.19*brace+.12*dodge+.094*gait+(air ? .097:0);
    front.scale.x=back.scale.x=flare;
    // Allow each side panel to ride over a folded shin instead of
    // following the thigh through it when the boot comes up underneath.
    for(let i=0;i<2;i++) {
      const [thigh,knee]=legs[i],panel=panels[i];
      const fold=ease((knee.rotation.x-.93)/1.23);
      panel.rotation.copy(thigh.rotation);
      panel.rotation.x*=1-.28*fold;
      panel.position.set(sides[i]*(.092+.074*fold),-.024+.085*fold,-.047*fold);
      if(i===0){
        panel.position.x-=.105*highKnee+.068*crouch;
        panel.position.y+=.099*highKnee+.013*crouch;
        panel.scale.y=1-.205*crouch;
        panel.scale.x=1+.50*highKnee+.12*crouch;
        panel.rotation.x=mix(panel.rotation.x,thigh.rotation.x,min(1,highKnee+.15*crouch));
      }
    }
    bag.rotation.set(.53*back.rotation.x+.054*swing*gait,.31*cloth,.085*turn-.047*gait*step);
    ties.rotation.set(-.11-.20*gait-.31*run-.047*sin(t*5.5)-.008*liftSpeed,
      -.51*cloth,.076*sin(t*3)+.21*gait*swing+.21*turn+.26*trail);
    return phase;
  }
  update(0);
  function firstPerson(enabled){
    for(const mesh of costume)mesh.visible=!enabled;
    backMount.visible=hipMount.visible=!enabled;
  }
  return {root,update,rightHand,leftHand,backMount,hipMount,firstPerson};
}

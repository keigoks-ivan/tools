// West Market wares. Textiles and vessels use period silhouettes. The arrangement
// of the counters, pack cart and lifting gear is an interpretation, not a find plan.
export function createMarket(T, scene, mats) {
  const { sin, cos, PI, abs, hypot } = Math, tau = 2*PI;
  const V = (x,y,z) => new T.Vector3(x,y,z);
  const timber = mats.wood.clone(), linen = mats.cloth.clone(), brick = mats.stone.clone();
  timber.color.setHex(0xfbe1c9);
  const matte = new T.MeshStandardMaterial({ roughness: .85 });
  const glazed = new T.MeshStandardMaterial({ roughness: .29 });
  const metal = new T.MeshStandardMaterial({ roughness: .52, metalness: .46 });
  let seed = 742;
  const rand = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296;
  const pick = a => a[Math.floor(rand()*a.length)];

  function texture(sample) {
    const n = 128, bytes = new Uint8ClampedArray(n*n*4);
    for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
      bytes.set(sample((x+.5)/n, (y+.5)/n), 4*(y*n+x));
    }
    const tex = new T.DataTexture(new Uint8Array(bytes.buffer),n,n);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.generateMipmaps = true;
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  // Alternating over/under bands read as split cane at close range. The mip
  // chain suppresses aliasing when a second stall is seen across the street.
  const weave = texture((u,v) => {
    const a = 6*u, b = 9*v;
    const over = (Math.floor(a)+Math.floor(b))%2;
    const d = over ? a : b, h = over ? b : a;
    const f = 92+117*abs(sin(PI*d))**.28 + 35*abs(sin(PI*h)) + sin(tau*d*6)*5+rand()*14;
    return [f,f*.89,f*.72,255];
  });
  const cane = new T.MeshStandardMaterial({ map:weave, bumpMap:weave, bumpScale:.0022, roughness:.86 });
  const twill = texture((u,v) => {
    const x = u-.5, y = v-.5, d = hypot(x,y), a = Math.atan2(y,x);
    const pearl = hypot(d-.365,.024*sin(12*a));
    const lobe = abs(d-.185-.082*cos(4*a));
    const outer = hypot(.5-abs(x),.5-abs(y));
    const fg = pearl<.015 || abs(d-.4)<.009 || abs(d-.337)<.007 || d<.036 || lobe<.016
      || abs(d-.061)<.009 || abs(outer-.111-.04*cos(4*a))<.012 || outer<.037;
    const f = (fg ? 240 : d<.33 ? 142 : 124)+11*rand()+4*cos(v*54*tau);
    return [f,f,f,255];
  });
  const silk = new T.MeshStandardMaterial({ map:twill, roughness:.57, side:T.DoubleSide });
  const dust = texture((u,v) => {
    const f = 181+rand()*74;
    return [f,f,f,255];
  });
  const grain = new T.MeshStandardMaterial({ map:dust, bumpMap:dust, roughness:.9, bumpScale:.0012 });
  const contact = new T.MeshBasicMaterial({
    map:texture((u,v)=>[255,255,255,160*Math.max(0,1-4*((u-.5)**2+(v-.5)**2))**1.8]),
    transparent:true, depthWrite:false, color:0x271808,
  });
  const glaze = texture((u,v) => {
    const f = 235+rand()*12+6*sin(v*tau*18)+5*cos(2*tau*u+3*sin(v*tau));
    return [f,f,f,255];
  });
  glazed.map = glazed.bumpMap = glaze;
  glazed.bumpScale = .001;
  const surface = { timber,linen,brick,matte,glazed,metal,cane,silk,grain,contact };
  for (const [name,m] of Object.entries(surface)) {
    m.name = 'market-'+name;
    m.vertexColors = true;
  }

  // Bake geometry once per material and quadrant. Origin and heading are shared
  // by all pieces of a single prop, including their local contact shadows.
  const sectors = new Map();
  const world = new T.Matrix4(), matrix = new T.Matrix4(), normal = new T.Matrix3();
  const point = V(0,0,0), unit = V(1,1,1), tint = new T.Color();
  let batches;
  function place(x,z,heading) {
    const key = (x<0 ? 1 : 0) + (z<0 ? 2 : 0);
    if (!sectors.has(key)) sectors.set(key,new Map());
    batches = sectors.get(key);
    world.makeRotationY(heading).setPosition(x,0,z);
  }
  function emit(g, m, color, x,y,z, rotation = null) {
    if (!batches.has(m)) batches.set(m,{pos:[], normals:[], uv:[], rgb:[], indices:[]});
    const {pos,normals,uv,rgb,indices} = batches.get(m);
    const base = pos.length/3, a = g.attributes;
    if (rotation) matrix.compose(point.set(x,y,z),rotation,unit);
    else matrix.makeTranslation(x,y,z);
    matrix.premultiply(world);
    normal.getNormalMatrix(matrix);
    if (color.isColor) tint.copy(color);
    else tint.setHex(color);
    tint.multiplyScalar(.90+.17*rand());
    for (let i=0; i<a.position.count; i++) {
      point.fromBufferAttribute(a.position,i).applyMatrix4(matrix);
      pos.push(point.x,point.y,point.z);
      point.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal);
      normals.push(point.x,point.y,point.z);
      uv.push(a.uv.getX(i),a.uv.getY(i));
      if (a.color) rgb.push(tint.r*a.color.getX(i), tint.g*a.color.getY(i), tint.b*a.color.getZ(i));
      else rgb.push(tint.r,tint.g,tint.b);
    }
    if (g.index) for (const i of g.index.array) indices.push(base+i);
    else for (let i=0; i<a.position.count; i++) indices.push(base+i);
    g.dispose();
  }
  function finish() {
    const group = new T.Group();
    group.name = 'west-market-wares';
    for (const sector of sectors.values()) for (const [m,b] of sector) {
      const g = new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(b.normals,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
      g.setAttribute('color',new T.Float32BufferAttribute(b.rgb,3));
      g.setIndex(b.indices);
      const mesh = new T.Mesh(g,m);
      mesh.name = m.name;
      mesh.receiveShadow = mesh.castShadow = m!==contact;
      group.add(mesh);
    }
    sectors.clear();
    scene.add(group);
    return group;
  }

  const rot = (x=0,y=0,z=0) => new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
  const raw = 0xfff2dc, old = 0xd6b08c, dark = 0x8b6957, cord = 0xb38954;
  function board(x,y,z,w,h,d, c=raw, q=null, m=timber) {
    const g = new T.BoxGeometry(w,h,d), {uv,position} = g.attributes;
    const offset = rand()*2;
    for (let i=0; i<uv.count; i++) {
      const side = i<8;
      const a = side ? position.getZ(i) : position.getX(i);
      const b = !side && i<16 ? position.getZ(i) : position.getY(i);
      const vertical = (side ? d : w)<(i>=8 && i<16 ? d : h);
      uv.setXY(i,offset+(vertical?a:b),offset+(vertical?b:a));
    }
    emit(g,m,c,x,y,z,q);
  }
  function line(a,b,r,c=old,m=timber,sides=8) {
    const v = V(...b).sub(V(...a)), center = V(...a).addScaledVector(v,.5);
    const g = new T.CylinderGeometry(r,r,v.length(),sides,1);
    const q = new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize());
    emit(g,m,c,center.x,center.y,center.z,q);
  }
  function loop(x,y,z,r,w,c=cord,m=matte,q=null,n=14) {
    emit(new T.TorusGeometry(r,w,3,n).rotateX(PI/2),m,c,x,y,z,q);
  }
  function shade(x,y,z,w,d) {
    emit(new T.PlaneGeometry(w,d).rotateX(-PI/2),contact,0xffffff,x,y+.004,z);
  }
  function turned(x,y,z,profile,n,m,c,variation=null) {
    const g = new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),n);
    const {position,uv} = g.attributes;
    if (m===cane) for (let i=0;i<uv.count;i++) {
      uv.setXY(i,uv.getX(i)*Math.max(2,Math.round(profile[1][0]*30)),position.getY(i)*6);
    }
    if (variation) {
      const colors = [];
      for (let i=0; i<position.count; i++) {
        const v = variation(i%profile.length,uv.getX(i));
        colors.push(v.r,v.g,v.b);
      }
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    }
    emit(g,m,c,x,y,z);
  }
  function basket(x,y,z,r,h,covered=true) {
    const c = pick([0xe1b777,0xe9be86,0xc59661]);
    shade(x,y,z,3*r,3*r);
    const wall = [[0,0],[r*.76,.005],[r,h],[r-.018,h],[r*.68,.017],[0,.017]];
    if (covered) wall.splice(4,2,[0,h-.017]);
    turned(x,y,z,wall,14,cane,c,(i)=>new T.Color().setScalar([.38,.52,1,.75,.52,.32][i]));
    loop(x,y+h,z,r,.012,c);
    loop(x,y+.025,z,r*.79,.01,cord);
  }
  function vessel(x,y,z,h,c,style='jar') {
    const profiles = {
      jar:[[0,0],[.31,0],[.31,.06],[.43,.33],[.48,.61],[.46,.77],[.39,.87],[.26,.92],[.29,.99],[.25,1],[.23,.93],[.21,.75],[0,.74]],
      bottle:[[0,0],[.2,0],[.2,.05],[.29,.29],[.3,.43],[.23,.57],[.10,.71],[.09,.89],[.13,.98],[.1,1],[.07,.91],[0,.77]],
      dish:[[0,0],[.5,0],[.52,.12],[.79,.26],[1.11,.73],[1.2,.97],[1.15,1],[1.05,.77],[.7,.37],[0,.28]],
    };
    const p = profiles[style];
    const drip = c==='sancai';
    turned(x,y,z,p.map(([r,v])=>[r*h,v*h]),drip?28:16,glazed,drip?0xffffff:c,(i,u)=>{
      const f = i>=p.length-2 && style!=='dish' ? .09 : i<=2 ? .57 : i<=4 ? .80 : 1;
      if (!drip) return new T.Color().setScalar(f*(i===7 ? .8 : 1));
      const wave = cos(6*tau*u+i*.3)+.48*sin(8*tau*u+i*.11);
      const color = i<3 ? 0xd6ae7e : wave>.54 ? 0x48633d : wave<-.3 ? 0xb36729 : 0xf6d99f;
      return new T.Color(color).multiplyScalar(f);
    });
    shade(x,y,z,h*1.44,h*1.25);
    if (style==='jar' && !drip && h>.361) {
      loop(x,y+h*.896,z,h*.344,h*.021,0xcea76c,matte,null,16);
      loop(x,y+h*.871,z,h*.389,h*.012,0x9f7e4d,matte,null,16);
    }
    if (style==='jar' && (drip || h>.39)) {
      const lid = drip ? 0xa7632f : 0xa77144;
      turned(x,y+h,z,[[0,0],[.29*h,0],[.28*h,.05*h],[.11*h,.09*h],[.09*h,.15*h],[0,.16*h]],14,drip?glazed:matte,lid);
    }
  }

  const clay = [0x99735b,0x634837,0x976133,0x593b2b,0x5b5544];
  const porcelain = [0xd9c9aa,0x809482,0xb8bd94,0xe3dbbc,0x7c8b78];
  const indigo = [0x344563,0x2e3d51,0x567e8f,0x81a7a4,0x456275];
  const reds = [0xa8382d,0xc8793a,0x815469,0x897051,0x566f64,0xc69742];
  const ivory = [0xe4c997,0xefe0b7,0xc9ae87];
  // A bolt cut to about one ordinary Tang cloth width, either hanging free
  // from the wooden rail or turning over the edge of the counter.
  function drape(x,y,z,w,h,c,over=0) {
    const g = new T.PlaneGeometry(1,1,16,12), a = g.attributes;
    for (let i=0; i<a.position.count; i++) {
      const u = a.uv.getX(i), v = 1-a.uv.getY(i);
      const d = Math.max(0,v*h-over);
      const ripple = .022*sin(6*PI*u+v*1.6)+.012*sin(11*PI*u+v*.42);
      a.position.setXYZ(i,w*(u-.5)+.013*sin(v*5.3),-d+.02*sin(6*u)*v*v,
        Math.min(over,h*v)+ripple*(.38+d/h)+.026*sin(PI*v));
      a.uv.setXY(i,u*3,v*3*h/w);
    }
    g.computeVertexNormals();
    emit(g,silk,c,x,y,z);
  }
  function bolt(x,y,z,c) {
    const r = .087, length = .55;
    emit(new T.CylinderGeometry(r,r,length,12).rotateX(PI/2),linen,c,x,y,z);
    const q = rot(PI/2);
    loop(x,y,z+.222,r,.009,0xf3d39a,matte,q,12);
    loop(x,y,z+.204,r,.004,0xb88d4a,matte,q,12);
    const rim = new T.Color(c).multiplyScalar(.57);
    loop(x,y,z+.276,.056,.0029,rim,matte,rot(PI/2),12);
    line([x,y,z+.258],[x,y,z+.295],.018,old);
  }
  function fold(x,y,z,c) {
    // Rounded edges go across the bolt width where the fabric turns back.
    const g = new T.BoxGeometry(.495,.065,.556,1,4,4);
    const p = g.attributes.position;
    for (let i=0; i<p.count; i++) {
      const a=p.getX(i), b=p.getY(i), d=p.getZ(i);
      const f = Math.max(0,(abs(d)-.20)/.078);
      p.setXYZ(i,a+.008*cos(14*d),b+.004*sin(8*d)+a*.01,d*(1-.029*f*(b/.033)**2));
    }
    g.computeVertexNormals();
    emit(g,linen,c,x,y,z,rot(0,.09*rand()-.045));
  }
  function fabrics(y,dyed) {
    const shades = dyed ? indigo : reds;
    for (const s of [-1,1]) {
      board(s*1.32,1,-.54,.07,2,.065);
      board(s*1.32,.06,-.48,.21,.12,.45,old);
    }
    line([-1.43,1.94,-.53],[1.43,1.94,-.53],.037,raw);
    for (let i=0;i<4;i++) drape(-.95+i*.633,1.969,-.515,.566,.92+.21*rand(),i===2 ? 0xe8c78a : shades[i]);
    drape(-.78,y+.014,.13,.57,.86,dyed?0x5c809c:0xc05246,.33);
    for (const s of [-1,1]) {
      for (let level=0;level<3;level++) for (let i=0;i<5-level;i++) {
        bolt(s*.77+(i-2+level*.5)*.18,y+.096+.153*level,.04+rand()*.08,pick(i===2 ? ivory : shades));
      }
    }
    for (let i=0;i<5;i++) fold(.023*sin(i),y+.035+.065*i,.015,pick(i%2?ivory:shades));
  }
  function ceramics(y,wine) {
    for (const s of [-1,1]) {
      board(s*1.13,1.13,-.49,.083,.76,.41,old);
      board(s*1.13,1.48,-.49,.15,.075,.49);
    }
    board(0,1.39,-.49,2.65,.065,.48);
    for (let i=0;i<7;i++) {
      const h = wine ? .32+rand()*.12 : .24+.12*rand();
      vessel(-1.05+i*.35,1.423,-.56+rand()*.115,h,pick(wine?clay:porcelain),wine || i%2 ? 'bottle' : 'jar');
    }
    for (let i=0;i<6;i++) {
      const special = !wine && i===3;
      vessel(-1.08+i*.43,y,-.173+rand()*.12,special ? .217 : .32+rand()*.11,special?'sancai':pick(clay));
    }
    for (let i=0;i<7;i++) {
      if (wine && i===3) vessel(.03,y,.28,.36,0xe5e3c1,'bottle');
      else {
        const c = pick(porcelain), jars = wine ? 1 : 1+Math.floor(rand()*4);
        const z = .208+rand()*.126;
        for (let j=0; j<jars; j++) vessel(-1.17+i*.39,y+.031*j,z,wine ? .078 : .118,c,'dish');
      }
    }
    if (wine) for (const s of [-1,1]) vessel(s*1.19,0,.49,.47,pick(clay));
  }
  function heap(x,y,z,r,c) {
    turned(x,y,z,[[r,0],[r*.85,.046],[r*.52,.109],[r*.26,.149],[0,.16]],16,grain,c);
    for (let k=0;k<14;k++) {
      const a = k*2.4, t = .12+rand()*.74;
      const g = new T.IcosahedronGeometry(.004+rand()*.005).scale(1.4,.86,1);
      emit(g,matte,c,x+r*t*cos(a),y+.16*(1-t*t**1.5),z+r*t*sin(a));
    }
  }
  function fruit(x,y,z,r,c) {
    for (let j=0;j<3;j++) {
      const radius = [r*.71,r*.38,0][j];
      const count = [11,6,1][j];
      for (let k=0;k<count;k++) {
        const a = tau*k/count + j*.44+.126*rand();
        const d = r*(.182+rand()*.032), tint = new T.Color(c).lerp(new T.Color(0xc87939),rand()*.32);
        const pear = c===0xd6a448 || c===0xa3ad55;
        const g = new T.SphereGeometry(d,7,4);
        if (pear) {
          const p = g.attributes.position;
          for (let i=0; i<p.count; i++) {
            const f = 1-.23*p.getY(i)/d;
            p.setXYZ(i,p.getX(i)*f,p.getY(i)*1.21,p.getZ(i)*f);
          }
          g.computeVertexNormals();
        }
        const fx = x+radius*sin(a), fy = y+.019+j*d*1.12, fz = z+radius*cos(a);
        emit(g,matte,tint,fx,fy,fz);
        if (j>0) line([fx,fy+d*.82,fz],[fx+.012,fy+d*1.36,fz-.004],.004,dark,timber,4);
        if (j===2) {
          const leaf = new T.SphereGeometry(1,7,3).scale(.038,.004,.011);
          emit(leaf,matte,0x6c762f,fx+.035,fy+d*1.25,fz,rot(.2,.4,-.2));
        }
      }
    }
  }
  function sack(x,z,h,c) {
    const r = .215;
    const profile = [[0,0],[.16,.007],[.216,.072],[.24,h*.52],[.203,h-.091],[r,h],[r*.97,h+.015],[r*.87,h-.034]];
    const g = new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),24);
    const p = g.attributes.position;
    for (let i=0;i<p.count;i++) {
      const a = Math.atan2(p.getX(i),p.getZ(i)), t = p.getY(i)/h;
      const f = 1+.049*sin(7*a+t)+.025*cos(4*a+4*t);
      p.setXYZ(i,p.getX(i)*f,p.getY(i)+.021*t*t*sin(4*a),p.getZ(i)*f);
    }
    g.computeVertexNormals();
    emit(g,linen,0xd1b78d,x,0,z);
    shade(x,0,z,.84,.85);
    heap(x,h-.022,z,r*.923,c);
  }
  function foods(y,type) {
    const colors = type===2 ? [0xc88b30,0x845f3a,0x7d733c,0x8e4424,0xd8b879]
      : type===3 ? [0xa8482f,0xd6a448,0xa3ad55,0xab693c,0xb1ae50]
        : [0xe0b34b,0xc7a670,0xf2d59d,0x7b4631,0xb0965c];
    for (let i=0;i<5;i++) {
      const x = (i-2)*.54, z = .108+.087*rand();
      const r = .221+rand()*.038, h=.123+.072*rand();
      basket(x,y,z,r,h);
      if (type===3) fruit(x,y+h,z,r,colors[i]);
      else heap(x,y+h-.014,z,r-.021,colors[i]);
      if (type===2) vessel(x,y,-.315+.05*rand(),.26+.23*rand(),pick(porcelain));
      else {
        basket(x,y,-.355,.223,.277);
        if (type===3) fruit(x,y+.277,-.355,.21,colors[(i+2)%5]);
        else heap(x,y+.26,-.355,.2,colors[(i+2)%5]);
      }
    }
    if (type===6) {
      sack(-.94,.473,.538,colors[0]);
      sack(-.41,.495,.421,colors[2]);
      sack(.98,.515,.46,colors[3]);
    }
    if (type===2) {
      // A rack of drying plant bundles tied together with cord.
      for (const s of [-1,1]) line([s*1.23,y,-.57],[s*1.23,1.85,-.57],.034,old);
      line([-1.36,1.8,-.57],[1.36,1.8,-.57],.026,raw);
      for (let i=0;i<10;i++) {
        const x = (i-4.5)*.247, b = 1.668+rand()*.06;
        line([x,1.83,-.57],[x,b,-.53],.006,cord,matte);
        line([x,b+.032,-.53],[x,b-.078,-.53],.018,cord,matte);
        for (let k=0;k<11;k++) {
          const a = k*2.4, f = .042+.057*rand();
          const dx = x+sin(a)*f, dz = -.53+cos(a)*f;
          const h = b-.109-.113*rand();
          line([x,b-.033,-.53],[dx,h,dz],.003,0x80724b,matte,4);
          const g = new T.SphereGeometry(1,6,3).scale(.019+rand()*.021,.058+rand()*.047,.008);
          emit(g,grain,pick([0x737138,0x886837,0x869456]),dx,h,dz,rot(-.48,a));
        }
      }
    }
  }
  function breads(y) {
    drape(.78,y+.014,.11,.55,.72,0xdfaa74,.35);
    for (let i=0;i<4;i++) {
      const x = (i-1.5)*.65;
      basket(x,y,.114,.299,.113);
      for (let j=0;j<3;j++) for (let k=0;k<3;k++) {
        const a = k*tau/3+.28*j, u = x+.147*sin(a), v = .114+.147*cos(a);
        const b = y+.12+.054*j;
        const c = pick([0xd5994f,0xcd8335,0xd3944e,0xe2ad68]);
        turned(u,b,v,[[0,0],[.109,.004],[.122,.018],[.114,.041],[.095,.049],[.086,.04],[0,.037]],11,grain,c);
        if (j===2) for (let l=0;l<7;l++) {
          const g = new T.OctahedronGeometry(.004).scale(.77,.84,1.35);
          emit(g,matte,0xffda91,u+.063*cos(l),b+.039,v+.063*sin(l));
        }
      }
      if (i===0) vessel(x,y,-.38,.36,pick(clay));
      else {
        basket(x,y,-.385,.212,.197);
        heap(x,y+.172,-.385,.189,0xe7c79a);
      }
    }
  }
  function stall(x,z,angle=0,variant=0) {
    place(x,z,angle);
    const y = .8+rand()*.054;
    shade(0,0,0,3.7,1.75);
    for (const s of [-1,1]) {
      for (const t of [-1,1]) {
        board(s*1.17,y/2-.024,t*.311,.103,y-.048,.102,old);
        board(s*1.17,.061,t*.311,.139,.122,.151,dark);
      }
      board(s*1.17,.278,0,.066,.077,.882,raw);
      board(0,y-.126,s*.319,2.621,.144,.079,old);
      board(0,y-.196,s*.323,2.643,.028,.089,raw);
      board(0,.28,s*.31,2.527,.063,.078,old);
    }
    for (let j=0;j<6;j++) board(0,y-.034,-.356+j*.148,2.842,.068,.144,raw);
    for (const s of [-1,1]) {
      board(0,y-.065,s*.439,2.847,.029,.036,old);
      for (const t of [-1,1]) {
        board(t*1.17,y-.249,s*.311,.149,.032,.145,raw);
        line([t*1.16,y-.32,s*.314],[t*.95,y-.132,s*.314],.036,old,timber,6);
        line([t*1.17,y-.12,s*.349],[t*1.17,y-.12,s*.369],.021,0x9e8156,metal);
      }
    }
    const type = variant%8;
    if (type===0 || type===7) fabrics(y,type===7);
    if (type===1 || type===5) ceramics(y,type===5);
    if (type===2 || type===3 || type===6) foods(y,type);
    if (type===4) breads(y);
  }

  function crate(x,y,z,w,d,h) {
    for (let i=0;i<4;i++) {
      for (const s of [-1,1]) {
        board(x,y+h*(i+.5)/4,z+s*(d/2-.018),w,h/4-.004,.036,old);
        board(x+s*(w/2-.018),y+h*(i+.5)/4,z,.036,h/4-.003,d-.072,raw);
      }
      board(x+w*((i+.5)/4-.5),y+h-.018,z,w/4-.003,.035,d-.066,raw);
    }
    for (const s of [-1,1]) {
      for (const t of [-1,1]) board(x+s*(w/2-.047),y+h/2,z+d*t/2,.077,h,.047,raw);
      const u = x+s*w*.28;
      for (const t of [-1,1]) {
        line([u,y+.02,z+t*(d/2+.009)],[u,y+h,z+t*(d/2+.009)],.011,cord,matte,5);
      }
      line([u,y+h,z-d/2-.02],[u,y+h,z+d/2+.02],.012,cord,matte,5);
    }
    shade(x,y,z,w*1.87,d*1.95);
  }
  function pile(x,z,angle=0) {
    place(x,z,angle);
    crate(-.382,0,-.144,.82,.77,.584);
    if (rand()<.47) {
      crate(-.411,.597,-.17,.654,.614,.42);
      basket(-.395,1.024,-.182,.235,.32,false);
    } else {
      basket(-.413,.593,-.171,.3,.37,false);
      vessel(.363,0,-.223,.681,pick(clay));
    }
    basket(.475,0,.39,.26,.43,false);
    vessel(-.086,0,.479,.342,pick(clay));
    vessel(-.496,0,.49,.312,pick(clay));
  }
  function cart(x,z,angle=0) {
    place(x,z,angle);
    shade(0,0,-.736,2.5,3.228);
    const axle = -.89, r=.635, h=.79;
    line([-.983,r,axle],[.983,r,axle],.075,dark);
    for (const s of [-1,1]) {
      const u = s*.795;
      loop(u,r,axle,.572,.064,old,timber,rot(0,0,PI/2),28);
      loop(u,r,axle,.616,.025,0x4b4238,metal,rot(0,0,PI/2),28);
      for (let j=0;j<16;j++) {
        const a = tau*j/16;
        line([u,r,axle],[u,r+.551*cos(a),axle+.551*sin(a)],.026,raw,timber,6);
      }
      line([u-.105,r,axle],[u+.105,r,axle],.129,raw);
      line([u+s*.084,r,axle],[u+s*.126,r,axle],.114,0x634634,metal);
      board(s*.473,.721,-.844,.096,.117,2.481,old);
      line([s*.469,.7,-.23],[s*.37,.116,2.162],.062,raw);
      board(s*.36,.111,2.088,.18,.217,.179,dark);
      for (let i=0;i<5;i++) board(s*.58,1.021,-1.944+i*.534,.066,.64,.091,raw);
      for (const b of [.915,1.21]) {
        board(s*.617,b,axle,.044,.104,2.32,old);
        board(0,b,axle+s*1.091,1.12,.096,.036,old);
      }
    }
    for (let j=0; j<7; j++) board((j-3)*.174,h,axle,.169,.07,2.336,raw);
    const base = h+.036;
    crate(0,base,-1.59,.934,.688,.453);
    crate(-.09,base+.465,-1.583,.692,.554,.367);
    if (rand()<.5) {
      for (let j=0;j<3;j++) for (let i=0;i<5-j;i++) {
        bolt(.18*(i-2+j*.5),base+.094+.152*j,-.855,pick(j ? reds : indigo));
      }
    } else {
      for (const s of [-1,1]) vessel(.244*s,base,-.89,.47,pick(clay));
    }
    for (const s of [-1,1]) basket(.247*s,base,-.271,.237,.53,false);
  }
  function well(x,z) {
    place(x,z,0);
    shade(0,0,0,2.84,2.84);
    // Rear workshops usually had shafts cut into earth. The mouths were
    // lost, so the timber curb and lifting frame are interpretive.
    const bank=[[.727,0],[.72,.073],[.684,.31],[.649,.574],[.627,.609],
      [.492,.609],[.473,.554],[.478,.426],[.46,.172],[.462,0]];
    const earth=new T.LatheGeometry(bank.map(([r,h])=>new T.Vector2(r,h)),48);
    const {position:p,uv}=earth.attributes, colors=[];
    for(let i=0;i<p.count;i++){
      const j=i%bank.length,a=tau*uv.getX(i),h=p.getY(i);
      const r=bank[j][0]+.009*sin(7*a+h*9)+.006*cos(13*a-h*7);
      p.setXYZ(i,r*sin(a),h+.007*sin(11*a)*h,r*cos(a));
      uv.setXY(i,2*uv.getX(i),h*1.8);
      const light=[.43,.84,1,.92,.82,.63,.38,.23,.14,.08][j]+.05*sin(17*a+h*5);
      colors.push(light,light,light);
    }
    earth.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    earth.computeVertexNormals();
    emit(earth,brick,0xffbc78,0,0,0);
    for(let i=0;i<8;i++){
      const a=i*tau/8,r=.561;
      const curb=new T.BoxGeometry(1,.094,.194);
      const {position,uv}=curb.attributes;
      for(let j=0;j<position.count;j++){
        position.setX(j,position.getX(j)*(2*(r+position.getZ(j))*Math.tan(PI/8)-.003));
        uv.setXY(j,position.getX(j)+i*.17,position.getZ(j)+position.getY(j));
      }
      curb.computeVertexNormals();
      emit(curb,timber,old,r*sin(a),.65,r*cos(a),rot(0,a));
    }
    turned(0,.025,0,[[0,0],[.55,0],[.55,.014],[0,.014]],24,glazed,0x152825);
    for (const s of [-1,1]) {
      board(.85*s,.874,0,.132,1.738,.145,old);
      board(.85*s,.131,0,.251,.252,.282,raw,null,brick);
      board(.85*s,1.71,0,.177,.081,.214,raw);
      for (const t of [-1,1]) line([s*.85,.078,t*.596],[s*.85,.989,0],.041,raw);
    }
    line([-1.03,1.516,0],[1.131,1.516,0],.071,raw);
    line([-.371,1.516,0],[.371,1.516,0],.124,old);
    for (let j=-7;j<=7;j++) loop(j*.032,1.516,0,.127,.015,cord,matte,rot(0,0,PI/2));
    board(1.058,1.405,0,.065,.354,.077,raw);
    line([1.07,1.283,0],[1.192,1.283,0],.031,raw);
    line([.165,1.506,.132],[.165,.073,.128],.014,cord,matte);
    vessel(-.666,0,.689,.465,pick(clay));
    vessel(.361,0,.883,.382,pick(clay));
  }
  return { stall,cart,well,pile,finish };
}

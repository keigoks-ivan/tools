import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Head space, in millimetres from the eye line. The fitted cap, combed layers
// and fine loose strands all share a single indexed buffer and material.
export function createWarriorHair(T, id, strandTexture) {
  const violet = id === 'violet', azure = id === 'azure', amber = id === 'amber', jade = id === 'jade';
  const { sin, cos, PI } = Math, smooth = T.MathUtils.smoothstep;
  const group = new T.Group(), clock = { value: 0 };
  group.name = id + '_warrior_hair';
  group.userData.update = t => { clock.value = t; };
  const pigment = { violet: 0x241a21, azure: 0x181921, amber: 0x38211a, jade: 0x1e1b1b }[id];
  const hair = new T.MeshStandardMaterial({
    color: pigment, side: T.DoubleSide, roughness: .73, envMapIntensity: .18, map: strandTexture,
  });
  hair.onBeforeCompile = shader => {
    shader.uniforms.hairTime = clock;
    shader.vertexShader = 'uniform float hairTime; attribute vec3 fibre; attribute vec3 brush; varying vec3 comb; varying vec3 lock; varying vec2 card;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      comb = normalMatrix * brush;
      lock = fibre;
      card = uv;
      float w = smoothstep(.08,.35,-position.y)*smoothstep(.05,.16,-position.z);
      transformed.x += .019*w*sin(hairTime*1.8+position.y*6.+position.x*5.);
      transformed.z += .012*w*cos(hairTime*1.4+position.y*7.);
    `);
    shader.fragmentShader = 'varying vec3 comb; varying vec3 lock; varying vec2 card;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      float phase = card.x*lock.y*4.4+.9*sin(11.*card.y+lock.x*5.);
      float band = sin(phase)+.56*sin(phase*1.46);
      float strands = 1.+.45*band*(1.-smoothstep(1.1,4.,fwidth(phase)));
      #ifdef USE_MAP
        vec2 sampleUv = vec2(.22+.56*lock.x+(card.x-.5)*min(.26,.016*lock.y), .04+.94*card.y);
        vec4 yarn = texture2D(map,sampleUv);
        strands *= clamp(.24+3.72*sqrt(yarn.r),.48,1.65)*(.62+.38*yarn.a);
      #endif
      float edge = smoothstep(0.,.24,min(card.x,1.-card.x));
      float value = (.62+.42*edge)*lock.z*strands;
      diffuseColor.rgb *= value;
      // A few millimetres of scalp show between the combed roots.
      if (lock.y>500.) {
        float veil = 1.-smoothstep(.0,.084,card.y+.01*band);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.19,.094,.068),.57*veil);
      }
    `).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      vec3 dir = normalize(comb);
      vec3 eye = normalize(vViewPosition);
      vec3 key = normalize(vec3(-.58,.62,.54));
      float d = dot(dir,normalize(key+eye)) + .13*(strands-1.);
      float gloss = exp(-64.*d*d)*max(.0,dot(normal,key));
      float rim = 1.-abs(dot(eye,normal));
      totalEmissiveRadiance += vec3(.82,.72,.66)*value*(.056*gloss+.042*rim*rim*rim);
    `);
  };
  hair.customProgramCacheKey = () => 'warrior-strands-1';

  const positions = [], uvs = [], fibres = [], brushes = [], indices = [];
  function point(p,u,v,seed,width,tone,dir) {
    positions.push(p.x*.001,p.y*.001,p.z*.001);
    brushes.push(dir.x,dir.y,dir.z);
    uvs.push(u,v);
    fibres.push(seed,width,tone);
  }
  function panel(n,row) {
    indices.push(n,n+row,n+1,n+1,n+row,n+row+1);
  }
  // Section heights track the silhouette of the skull under the hair.
  const sections = [[-90,54,85,-24],[-76,63,85,-54],[-60,70,83,-78],[-40,76,82,-96],[-20,80,83,-105],[0,81,82,-110],
    [25,82,86,-111],[55,82,84,-105],[80,78,75,-93],[100,69,60,-79],[118,51,42,-60],
    [130,29,20,-36],[135,0,-8,-8]];
  function skull(a,y,lift=0) {
    let i = 1;
    while (i < sections.length-1 && y > sections[i][0]) i++;
    const r = sections[i-1], s = sections[i], t = (y-r[0])/(s[0]-r[0]);
    const [h,w,f,b] = r.map((v,j) => v+t*(s[j]-v));
    const z = cos(a), top = smooth(h,70,135);
    return new T.Vector3(w*sin(a), h, (f+b+(f-b)*(z>0 ? z**.78 : z))*.5)
      .addScaledVector(new T.Vector3(sin(a),top*2,z).normalize(), lift);
  }
  function hairline(a) {
    const u = Math.abs(a);
    return (azure ? 77 : amber ? 69 : 72) + (azure ? 1 : 3)*sin(6*u) - 31*smooth(u,.28,1.03)
      - 49*smooth(u,.98,1.28) + 14*smooth(u,1.28,1.42) - 59*smooth(u,1.40,1.87) - 25*smooth(u,1.87,2.65);
  }
  for (let i=0; i<=24; i++) {
    const t=i/24;
    for (let j=0; j<=72; j++) {
      const a = (j/36-1)*PI;
      const p = skull(a,T.MathUtils.lerp(hairline(a),135,1-(1-t)**1.55),4);
      point(p,j/72,t,.5,580,.66,new T.Vector3(sin(a),1,-t));
      if(i<24 && j<72) panel(i*73+j,73);
    }
  }
  const center = new T.Vector3(0,23,-11);
  let sequence = 0;
  function curl(points,width,rows=20,guide=null) {
    const seed = (++sequence*.618033989)%1;
    const curve = new T.CatmullRomCurve3(points.map(p => p.isVector3 ? p : new T.Vector3(...p)));
    const sides = width<1.35 ? 1 : width<6 ? 2 : width<14 ? 4 : 5;
    const normal = new T.Vector3(), across = new T.Vector3(), wanted = new T.Vector3();
    for (let i=0;i<=rows;i++) {
      const t=i/rows, p=curve.getPoint(t), dir=curve.getTangent(t);
      if (typeof guide === 'function') guide(wanted,t);
      else if (guide) wanted.fromArray(guide);
      else wanted.subVectors(p,center);
      wanted.addScaledVector(dir,-wanted.dot(dir)).normalize();
      if (!i) normal.copy(wanted);
      normal.addScaledVector(dir,-normal.dot(dir)).normalize();
      if (normal.dot(wanted)<0) wanted.negate();
      normal.lerp(wanted,.27).normalize();
      across.crossVectors(dir,normal);
      const w=width*(.03+.97*smooth(t,0,.20))*(1.002-smooth(t,.48+seed*.24,1));
      const base = positions.length/3;
      for (let j=0;j<=sides;j++) {
        const u=j/sides, x=1.-u*2;
        const q=p.clone().addScaledVector(across,w*x).addScaledVector(normal,w*(1-x*x)*.24);
        point(q,u,1-t,seed,width,.72+.55*seed,dir);
        if(i<rows && j<sides) panel(base+j,sides+1);
      }
    }
  }
  const rise = azure ? 5 : amber ? 17 : 11;
  const part = violet ? .24 : amber ? -.21 : jade ? -.08 : 0;
  // Shorter hairs under the part keep the crown full as the sides separate.
  if (!azure) {
    for(let i=0;i<9;i++) {
      const u=(i-4)/4, x=part*76, lift=(amber?9:jade?-6:0)+sin(i*1.9)*2;
      curl([[x+u*9,78,70],[x+u*9,96+lift,81],[x*.79+u*11,110+lift,68],
        [x*.48+u*14,134+lift,41],[u*23,146+lift,4],[u*22,140,-42],[0,129,-51]],7,21);
    }
  }
  // A narrow fan at the temples transitions to a wider, lifted crown.
  for(let side of [-1,1]) {
    for(let i=0;i<37;i++) {
      const a=side*(i+.15)*PI/37 + part*(1-i/37);
      const u=Math.abs(a), y=hairline(a), front=smooth(cos(a),-.4,1.);
      const phase=sin(7.86*i+side), puff=rise+phase*2;
      const arc=[];
      for(let k=0;k<7;k++) {
        const t=k/6, r=sin(t*PI*.85);
        const turn=side*(azure ? .13 : .42)*front*r + .06*phase*r;
        arc.push(skull(a+turn, T.MathUtils.lerp(y+3+phase*1.8,133,1-(1-t)**1.33), 1+(puff+3)*r));
      }
      arc.push([side*13,140,-33]);
      curl(arc,9.5+phase*2,20);
      if (i%2===0 || front>.7) {
        const loose=arc.map((v,k)=>k<7 ? v.clone().add(new T.Vector3(side*4,4+4*phase,5*cos(a))) : v);
        curl(loose,.27+.13*front,17);
      }
      if(u<1.53) {
        for (let j=0;j<4;j++) {
          const b=a+j*.019, root=hairline(b), wave=cos(i*3+j*1.5);
          curl([skull(b,root-1.2+wave*1.8,2.2),skull(b+side*.008,root+2+wave*2,5),
            skull(b+side*.063,root+8,9),skull(b+side*.12,root+21,10)],.097+phase*.038,6);
        }
      }
    }
    if (!azure) {
      const sweep = violet ? side===-1 : side===1;
      for(let i=0;i<13;i++) {
        const t=i/12, f=sin(i*2.02+side), x=part*76, offset=(amber?10:jade?-7:-2)+f*(amber?6:2.5);
        const bridge=[[x+side*t*34,77+1.2*f,71-11*t],[x+side*(t*36+6),93+offset,84-t*10],
          [x*.8+side*(t*44+10),112+offset+3*f,70-15*t],[x*.42+side*(t*60+5),132+offset-10*t,45-18*t],
          [side*t*66,148+offset-24*t,3],[side*t*46,139-16*t,-46],[side*12,138,-72]];
        curl(bridge,7.5+2*f,20);
        curl(bridge.map(([x,y,z],k)=>[x+6*f,y+4*cos(k*1.32+i),z+6]),.24,21);
      }
      for(let i=0;i<17;i++) {
        const t=i/16, f=sin(i*2.37+side), end=(sweep ? 25 : 37)+f*3;
        const path=[[part*72,76+24*t,72-15*t],[side*24+part*70,89+rise*.46+6*f+11*t,80-12*t],
          [side*(43+17*t),63+f*6+23*t,80-17*t],[side*(61+12*t),40+f*4+22*t,68-10*t],
          [side*(74+11*t),end+t*20,47-6*t],[side*(87+t*6),end+4+14*t,19-13*t],
          [side*86,48+f*8,-14],[side*56,74,-79]];
        curl(path,i%3===0 ? 5.5 : .24+.11*f,27);
      }
      for(let i=0;i<(amber ? 34 : 14);i++) {
        const f=cos(i*2.64), lift=sin(i*4.15), spread=(amber ? 15 : 7)*(1+lift);
        const ear = 33+14*f;
        curl([[part*64,88,69],[side*50,97+19*f,73],
          [side*(79+spread*.36),52+19*f,57+7*f],[side*(96+spread),ear,27+8*lift],
          [side*(98+spread),ear+14+lift*10,-22+8*f],[side*(71+spread),48+24*f,-54]],.18+.11*f,20);
      }
      // Fine trailing curls catch the light between the more cohesive locks.
      for (let i=0;i<17;i++) {
        const c=sin(1.47*i+side), f=cos(4.62*i), fall=(amber?9:26)+c*5;
        const path=[[part*70,79+5*f,75],[side*(27+5*f)+part*70,81+12*c,85-4*f],
          [side*(44+5*c),55+11*f,83-7*c],[side*(56+7*f),34+10*c,76-4*c],
          [side*(67+6*f),12+12*c,58-6*f],[side*(80+13*c),-fall,36+15*f]];
        curl(path,.18+.06*f,22,[side*.3,0,1]);
      }
    }
    // Locks rise from the nape behind each ear, softening the cap boundary.
    for (let i=0;i<10;i++) {
      const f=sin(2.01*i), t=i/10, a=1.6+.58*t, drift=cos(i*4.45);
      const start=skull(side*a,hairline(a)-3,3);
      const arc=[start,skull(side*a,start.y+11,6),
        skull(side*(a+.02),start.y+25,8+f),[side*(88-9*t),17+9*f,-20-51*t],
        [side*(83-14*t),49+7*drift,-32-41*t],[side*68,89,-55],[side*21,138,-51]];
      curl(arc,8+1.4*f,18);
      curl([[side*74,37,-25],[side*(89+f*4),9,-22+5*drift],
        [side*(86+9*drift),-44,-22+7*f],[side*(76+f*11),-83+17*f,-42+20*drift]],.23+.12*f,17);
    }
    for(let i=0;i<18;i++) {
      const f=sin(i*3.68), t=cos(i*1.65), drop=azure?16:42;
      curl([[side*71,65,54],[side*(78+4*f),42,52+5*t],[side*(80+5*f),12,37+7*t],
        [side*(78+3*t),-drop*.43,29+9*f],[side*(77+6*f),-drop-13*t,24+12*f]],i%6===0?1.4:.19,18,[side,.1,.7]);
    }
    // Vary the length and curl of the stray locks in front of the ears.
    for(let i=0;i<(azure ? 6 : amber ? 45 : 29);i++) {
      const f=sin(i*2.08+side), t=cos(i*3.66-side), len=(jade ? 111 : amber ? 43 : 68)+f*16;
      if (azure) {
        curl([[side*70,55,51],[side*78,36,43+3*f],[side*81,17,35+2*t],[side*(78+f*3),-9+6*f,29+5*t]],.25,16);
      } else {
        const drift=side*(f*5+3*t), width=i%13===0 ? .43 : .15+.08*t;
        const curlOut = amber ? 9*f : violet ? 4 : -1;
        const spread = (i%4)*.23;
        curl([[part*76,83,74],[side*(32+6*f),84+10*t,83-7*t],[side*(43+11*f),63+8*f,79-6*t],
          [side*(55+9*f+11*spread),34+8*f,76-6*t-12*spread],[side*(66+curlOut+13*spread)+drift,6+5*t,61-7*t-18*spread],
          [side*(77+8*spread)+drift,-len*.49,51-8*t-24*spread],[side*(83+f*13+curlOut),-len,35+t*15-22*spread]],width,25,[side*.6,0,1]);
      }
    }
  }
  function knot(x,y,z,w,h,d) {
    const start=positions.length/3;
    for(let i=0;i<=12;i++) for(let j=0;j<=24;j++) {
      const a=j*PI/12, b=i*PI/12;
      const p=new T.Vector3(x+w*cos(a)*sin(b),y+h*cos(b),z+d*sin(a)*sin(b));
      point(p,j/24,i/12,.5,160,.55,new T.Vector3(cos(a)*cos(b),-sin(b),sin(a)*cos(b)));
      if(i<12 && j<24) panel(start+i*25+j,25);
    }
  }
  const ornaments = new Map();
  function add(color,g) {
    if (!ornaments.has(color)) ornaments.set(color,[]);
    ornaments.get(color).push(g);
  }
  function gem(color,x,y,z,w,h,d,angle=0) {
    add(color,new T.SphereGeometry(1,14,10).scale(w,h,d).rotateZ(angle).translate(x,y,z));
  }
  function wire(color,path,radius) {
    add(color,new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p))),14,radius,6));
  }
  const metal = azure ? 0xb1bec6 : 0xe3b16a;
  if (azure || amber) {
    knot(0,158,-38,amber?42:34,amber?44:35,amber?32:27);
    for (let i=0;i<24;i++) {
      const a=i*PI/12, w=amber ? 49 : 38;
      const path=Array.from({length:10},(_,k)=>{
        const u=k/9*PI*2, r=w*(.67+.34*cos(u)), angle=a+.59*sin(u);
        return [r*cos(angle),158+r*sin(angle),-38+sin(u)*w*.82];
      });
      curl(path,14,26);
      if(amber) curl(path.map(([x,y,z],k)=>[x*1.15,y+9*sin(k+a),z+12*cos(k+a)]),.42,25);
    }
    if(azure) {
      add(metal,new T.CylinderGeometry(33,38,29,36).translate(0,153,-16));
      for(let y of [140,144,163,168]) add(metal,new T.TorusGeometry(37-(y-140)*.16,1.65,6,36).rotateX(PI/2).translate(0,y,-16));
      for(let s of [-1,1]) {
        wire(metal,[[0,146,22],[11*s,159,20],[22*s,158,15],[15*s,151,19],[11*s,154,20]],1.8);
        wire(metal,[[7*s,146,21],[14*s,149,20],[27*s,157,8],[33*s,155,-6],[28*s,150,6]],1.25);
        wire(metal,[[0,146,22],[7*s,153,22],[0,162,20]],.8);
      }
      gem(0x48737c,0,153,21,5,7,3);
      for(let i=0;i<5;i++) knot(0,115-32*i,-81-38*smooth(i,0,2),15,25,10);
      for(let i=0;i<9;i++) {
        const path=Array.from({length:22},(_,k)=>{
          const a=k*1.06+i*2.094, z=k*10;
          return [sin(a)*13+(i-4)*2,155-z,-61-65*smooth(z,0,82)+cos(a)*6+21*smooth(z,150,210)];
        });
        curl(path,9.5,51,[0,0,-1]);
      }
    } else {
      for(let j=0;j<3;j++) add(0xc96426,new T.TorusGeometry(45+j,4,8,42).rotateX(1.41).rotateZ(-.23+j*.16).translate(0,162,-21));
      // Two folded ties stream behind the head. Taper and twist the cloth at the ends.
      for (const s of [-1,1]) {
        const path = [[33*s,158,6],[53*s,151,-9],[78*s,142,-53],
          [99*s,112,-82],[105*s,81,-123],[131*s,61,-158],[142*s,17+s*31,-171]];
        const band = new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p))),32,1,10);
        const {position}=band.attributes;
        for(let i=0;i<=32;i++) {
          const row=i*11, mid=new T.Vector3().fromBufferAttribute(position,row)
            .lerp(new T.Vector3().fromBufferAttribute(position,row+5),.5);
          const t=i/32, phi=t*6.3+.6*s, width=10+2.3*sin(t*9);
          const along=new T.Vector3().fromBufferAttribute(position,row).sub(mid).normalize();
          const across=new T.Vector3().fromBufferAttribute(position,row+2).sub(mid);
          across.addScaledVector(along,-along.dot(across)).normalize();
          for(let j=0;j<=10;j++) {
            const a=j*PI/5, d=width*cos(a), h=sin(a)+2.3*cos(a*3);
            const v=mid.clone().addScaledVector(along,d*cos(phi)-h*sin(phi)).addScaledVector(across,d*sin(phi)+h*cos(phi));
            position.setXYZ(row+j,v.x,v.y,v.z);
          }
        }
        band.computeVertexNormals();
        add(0xc96426,band);
      }
    }
  }
  if (violet || jade || amber) {
    const length=violet ? 552 : jade ? 449 : 287;
    for(let i=0;i<34;i++) {
      const a=i*PI/17, x=cos(a), z=sin(a), f=sin(i*1.92), g=cos(i*2.14);
      const bias=jade ? 0 : violet ? -52 : 32;
      const arc=jade ? [[20*x,118,-34],[61*x,95,-74-20*z],[82*x,51,-84-34*z],[91*x,-2,-90-39*z]]
        : [[24*x,122,-38],[29*x+bias*.4,161+z*19,-62],[bias*.81+42*x,174+z*29,-95],
          [bias+50*x,163+z*31,-128-z*14],[bias+56*x,121+z*17,-163-z*34]];
      for(let k=1;k<=6;k++) {
        const t=k/6;
        arc.push([bias+(jade ? 94 : 64)*x+sin(k*1.26+f)*18*t,
          (jade ? 0 : 121)-t*(length+49*f), (jade ? -104 : -181)-t*90-z*49+sin(k+g)*24*t]);
      }
      const guide = jade ? [x,.2,-z] : (v,t) => {
        const angle=smooth(t,.18,.43)*PI/2;
        v.set(x,z*cos(angle),-z*sin(angle));
      };
      curl(arc,18+3*f,38,guide);
      curl(arc.map(([px,py,pz],k)=>[px+x*12+sin(k+a)*7,py+g*11,pz-z*8]),.39+.21*g,30,guide);
    }
  }
  if (violet) {
    knot(-6,139,-42,34,26,43);
    add(0x42254b,new T.TorusGeometry(34,8,9,32).rotateX(1.14).translate(-5,147,-40));
    for(let j=-3;j<=3;j++) {
      const a=j*.42, x=sin(a), y=cos(a), z=34-Math.abs(j)*3;
      gem(metal,21*x,140+16*y,z,6,18,2,-a);
      wire(metal,[[6*x,140+6*y,z+2],[19*x,140+19*y,z+3],[35*x,140+34*y,z]],.65);
      wire(metal,[[0,140,z],[19*x-6*y,140+19*y+6*x,z+2],[36*x,140+34*y,z],[19*x+6*y,140+19*y-6*x,z+2],[0,140,z]],1);
    }
    for(let s of [-1,1]) wire(metal,[[0,140,38],[27*s,137,35],[41*s,148,28],[53*s,144,16],[48*s,139,20]],1.4);
    wire(metal,[[0,123,13],[0,133,35],[0,145,38]],2.8);
    gem(0x9c6899,0,142,38,6,7,4);
  }
  if(jade) {
    // Half of the loose hair winds into a tilted knot above the jade pin.
    knot(-14,147,-52,37,27,32);
    for(let i=0;i<16;i++) {
      const f=cos(i*2.1);
      const a=i*PI/8;
      const path=[[-33,117,-35],[-49-3*cos(a),139+14*cos(a),-41+22*sin(a)],
        [-32,151+30*cos(a),-52+36*sin(a)],[-8,153+27*cos(a),-56+37*sin(a)],
        [18,145+22*cos(a),-59+35*sin(a)],[32+7*cos(a),126+17*cos(a),-61+23*sin(a)],[25,110,-64]];
      curl(path,10+2*f,24,[0,cos(a),sin(a)]);
      curl(path.map(([x,y,z],k)=>[x+f*8,y+6*sin(k+i),z+8]),.24,22);
    }
    for(let i=0;i<8;i++) {
      const a=i*PI/4;
      const path=[[-26,116,-45],[-48,131+13*cos(a),-49+17*sin(a)],
        [-57,148+17*cos(a),-49+26*sin(a)],[-43,165+18*cos(a),-50+28*sin(a)],[-20,150,-40]];
      curl(path,9,18);
    }
    wire(metal,[[35,83,27],[86,118,28],[112,145,29]],1.3);
    for(let j=0;j<8;j++) {
      const d=j*3;
      wire(metal,[[78+d,110+d,28],[89+d,112+d,29],[98+d*.58,118+d,27]],.74);
      wire(metal,[[78+d,110+d,28],[80+d,119+d,31],[77+d*1.25,130+d*.6,29]],.67);
    }
    wire(metal,[[56,110,25],[75,105,32],[97,117,30],[103,109,26],[88,103,26]],1.1);
    gem(0x65aa92,79,108,34,6,9,6,-.59);
    for(let k=0;k<9;k++) gem(metal,89+k*.8,103-k*4,27,1.4,2,1.4);
    gem(0x65aa92,96,62,27,3,7,3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  g.setAttribute('fibre',new T.Float32BufferAttribute(fibres,3));
  g.setAttribute('brush',new T.Float32BufferAttribute(brushes,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  group.add(new T.Mesh(g,hair));
  for (const [color,parts] of ornaments) {
    const batch=mergeGeometries(parts);
    batch.scale(.001,.001,.001);
    group.add(new T.Mesh(batch,new T.MeshStandardMaterial({
      color, metalness: color===metal ? .78 : .17, roughness: color===metal ? .29 : .46,
    })));
    for (const part of parts) part.dispose();
  }
  return group;
}

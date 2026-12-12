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

const pearl=0xd2d8e1, steel=0x8092a9, alloy=0x495d75, graphite=0x222d40, carbon=0x0d1421;
const ember=0xff6321, ice=0x96f5ff;
const mix=THREE.MathUtils.lerp, smooth=THREE.MathUtils.smoothstep;
const {sin,cos,PI}=Math;
const tau=2*PI;

// The bright horizon and the sun move across curved metal and smoked glass
// as the aircraft banks. Evaluate them in world space for all the escorts.
function finish(map, canopy=false) {
  const material=new THREE.MeshPhongMaterial({
    vertexColors:true,side:THREE.DoubleSide,map,bumpMap:map,bumpScale:.006,
    specular:canopy?0xffdfae:0x747781,shininess:canopy?154:83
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
        float coat = .12+.46*diffuseColor.r;
        outgoingLight = outgoingLight*.77 + sky*(coat+grazing*.72);
        outgoingLight += vec3(.37,.62,1.)*grazing*.19;
      `}
      #include <opaque_fragment>`);
  };
  return material;
}

export function createFighter(leader) {
  const ship=new THREE.Group();
  ship.name='Interceptor 07';
  // Distant escorts share the leader's finishes but need fewer subdivisions.
  const hull=surface(ship,leader?.children[0].material??finish(plating()),leader);
  const glass=surface(ship,leader?.children[1].material??finish(null,true),leader);
  const light=surface(ship,leader?.children[2].material??new THREE.MeshBasicMaterial({
    vertexColors:true,side:THREE.DoubleSide
  }),leader);

  // Elliptical stations with overlapping fairings. Each skin strip can also
  // follow a curved boundary on the parent shell without flattening it.
  function shell(profile){
    return (color,from=0,to=1,left=-PI,right=PI,lift=0,material=hull,rows=16,cols=40)=>{
      material.patch(color,cols,rows,(u,v)=>{
        const t=mix(from,to,v);
        const [x,y,z,width,height]=profile(t);
        const a=mix(typeof left==='function'?left(t):left,typeof right==='function'?right(t):right,u);
        const r=width+lift,h=height+lift;
        return [x+r*sin(a), y+h*cos(a),z,a*.78,z,.65+.35*smooth(cos(a),-.48,.94)];
      });
    };
  }
  const fuselage=shell(t=>{
    const f=sin(PI*t);
    return [0,.072-.24*(1-t)**3,-6.83+10.52*t,
            .034+f*(.55+1.22*t),.025+f*(.37+.52*t)];
  });
  fuselage(steel);
  fuselage(graphite,0,.18,-PI,PI,.006,hull,6);
  fuselage(ember,.167,.18,-PI,PI,.012,hull,2);
  fuselage(pearl,.18,.82,-1.1,1.1,.009,hull,16,20);
  fuselage(graphite,.196,.75,t=>-1.14+.36*sin(t*PI),t=>1.14-.36*sin(t*PI),.02);

  const cockpit=shell(t=>[0,.285+.3*t,-4.89+4.93*t,.035+.582*sin(PI*t)**.8,.04+.67*sin(PI*t)**.91]);
  cockpit(carbon,0,1,-1.86,1.86,.026,hull,24,24);
  cockpit(0x995220,.042,.896,-1.39,1.39,.039,glass,24,28);
  for(const t of [.31,.75]) {
    cockpit(carbon,t-.013,t+.013,-1.46,1.46,.056,hull,2,28);
    cockpit(steel,t-.012,t-.008,-1.44,1.44,.058,hull,1,28);
  }
  const spine=shell(t=>[0,.616-.45*t*t,-.81+t*4.14,.028+.44*(1-t*t),.013+.32*(1-t*t)]);
  spine(alloy,0,1,-1.74,1.74,0,hull,18,16);
  spine(pearl,.01,.57,-.65,.65,.009,hull,10,8);
  for(let i=0;i<10;i++) {
    const t=.42+i*.044;
    spine(carbon,t,t+.033,-1.05,1.05,.017,hull,1,12);
    spine(steel,t,t+.008,-1.09,1.09,.023,hull,1,12);
  }
  spine(ice,.86,.95,-.58,.58,.022,light,3,8);

  for(const s of [-1,1]) {
    // A swept, cambered wing rolls upward into the tip. Its chord, thickness
    // and leading-edge sweep change continuously from shoulder to tip.
    function wing(u,v,lift,under=false) {
      const x=.42+4.99*u;
      const front=-4.16+10.65*u-3.83*u*u;
      const rear=2.72+1.07*u+.43*sin(PI*u);
      const z=mix(front,rear,v);
      const chord=Math.max(.001,sin(v*PI));
      const thickness=.028+(.058+.41*(1-u)**2)*Math.sqrt(chord)*(1.23-v*.57);
      const y=.057-.41*u+.46*u**8+.1*sin(v*PI)+(under?-thickness:thickness)+lift;
      return [s*x,y,z,x,z,.48+.52*smooth(u,.22,.39)];
    }
    function foil(color,a,b,leading,trailing,rise,mat=hull,n=17,m=5){
      mat.patch(color,n,m,(i,j)=>{
        const u=mix(a,b,i);
        const start=typeof leading==='number'?leading:leading(u);
        const end=typeof trailing==='number'?trailing:trailing(u);
        return wing(u,mix(start,end,j),rise);
      });
    }
    foil(alloy,0,1,0,1,0,hull,32,22);
    hull.patch(graphite,26,14,(u,v)=>wing(u,v,0,true));
    for(const v of [0,1]) hull.patch(steel,32,1,(u,h)=>wing(u,v,-.056*h));
    hull.patch(graphite,16,1,(v,j)=>wing(1,v,0,!!j));
    foil(pearl,.012,.996,.022,.685,.018,hull,36,14);
    foil(graphite,.016,.998,.054,.124,.033,hull,34,3);
    foil(ember,.025,.998,.063,.088,.04,hull,36,2);
    foil(graphite,.26,.99,.703,.976,.012,hull,22,8);
    foil(steel,.3,.626,.728,.967,.025,hull,12,5);
    foil(steel,.638,.94,.728,.916,.025,hull,11,5);
    foil(ice,.667,.916,.936,.961,.025,light,9,1);
    foil(ember,.706,.786,.126,.687,.032,hull,6,8);
    foil(ember,.682,.692,.126,.687,.032,hull,2,8);
    foil(graphite,.797,.864,.126,.688,.032,hull,4,8);
    foil(steel,.29,.56,.364,.684,.027,hull,10,6);
    foil(graphite,.565,.577,.149,.678,.032,hull,1,7);
    foil(steel,.867,.97,.146,.645,.028,hull,6,6);
    for(const u of [.39,.61,.86]) {
      foil(graphite,u,u+.012,.688,.988,.032,hull,1,5);
      foil(steel,u+.002,u+.009,.731,.884,.041,hull,1,3);
    }
    for(let i=0;i<7;i++) {
      const x=.344+i*.024;
      foil(graphite,x,x+.013,.42,.614,.036,hull,1,4);
    }
    const tip=shell(t=>[s*(5.33+.12*t),.067-.008*t,1.95+t*2.36,.012+.102*sin(t*PI),.016+.123*sin(t*PI)]);
    tip(graphite,0,1,-PI,PI,0,hull,10,12);
    tip(ice,.54,.84,-1.95,1.95,.008,light,5,10);
    tip(ember,.38,.46,-PI,PI,.008,hull,2,12);

    const x=s*1.1;
    const engine=shell(t=>{
      const r=.015+.825*(1-(1-t)**3)+.11*sin(PI*t)-.1*t**5;
      return [s*(.76+.34*smooth(t,0,.58)),.04-.04*t,-3.3+t*6.19,r,.914*r];
    });
    engine(graphite,0,1,-PI,PI,0,hull,24);
    engine(pearl,.03,.886,-1.14,1.14,.021,hull,22,24);
    engine(alloy,.06,.85,-.57,.57,.035,hull,18,12);
    engine(ember,.236,.52,-.116,.116,.048,hull,10,4);
    engine(carbon,.547,.863,-.38,.38,.046,hull,8,14);
    for(let i=0;i<9;i++) {
      const t=.556+i*.034;
      engine(steel,t,t+.019,-.34,.34,.064,hull,2,8);
    }
    for(const side of [-1,1]) {
      engine(graphite,.225,.86,side*.614,side*.704,.033,hull,14,3);
      engine(steel,.502,.844,side*.634,side*.676,.04,hull,9,2);
      engine(ice,.704,.815,side*.64,side*.669,.052,light,4,2);
    }
    engine(ember,.856,.887,-1.18,1.18,.037,hull,2,24);
    engine(steel,.904,.928,-PI,PI,.012,hull,2);
    engine(alloy,.942,.996,-PI,PI,.01,hull,3);

    // Split swept tail with a thin machined leading edge and inset rudder.
    function fin(u,v,side,extra) {
      const x=1.46+1.75*u-.39*u*u;
      const z=mix(-.36+3.76*u-.23*u*u,3.04+1.04*u-.3*u*u,v);
      const y=.085+1.28*u+.46*u**3;
      const d=.014+.115*Math.sqrt(Math.max(0,sin(v*PI)))*(1-.82*u);
      return [s*(x+side*(d+extra)),y,z,y,z,.55+.45*smooth(u,0,.54)];
    }
    for(const side of [-1,1]) {
      function blade(color,a,b,l,r,lift,mat=hull,rows=10){
        mat.patch(color,rows,8,(i,j)=>fin(mix(a,b,i),mix(l,r,j),side,lift));
      }
      blade(graphite,0,1,0,1,0,hull,20);
      blade(pearl,.04,.925,.052,.737,.012);
      blade(steel,.16,.93,.77,.963,.012);
      blade(ember,.817,.933,.046,.738,.021,hull,4);
      blade(ember,.76,.777,.046,.738,.021,hull,2);
      blade(graphite,.09,.416,.058,.736,.026);
      // Painted chevron and recognition stripe on the canted tail.
      for(let n=0;n<3;n++) {
        const a=.486+n*.062;
        hull.patch(graphite,3,5,(i,j)=>fin(a+.029*i+.075*Math.abs(j-.5),.155+.457*j,side,.025));
      }
      blade(ice,.48,.764,.943,.972,.02,light,5);
    }
    for(const v of [0,1]) hull.patch(steel,20,1,(i,j)=>fin(i,v,2*j-1,0));
    hull.patch(steel,1,8,(i,j)=>fin(1,j,2*i-1,0));

    function band(mat,tint,r,z,r2,z2,split=false){
      const pieces=split?24:1;
      for(let i=0;i<pieces;i++){
        mat.patch(tint,split?2:48,1,(u,v)=>{
          const theta=tau*(i+u*(split?.88:1))/pieces;
          const radius=mix(r,r2,v);
          return [x+radius*sin(theta),radius*cos(theta),mix(z,z2,v),theta,mix(z,z2,v)];
        });
      }
    }
    band(hull,carbon,.72,2.64,.61,3.78);
    band(hull,graphite,.779,2.77,.78,3.06);
    band(hull,steel,.784,2.82,.784,2.88);
    band(hull,graphite,.78,3.06,.65,3.14);
    band(light,ice,.689,3.1,.689,3.18);
    band(hull,alloy,.75,3.19,.685,3.79,true);
    band(hull,steel,.717,3.58,.694,3.76,true);
    band(hull,carbon,.723,3.55,.72,3.58);
    band(hull,steel,.755,3.19,.748,3.26,true);
    band(hull,pearl,.685,3.79,.601,3.82,true);
    band(hull,graphite,.61,3.82,.54,3.72);
    band(light,0x327de3,.55,3.736,.515,3.74);
    band(light,ice,.515,3.74,.461,3.737);
    band(light,0x2d60b0,.461,3.737,.40,3.72);
    band(light,ice,.40,3.72,.35,3.73,true);
    band(light,0xffffff,.353,3.721,0,3.72);
  }
  hull.finish();
  glass.finish();
  light.finish();
  addExhaust(ship);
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
        gl_FragColor = vec4(color,falloff*cells*(.64+.32*power));
      }`
  });
  const cone = new THREE.CylinderGeometry(.08,.47,1,32,1,true);
  cone.translate(0,.5,0);
  cone.rotateX(Math.PI/2);
  const engines = [-1,1].map(s => {
    const glow = new THREE.Sprite(halo);
    glow.position.set(s*1.1,0,3.97);
    const plume = new THREE.Mesh(cone,jet);
    plume.position.set(s*1.1,0,3.82);
    ship.add(glow,plume);
    return { glow, plume };
  });
  ship.userData.update = (time, boost = 0) => {
    jet.uniforms.power.value = boost;
    engines.forEach(({glow,plume},i) => {
      const wave = .055*Math.sin(time*52+i) + .04*Math.cos(time*39+i);
      glow.scale.setScalar(3.85 + 1.05*boost + wave);
      plume.scale.z = (1.48 + 3.25*boost)*(1 + wave);
    });
  };
  ship.userData.update(0);
}

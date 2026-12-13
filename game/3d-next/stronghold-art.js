import { createChapterSky } from './chapter-sky.js?v=20261213c';

// Coordinates in march-props. All of the campaign textures remain owned by
// the march world, including when a match is restarted or abandoned.
const atlas = {
  roof: [1024,512,512,256], eave: [1024,768,512,128], tile: [1024,896,512,128],
  window: [1536,256,170,256], paper: [1920,1568,32,32], upper: [1536,0,512,512], wood: [1536,512,256,256], red: [1792,512,256,256],
  slab: [1536,768,256,256], relief: [1792,768,256,256], crate: [768,1024,256,256],
  bark: [1920,1600,128,96], blossom: [1408,1280,256,256], branch: [1664,1280,256,256],
  gold: [1952,1568,32,32], tarp: [1152,1280,256,256],
};

const tau = 2 * Math.PI;
const sides = [-1, 1];

// Thin nearby scenery with screen-space dithering when the chase camera
// brushes a tower, canopy or flag. Keep depth writes for the rest of the set.
const cameraFade = /* glsl */`
  if (gl_FragCoord.w > .31 || propVisibility < 1.) {
    float coverage = min(propVisibility, smoothstep(1.1,3.23,1./gl_FragCoord.w));
    float threshold = fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.005837))));
    if (coverage <= threshold) discard;
  }
`;

function roadDistance(layout) {
  const [home, west, east, keep] = layout.sites;
  const lanes = [[home,west],[home,east],[west,keep],[east,keep],[west,east]].map(([a,b]) => {
    const dx = b.x-a.x, dz = b.z-a.z, length2 = dx*dx + dz*dz;
    return (x,z) => {
      const t = Math.max(0, Math.min(1, ((x-a.x)*dx + (z-a.z)*dz)/length2));
      return Math.hypot(x-a.x-t*dx,z-a.z-t*dz);
    };
  });
  return (x,z) => {
    let d = Math.abs(x)-5.25;
    for (const site of layout.sites) d = Math.min(d, Math.hypot(x-site.x,z-site.z)-site.radius-1.5);
    for (const lane of lanes) d = Math.min(d, lane(x,z)-2.95);
    return d;
  };
}

// Bake the widths of the connecting paths, contact shadows, and lamp pools
// into one mesh. The collision surface stays flat right out to the parapet.
function courtyard(T, layout, distance, stone, surface) {
  const { minX, maxX, minZ, maxZ, obstacles } = layout;
  const width = maxX-minX+16, depth = maxZ-minZ+16;
  const floor = new T.PlaneGeometry(width,depth,Math.round(width*.75),Math.round(depth*.75));
  floor.rotateX(-Math.PI/2).translate((minX+maxX)/2,0,(minZ+maxZ)/2);
  floor.deleteAttribute('normal');
  floor.deleteAttribute('uv');
  const field = [], p = floor.attributes.position;
  for (let i=0; i<p.count; i++) {
    const x=p.getX(i), z=p.getZ(i);
    const wall = Math.min(x-minX,maxX-x,z-minZ,maxZ-z);
    let shade = 0.38 + 0.62*Math.max(0,Math.min(1,wall*0.24));
    let lamp = 0;
    for (const prop of obstacles) {
      const dx = (x-prop.x)/prop.radius, dz = (z-prop.z)/prop.radius;
      if (dx < -6 || dx > 4 || dz < -4 || dz > 10) continue;
      const d = dx*dx+dz*dz;
      const height = prop.kind === 'maple' ? 3 : prop.kind === 'tower' ? 2 : 1;
      shade *= 1 - 0.72*Math.exp(-d*0.85);
      shade *= 1 - 0.45*Math.exp(-((dx+dz*0.25)**2+(dz/height-1)**2)*0.55);
      if (prop.kind === 'tower' || prop.kind === 'camp') lamp += Math.exp(-0.39*d);
    }
    for (const site of layout.sites) {
      const dx = x-site.x-(site.x<0 ? -1 : 1)*(site.radius+.26);
      const dz = z-site.z;
      shade *= 1-.47*Math.exp(-.55*((dx+dz*.24)**2+(dz*.32-.23)**2));
    }
    field.push(distance(x,z),shade,lamp);
  }
  floor.setAttribute('field',new T.Float32BufferAttribute(field,3));
  return new T.Mesh(floor,new T.ShaderMaterial({
    name: 'stronghold-courtyard', fog: true,
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), stone: {value:stone}, surface: {value:surface} },
    vertexShader: /* glsl */`
      attribute vec3 field;
      varying vec3 vField;
      varying vec2 world;
      #include <fog_pars_vertex>
      void main(){
        vField = field;
        world = position.xz;
        vec4 mvPosition = modelViewMatrix*vec4(position,1.);
        gl_Position = projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D stone, surface;
      varying vec2 world;
      varying vec3 vField;
      #include <fog_pars_fragment>
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx)*.1031);
        q += dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec2 uv=world*vec2(.077,-.095);
        vec3 cobble=texture2D(stone,uv).rgb;
        vec4 relief=texture2D(surface,uv);
        vec2 bevel=relief.rg-.5;
        float cloud=noise(world*.081);
        float grit=noise(world*1.18);
        float grass=noise(world*vec2(8.7,6.21));
        float flecks=texture2D(surface,world*.51).r;
        float d=vField.x+(.5-grit)*1.24+(cloud-.5)*1.93+(.5-flecks)*2.+(.5-grass)*.78;
        float path=1.-smoothstep(-.8,.95,d);
        float golden=smoothstep(.28,.82,.59*cloud+.33*grit+.08*flecks);
        // Russet leaves and gold grass, with blue-violet shadows in the ruts.
        vec3 turf=mix(vec3(.039,.036,.062),vec3(.213,.106,.043),golden);
        turf*=clamp(.19+3.14*(flecks-.4)+grit*.36+grass*.72,.38,1.6);
        turf+=vec3(.18,.103,.042)*smoothstep(.66,.97,grass)*golden;
        vec3 paving=cobble*vec3(.8,.72,.94)*(.66+.39*cloud+bevel.y*1.72);
        float wet=1.-smoothstep(.43,.79,relief.a+.23*cloud-.1*grit);
        vec2 ray=normalize(world-cameraPosition.xz+vec2(.0001));
        float streak=1./(1.+pow(abs(ray.x-.25+bevel.x*1.7)*5.,2.));
        paving+=wet*(vec3(.029,.033,.088)+vec3(.62,.22,.04)*streak*smoothstep(-.1,.68,-ray.y));
        // Bronze tracery down the parade avenue.
        vec2 m=abs(vec2(abs(world.x)-3.86,mod(world.y+.65,1.3)-.65));
        float line=min(abs(m.x-.51),abs(abs(m.x+.71*m.y-.412)-.054));
        float metal=1.-smoothstep(.013,.024+fwidth(line),line);
        paving*=mix(vec3(.58,.34,.39),vec3(1.),smoothstep(.50,.54,m.x));
        paving+=vec3(.41,.191,.04)*metal*(.3+wet)*step(m.x,.55);
        vec3 color=mix(turf,paving,path)*vField.y;
        color+=vec3(.31,.075,.009)*vField.z*(.6+wet);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  }));
}

// The battlements have four sides and can be seen from every angle. Bake
// indexed primitives into batches by material, retaining UV seams and tints.
function masonry(T, group, map) {
  const batches = new Map();
  let obstacle = null;
  const cube = new T.BoxGeometry(), plane = new T.PlaneGeometry();
  const pillar = new T.CylinderGeometry(.46,.5,1,6,1,true);
  const rock = new T.DodecahedronGeometry(.5);
  const frame = new T.Matrix4(), point = new T.Vector3(), scale = new T.Vector3();
  const rotate = new T.Euler(), orientation = new T.Quaternion(), color = new T.Color();
  function place(type, shape, region, tint, x,y,z, w,h,d, ry=0,rx=0,rz=0) {
    if (!batches.has(type)) batches.set(type,{ positions:[],uvs:[],colors:[],indices:[],bounds:[] });
    const {positions,uvs,colors,indices,bounds} = batches.get(type);
    const offset = positions.length/3;
    const [u,v,s,t] = atlas[region];
    const {position,uv} = shape.attributes;
    color.setHex(tint);
    frame.compose(point.set(x,y,z),orientation.setFromEuler(rotate.set(rx,ry,rz,'YXZ')),scale.set(w,h,d));
    for (let i=0; i<position.count; i++) {
      point.fromBufferAttribute(position,i).applyMatrix4(frame);
      positions.push(point.x,point.y,point.z);
      if (obstacle) bounds.push(obstacle.x,obstacle.z,4*obstacle.radius);
      else bounds.push(0,0,0);
      uvs.push((u+2+(s-4)*uv.getX(i))/2048,1-(v+t-2-(t-4)*uv.getY(i))/2048);
      colors.push(Math.round(color.r*255),Math.round(color.g*255),Math.round(color.b*255));
    }
    for (let i=0; i<(shape.index?.count ?? position.count); i++) indices.push(offset+(shape.index ? shape.index.getX(i) : i));
  }
  function build() {
    for (const [type,{positions,uvs,colors,indices,bounds}] of batches) {
      const shape = new T.BufferGeometry();
      shape.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      shape.setAttribute('uv',new T.Uint16BufferAttribute(uvs.map(v=>Math.round(v*65535)),2,true));
      shape.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true));
      // Integer-map centres and quarter-metre radii fit in three bytes.
      shape.setAttribute('obstacle',new T.Int8BufferAttribute(bounds,3));
      shape.setIndex(indices);
      if (type==='frame') shape.computeVertexNormals();
      const options = { map, vertexColors:true, side:T.DoubleSide };
      const material = type === 'frame' ? new T.MeshLambertMaterial(options)
        : new T.MeshBasicMaterial({...options, alphaTest:type === 'leaves' ? .27 : 0});
      material.customProgramCacheKey=()=>`stronghold-${type}`;
      material.onBeforeCompile=shader=>{
        // Fade whole obstacles together, including the beams on the far side.
        shader.vertexShader='attribute vec3 obstacle; varying float propVisibility;\n'+
          shader.vertexShader.replace('#include <begin_vertex>',`
            #include <begin_vertex>
            float edge=distance(obstacle.xy,cameraPosition.xz)-obstacle.z*.25;
            propVisibility=obstacle.z>0. ? smoothstep(.0,1.6,edge) : 1.;
          `);
        shader.fragmentShader='varying float propVisibility;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\n'+cameraFade);
        // Amber silk lanterns and the lattice windows share a single draw.
        if (type==='light') {
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
            if (vMapUv.y < .25) {
              vec2 silk=(vMapUv-vec2(1922.,450.)/2048.)*(2048./28.);
              float seam=abs(silk.y-.5);
              float rib=.76+.24*cos(silk.y*65.);
              float edge=smoothstep(.14,.39,seam);
              vec3 paper=mix(vec3(2.5,.35,.015),vec3(.65,.025,.004),edge)*rib;
              diffuseColor.rgb=mix(vec3(2.,.8,.12),paper,smoothstep(.01,.025,abs(seam-.23)));
            } else {
              diffuseColor*=texture2D(map,vMapUv);
            }
          `);
        }
      };
      const mesh = new T.Mesh(shape,material);
      mesh.name = 'stronghold-'+type;
      group.add(mesh);
    }
    batches.clear();
  }
  return { cube, plane, pillar, rock, place, build, setObstacle(value) { obstacle=value; } };
}

function fortifications(T,group,map,layout,lamps,random) {
  const {cube,plane,pillar,rock,place,build,setObstacle} = masonry(T,group,map);
  const box = (...args) => place('frame',cube,...args);
  const pole = (...args) => place('frame',pillar,...args);
  const ember = new T.SphereGeometry(.5,8,5);
  const trim = 0xffda8a, vermilion = 0xffcdab;
  function lantern(x,y,z,s) {
    place('light',ember,'paper',0xffffff,x,y,z,.63*s,.87*s,.63*s);
    pole('wood',0xa36c6a,x,y+.53*s,z,.048*s,.52*s,.048*s);
    for (const side of sides) pole('gold',trim,x,y+.37*s*side,z,.42*s,.105*s,.42*s);
    pole('red',0xff8355,x,y-.66*s,z,.086*s,.5*s,.086*s);
    lamps.push([x,y,z,s]);
  }
  // Four curved hips with lifted corners and a gold ridge cap.
  const slope = new T.PlaneGeometry(1,1,6,3);
  const {position,uv} = slope.attributes;
  for (let i=0; i<position.count; i++) {
    const u = uv.getX(i)*2-1, v = uv.getY(i);
    position.setXYZ(i,u*(1-.82*v)*.5,v*v+.32*(1-v)*u**6,.5*(1-.82*v));
  }
  function roof(x,y,z,w,d,h,far=false) {
    for (let i=0; i<4; i++) {
      const width=i%2 ? d : w, depth=i%2 ? w : d;
      place('frame',slope,'roof',0xc9dcff,x,y,z,width,h,depth,i*Math.PI/2);
      if (far) continue;
      const a=i*Math.PI/2, sn=Math.sin(a), cs=Math.cos(a);
      // The fascia follows the same curve as the tiled upper surface.
      for (let j=-3; j<3; j++) {
        const left=(j/3)**6, right=((j+1)/3)**6;
        const rise=(right-left)*.32*h, dx=(j+.5)*width/6;
        box('gold',trim,x+dx*cs+sn*depth*.5,y+.16*h*(left+right),z+cs*depth*.5-dx*sn,
          Math.hypot(width/6,rise)+.04,.085,.12,a,0,Math.atan2(rise,width/6));
      }
      box('eave',0xffdbbd,x+sn*depth*.417,y-.16,z+cs*depth*.417,width*.87,.39,.18,a);
    }
    box('roof',0xb0a2ad,x,y-.21,z,w*.84,.23,d*.84);
    if (far) return;
    box('gold',trim,x,y+h,z,w*.2,.17,d*.2);
    pole('gold',trim,x,y+h+.36,z,.16,.75,.16);
  }
  function pavilion(x,z,y,w,d,h) {
    box('wood',0xa26151,x,y+h*.5,z,w,h,d);
    for (let i=0; i<4; i++) {
      const a=i*Math.PI/2, sn=Math.sin(a), cs=Math.cos(a);
      const width=i%2 ? d : w, depth=i%2 ? w : d;
      const count=Math.ceil(width/2);
      for (let j=0; j<count; j++) {
        const dx=(j+.5-count*.5)*width/count;
        const cx=x+cs*dx+sn*(depth*.5+.02), cz=z-sn*dx+cs*(depth*.5+.02);
        place('light',plane,'window',j%3 ? 0xffd498 : 0xc67b85,cx,y+h*.49,cz,width/count*.84,h*.75,1,a);
        pole('red',vermilion,cx-cs*width/count/2,y+h*.5,cz+sn*width/count/2,.27,h,.27);
      }
      box('tile',0xffcd91,x+sn*depth*.52,y+h-.15,z+cs*depth*.52,width+.36,.39,.32,a);
      box('red',vermilion,x+sn*depth*.52,y+.15,z+cs*depth*.52,width+.35,.34,.32,a);
    }
    roof(x,y+h+.21,z,w+3.9,d+3.9,1.3+w*.095);
  }
  function palace(x,z,levels,width,base) {
    box('slab',0xe5ced7,x,base/2,z,width+1,base,width+1);
    const far=base<5.1;
    for (let level=0; level<levels; level++) {
      const w=width-level*1.25;
      if (far) {
        place('light',cube,'upper',0xe49872,x,base+1.66,z,w,3.56,w);
        roof(x,base+3.5,z,w+3.95,w+3.95,1.28+w*.095,true);
      } else pavilion(x,z,base,w,w,3.3);
      base+=4.83;
    }
    if (far) return;
    for (const s of sides) for (const t of sides) lantern(x+s*(width*.5+.74),base-2.45-(levels-1)*4.83,z+t*(width*.5+.7),1.9);
  }
  function gate(x,z,levels,width) {
    palace(x,z,levels,width,6.8);
    box('wood',0xac8c8e,x,3.15,z,8.8,6.3,width+1.24);
    for (const s of sides) {
      box('red',0xffbf86,x+s*1.93,2.98,z,3.8,5.94,width+1.39);
      pole('red',vermilion,x+s*4.45,3.4,z+(z<0 ? 1 : -1)*(width/2+.68),.91,6.8,.91);
      for (let j=1; j<6; j++) for (let k=0; k<4; k++) {
        box('gold',trim,x+s*(k+.5)*.95,j,z,.18,.18,width+1.53);
      }
    }
    box('tile',0xffd4b0,x,6.37,z,width+.2,.78,width+1.94);
    const facing=z<0 ? 1 : -1;
    const front=z+facing*(width*.5+.82);
    const knocker=new T.TorusGeometry(.42,.071,5,16);
    for (const s of sides) {
      const dx=x+s*1.09;
      box('gold',trim,dx,2.92,front,.92,.92,.19,0,0,Math.PI/4);
      box('red',0xc19b82,dx,2.92,front+.09*facing,.79,.79,.22,0,0,Math.PI/4);
      place('frame',knocker,'gold',0xffe59c,dx,2.67,front+.24*facing,1,1,1);
      place('frame',rock,'gold',0xffe6ac,dx,3.12,front+.24*facing,.51,.47,.46);
      for (const y of [1,5.6]) box('gold',trim,x+s*1.97,y,front,3.75,.13,.15);
      lantern(x+s*5.4,4.51,front+facing*.77,2.1);
      box('red',vermilion,x+s*5.4,6.04,front,1.1,.22,2.3);
    }
  }

  const {minX,maxX,minZ,maxZ} = layout;
  // Parapets sit beyond the player's bounds. Recess both gates to leave
  // room for the chase camera at the ends of the central road.
  for (const side of sides) {
    const x=side<0 ? minX-2 : maxX+2, z=side<0 ? minZ-2 : maxZ+2;
    for (let i=minX-1; i<=maxX+3; i+=4) {
      if (Math.abs(i)<7) continue;
      box('slab',0xedad9e,i,2,z,4.02,4,2.2);
      box('relief',0xd6b0a3,i,4.4,z,2.7,1.06,2.5);
      box('roof',0xb8ccee,i,5,z,2.95,.2,2.68);
      if ((i-minX+1)%12===0) lantern(i,3.35,z-side*1.58,1.48);
    }
    for (let i=minZ-1; i<=maxZ+3; i+=4) {
      box('slab',0xe1abb5,x,1.54,i,2.2,3.1,4.02);
      box('relief',0xaaa6c1,x,3.47,i,2.5,.96,2.62);
      box('roof',0xb8ccee,x,4,i,2.77,.22,2.99);
      if ((i-minZ+1)%12===0) lantern(x-side*1.57,2.53,i,1.3);
    }
    for (const post of [minZ,-41,maxZ]) palace(x+3*side,post,2,8,3.9);
    for (let j=0; j<5; j++) palace(x+side*(12+random()*15),minZ+j*23,2+Math.floor(random()*3),9,3.3);
    for (const sign of sides) {
      palace(sign*29,z+side*8,2,10,5);
      palace(sign*17,z+side*24,3,11,3.9);
    }
  }
  gate(0,minZ-9,4,15);
  gate(0,maxZ+9,2,14);

  function maple(x,z,scale) {
    const phase=random()*tau;
    pole('bark',0xe49779,x,1.47*scale,z,.51*scale,3.08*scale,.56*scale,phase,.14);
    const amber=random()>.42;
    for (let i=0; i<8; i++) {
      const angle=phase+i*2.4, dx=Math.sin(angle), dz=Math.cos(angle);
      const horizontal=(.55+random()*1.48)*scale;
      const rise=(1.05+random()*1.19+i*.18)*scale;
      const bx=x+.32*scale*Math.sin(phase), bz=z+.32*scale*Math.cos(phase);
      pole('bark',0xe3a16d,bx+dx*horizontal*.5,1.67*scale+rise*.5,bz+dz*horizontal*.5,.18*scale,
        Math.hypot(rise,horizontal),.15*scale,angle,Math.atan2(horizontal,rise));
      for (let leaf=0; leaf<4; leaf++) {
        const tint = amber ? [0xff7834,0xffbd31,0xffe46f] : [0xff364d,0xff6455,0xffc694];
        const w=(2.2+random())*scale;
        place('leaves',plane,leaf%2 ? 'branch' : 'blossom',tint[i<3 ? 0 : i<6 ? 1 : 2],
          bx+dx*horizontal,(1.55+random()*.55)*scale+rise,bz+dz*horizontal,w,w*.87,1,angle+leaf*1.51,random()*2.3-1.15,random());
      }
    }
  }
  function tower(x,z) {
    box('slab',0xead8bc,x,.38,z,4.2,.76,4.2);
    for (const dx of sides) for (const dz of sides) {
      pole('red',vermilion,x+dx*1.49,2.19,z+dz*1.49,.45,3.7,.45);
      box('relief',0xd5aaa9,x+dx*1.49,.8,z+dz*1.49,.72,.92,.72);
      box('gold',trim,x+dx*1.49,3.58,z+dz*1.49,.56,.28,.56);
      lantern(x+dx*1.86,3.13,z+dz*1.86,1.21);
    }
    for (let i=0; i<4; i++) {
      const a=i*Math.PI/2, dx=Math.sin(a), dz=Math.cos(a);
      for (const side of sides) box('wood',0xeead8d,x+dx*1.42,2.34,z+dz*1.42,4.13,.18,.22,a,0,side*.78);
    }
    box('red',vermilion,x,4,z,4.85,.49,4.85);
    pavilion(x,z,4.22,3.9,3.9,2.37);
  }
  function camp(x,z) {
    for (const side of sides) {
      box('tarp',side<0 ? 0xffb58f : 0xa65a6c,x+side*.76,1.31,z,.12,3.15,3.8,0,0,side*.555);
      box('gold',trim,x+side*1.54,.06,z,.1,.12,4.13);
    }
    box('wood',0xf1be95,x,2.62,z,.13,.13,4.1);
    for (const side of sides) {
      pole('wood',0xffddb1,x,1.33,z+side*1.85,.21,2.67,.21);
      lantern(x,1.75,z+side*2.05,.94);
      box('crate',0xffd99a,x+side*.55,.47,z+side*1.57,.9,.94,.93,side*.13);
    }
  }
  for (const prop of layout.obstacles) {
    const {x,z,kind,radius} = prop;
    setObstacle(prop);
    if (kind==='maple') maple(x,z,1.6);
    else if (kind==='tower') tower(x,z);
    else if (kind==='camp') camp(x,z);
    else for (let j=0; j<6; j++) {
      const r=radius*(1.81-j*.22);
      place('frame',rock,'slab',0xaab6c4,x+Math.sin(j*2.4)*j*.29,r*.31,z+Math.cos(j*2.4)*j*.26,r,r*.86,r,random(),random(),random());
    }
  }
  setObstacle(null);
  for (const s of sides) {
    for (let i=0; i<8; i++) maple(s*(maxX+1.8),minZ+i*12+4,1.4+random());
    for (const t of sides) for (const x of [13,22,36]) maple(t*x,s<0 ? minZ-1.7 : maxZ+1.7,1.45+random());
  }
  for (const site of layout.sites) {
    const x=site.x+(site.x<0 ? -1 : 1)*(site.radius+.26), z=site.z;
    pole('gold',trim,x,3.15,z,.16,6.3,.16);
    place('frame',rock,'gold',trim,x,6.33,z,.34,.83,.34);
    for (const y of [.36,2.97,6.03]) pole('red',0xebbb8d,x,y,z,.21,.27,.21);
  }
  build();
}

// A single gust drives the field and the silk. The seed is local to the
// artwork so scenery never advances the director's combat RNG.
function meadow(T,group,layout,distance,time,random) {
  const vertices=[], colors=[], indices=[];
  for (let i=0; i<4200; i++) {
    const x=layout.minX+(layout.maxX-layout.minX)*random();
    const z=layout.minZ+(layout.maxZ-layout.minZ)*random();
    if (distance(x,z)<.18) continue;
    const scale=.16+random()*.28;
    for (let j=0; j<5; j++) {
      const angle=random()*tau, u=x+random()*.59, v=z+random()*.59;
      const dx=Math.sin(angle), dz=Math.cos(angle), h=scale*(.45+random());
      const offset=vertices.length/3;
      vertices.push(u-.05*dx,0,v-.05*dz,u+.05*dx,0,v+.05*dz,u+dx*h*.59,h,v+dz*h*.59);
      colors.push(.05,.02,.03, .08,.026,.02, .79,.24+random()*.28,.043);
      indices.push(offset,offset+1,offset+2);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.time=time;
    shader.vertexShader='uniform float time;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.x += position.y*(.27+.21*sin(1.54*time+position.x*.88-position.z*.24));
    `);
  };
  group.add(new T.Mesh(geo,mat));
}

function atmosphere(T,group,lamps,time,random) {
  const coords=[], size=[];
  for (const [x,y,z,s] of lamps) {
    coords.push(x,y,z);
    size.push(s);
  }
  for (let i=0; i<1700; i++) {
    coords.push(random()*98-49,random()*10,random()*100-90);
    size.push(-random()-.25);
  }
  const points = new T.BufferGeometry();
  points.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  points.setAttribute('size',new T.Float32BufferAttribute(size,1));
  group.add(new T.Points(points,new T.ShaderMaterial({
    uniforms:{time}, depthWrite:false, transparent:true, blending:T.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float time;
      attribute float size;
      varying float mode, fade;
      void main(){
        vec3 pos=position;
        mode=size;
        if(size<0.){
          pos.y=mod(pos.y+time*size*.87,10.);
          pos.x+=sin(time*1.2+position.z)+1.63*(5.-pos.y);
          pos.z+=cos(time+pos.x);
        }
        vec4 p=modelViewMatrix*vec4(pos,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp((size>0. ? 1850.*size : -size*63.)/max(1.,-p.z),1.,224.);
        fade=smoothstep(1.1,3.23,-p.z)*(1.-smoothstep(34.,125.,-p.z));
        if(size<0.) fade*=smoothstep(0.,1.,pos.y)*(1.-smoothstep(7.,10.,pos.y));
      }`,
    fragmentShader: /* glsl */`
      varying float mode, fade;
      void main(){
        vec2 p=gl_PointCoord-.5;
        if(mode<0.) p.y+=p.x*sin(8.*mode);
        float r=dot(p,p);
        float a=mode>0. ? .27*exp(-r*13.) : .91*exp(-r*19.);
        gl_FragColor=vec4(1.,mode>0. ? .31 : .64,.09,a*fade);
        #include <colorspace_fragment>
      }`,
  })));
}

const faction = { ally:0x24deff, foe:0xff3239, neutral:0xffc267 };

function standard(T,group,site,time) {
  const side=site.x<0 ? -1 : 1;
  const x=site.x+side*(site.radius+.26), z=site.z;
  const uniforms={
    time, dye:{value:new T.Color(faction.neutral)}, progress:{value:0}, contested:{value:0},
    radius:{value:site.radius}, hand:{value:side},
  };
  const flag=new T.Mesh(new T.PlaneGeometry(1,1,14,8),new T.ShaderMaterial({
    uniforms, side:T.DoubleSide,
    vertexShader: /* glsl */`
      uniform float hand,time;
      varying vec2 vUv;
      varying float light;
      void main(){
        vUv=uv;
        float wave=uv.x*8.4-time*3.6+uv.y*1.15;
        float fold=sin(wave)+.21*sin(2.12*wave-.6);
        vec3 pos=vec3(uv.x*hand*2.53,2.86*uv.y-.42*uv.x+.16*fold*uv.x,.36*fold*uv.x);
        light=.77+.19*cos(wave)+.08*cos(wave*2.12-.6);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 dye;
      varying vec2 vUv;
      varying float light;
      void main(){
        float propVisibility=1.;
        ${cameraFade}
        vec2 p=vUv-vec2(.414,.5);
        if(vUv.x>.8+.4*abs(p.y)) discard;
        vec2 a=abs(p);
        float border=min(.5-a.y,min(vUv.x,.8+.4*a.y-vUv.x));
        float diamond=a.x+a.y*.85;
        float band=abs(abs(diamond-.253)-.024);
        float wing=abs(a.y-a.x*.88-.036);
        float crest=min(abs(length(p)-.136),abs(diamond-.075));
        float ink=min(min(abs(border-.037),abs(border-.064)),min(band,min(crest,max(wing,a.x-.164))));
        float foil=1.-smoothstep(.005,.011+fwidth(ink),ink);
        vec3 silk=mix(dye*.49,dye*.12,smoothstep(.28,.48,a.y));
        gl_FragColor=vec4(mix(silk,vec3(1.38,.92,.31),foil)*light,1.);
        #include <colorspace_fragment>
      }`,
  }));
  flag.position.set(x,3.12,z);
  // The flag's vertices move away from the pole in the vertex shader.
  flag.frustumCulled=false;
  group.add(flag);
  const ring = new T.Mesh(new T.PlaneGeometry(site.radius*2+2,site.radius*2+2),new T.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    vertexShader: /* glsl */`
      varying vec2 ground;
      void main(){
        ground=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 dye;
      uniform float radius,progress,contested,time;
      varying vec2 ground;
      void main(){
        float r=length(ground);
        float d=r-radius;
        float a=atan(ground.x,ground.y+.0001)/6.2831853;
        float tooth=abs(fract(a*24.+.5)-.5);
        float filigree=abs(abs(d+.48)+tooth*.71-.31);
        float stroke=min(abs(d+.86),min(filigree,abs(d)));
        float width=max(.009,fwidth(r));
        float line=1.-smoothstep(.02,.04+width,stroke);
        float rim=1.-smoothstep(.035,.085+width,abs(d));
        float glow=exp(-abs(d)*4.)*(.31+.11*contested*sin(time*7.));
        float arc=step(fract(a),progress)*(1.-smoothstep(.065,.10+width,abs(d+.29)));
        float plating=step(-.87,d)*step(d,0.);
        vec3 color=mix(dye,vec3(1.,.81,.34),arc);
        float alpha=rim+.51*line+glow+arc+.16*plating+.045*step(d,0.);
        gl_FragColor=vec4(color,min(1.,alpha));
        #include <colorspace_fragment>
      }`,
  }));
  ring.rotation.x=-Math.PI/2;
  ring.position.set(site.x,.018,site.z);
  group.add(ring);
  return state=>{
    uniforms.dye.value.setHex(faction[state.owner] ?? faction.neutral);
    uniforms.progress.value=state.progress ?? 0;
    uniforms.contested.value=state.contested ? 1 : 0;
  };
}

export function createStrongholdArt(T,scene,world,layout) {
  const group=new T.Group();
  group.name='stronghold';
  group.visible=false;
  scene.add(group);
  const time={value:0};
  let seed=59382;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const skyMap=world.group.getObjectByName('march-sky')?.material.uniforms?.map?.value;
  const surface=world.group.getObjectByName('march-stone-0')?.material.uniforms || {};
  const map=world.group.getObjectByName('march-props-0')?.material.map || null;
  const sky=createChapterSky(T,'citadel',skyMap || null,time);
  sky.material.uniforms.bearing.value.set(.25,.205,-1).normalize();
  group.add(sky);
  const distance=roadDistance(layout), lamps=[];
  group.add(courtyard(T,layout,distance,surface.stoneColour?.value || null,surface.stoneSurface?.value || null));
  fortifications(T,group,map,layout,lamps,random);
  meadow(T,group,layout,distance,time,random);
  atmosphere(T,group,lamps,time,random);
  const standards=layout.sites.map(site=>standard(T,group,site,time));
  return {
    group,
    apply(active) { group.visible=active; },
    update(dt,sites) {
      if (!group.visible) return;
      time.value+=dt;
      for (let i=0; i<standards.length; i++) standards[i](sites[i]);
    },
    dispose() {
      group.removeFromParent();
      const materials=new Set();
      group.traverse(mesh=>{
        mesh.geometry?.dispose();
        if (mesh.material) materials.add(mesh.material);
      });
      for (const material of materials) material.dispose();
      group.clear();
    },
  };
}

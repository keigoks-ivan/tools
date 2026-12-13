import { createStudio } from './studio.js';
import { random, paint, instances } from './environment.js';

// The studio used for insert shots is in centimetres. Keep its work surface,
// light rig and illuminated phone together, replacing only the close-up set's
// window flat and short mullions. Photometric falloff is inverse square.
function bench(T,mats) {
  const {scene,frame,record}=createStudio(T,mats);
  frame(6.5);
  const table=new T.Group();
  table.scale.setScalar(.01);
  table.position.y=.83;
  for(const o of [...scene.children]){
    if(o.isHemisphereLight)continue;
    if(o.isMesh&&o.position.z<=-46){scene.remove(o);continue;}
    if(o.isLight){
      o.distance*=.01;o.intensity*=.0001;
      if(o.shadow&&o.castShadow){
        o.shadow.camera.near*=.01;o.shadow.camera.far*=.01;
        o.shadow.normalBias*=.01;
        o.shadow.autoUpdate=false;o.shadow.needsUpdate=true;
        o.shadow.camera.updateProjectionMatrix();
      }
      if(!o.intensity)o.visible=false;
    }
    if(o.isPoints){o.material.size*=.01;o.material.opacity=.112;}
    table.add(o);
  }
  scene.add(table);
  return {scene,record,table};
}

// A dry print taken from the actual 3D casting. Sample its radial rows with
// a low raking light so the relief reads as two pale birds on inked paper.
function rubbing(table) {
  const cast=table.children.find(o=>o.geometry?.attributes.position.count>100000);
  return paint(768,1024,c=>{
    c.fillStyle='#cdbfa5';c.fillRect(0,0,768,1024);
    c.fillStyle='#372f29';c.font='32px "Songti TC",serif';c.fillText('菱 花 雙 鸞 鏡',64,92);
    c.font='22px Georgia';c.fillText('0742    /    B',564,92);
    c.fillRect(64,116,640,2);
    c.font='24px "Songti TC",serif';c.fillText('鏡背紋飾    ·    拓本',64,949);
    for(let i=0;i<=100;i++)c.fillRect(461+i*2.43,944,1.6,i%10?-10:-23);
    if(!cast)return;
    const p=cast.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const h=p.getY(i);
      if(h<.5)continue;
      c.fillStyle=h>.67?'#ac9f8c':h>.58?'#686159':'#212125';
      c.fillRect(382+p.getX(i)*41,508+p.getZ(i)*41,4,4);
    }
  });
}

export function createWorkroom(T,mats) {
  const {scene,table,record}=bench(T,mats),rng=random(742),{PI,sin,cos}=Math;
  const spawn={x:.24,z:1.62,yaw:-.147,pitch:.282};
  const places=[
    {x:0,y:.839,z:0,name:'菱花雙鸞鏡'},
    {x:.1593,y:.82836,z:-.03072,name:'修復記錄'},
    {x:-.224,y:.83502,z:.0451,name:'手機'}
  ];
  const boxes=[],boards=[],metal=[],rods=[],lit=[],glints=[],tips=[];
  const add=(geometry,material,x,y,z)=>{
    const m=new T.Mesh(geometry,material);
    m.position.set(x,y,z);scene.add(m);return m;
  };
  const matte=(color,opt)=>new T.MeshStandardMaterial({color,...opt});
  const unlit=opt=>new T.MeshBasicMaterial(opt);
  const plane=(w,h,m,x,y,z,a=0)=>{
    const o=add(new T.PlaneGeometry(w,h),m,x,y,z);o.rotation.y=a;
    return o;
  };
  const box=(...p)=>boxes.push(p),wood=(...p)=>boards.push(p),steel=(...p)=>metal.push(p);
  const tube=(x,y,z,r,h,color,rz=0,rx=0)=>rods.push([x,y,z,r,h,r,color,0,rx,rz]);
  const point=(x,y,z,color,intensity,d)=>{
    const l=new T.PointLight(color,intensity,d,2);
    l.position.set(x,y,z);scene.add(l);return l;
  };
  const contact=paint(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#000000c4');g.addColorStop(.52,'#00000075');g.addColorStop(1,'#00000000');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  const occlusion=unlit({map:contact,transparent:true,depthWrite:false});
  const shade=(x,y,z,w,d)=>plane(w,d,occlusion,x,y,z).rotateX(-PI/2);
  const black=0x191c20,iron=0x444a4b,brass=0xbc8a4c,walnut=0xab8063,bone=0xbab09e;
  // Powder-coated plinths, pale painted brickwork and a waxed tile floor.
  const walls=mats.plaster.clone();walls.color.setHex(0x69797b);walls.bumpScale=.001;
  walls.map=walls.bumpMap=walls.map.clone();walls.map.repeat.set(3,2);
  const grey=matte(0x738287,{roughness:.49});
  const floor=paint(1024,1024,c=>{
    c.fillStyle='#272832';c.fillRect(0,0,1024,1024);
    for(let j=0;j<8;j++)for(let i=0;i<8;i++){
      const a=112+rng()*8|0;
      c.fillStyle='rgb('+a+','+(a+1)+','+(a+1)+')';c.fillRect(i*128+1,j*128+1,127,127);
    }
    for(let i=0;i<53000;i++){
      c.fillStyle=i%2?'#3931212f':'#d1d1be35';c.fillRect(rng()*1024,rng()*1024,rng()*2.4,1);
    }
    for(const [x,z,w,h] of [[0,0,246,153],[-435,0,124,613],[438,0,124,614],[0,-465,490,108],[0,456,480,94]]){
      c.save();c.translate(512+x,512+z);c.scale(w,h);
      const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'#060504df');g.addColorStop(1,'#13121400');
      c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
    }
  });
  floor.anisotropy=8;
  plane(5.44,4.6,matte(0xaaaaad,{map:floor,roughness:.43,bumpMap:floor,bumpScale:.0008}),0,0,0).rotateX(-PI/2);
  plane(5.44,4.6,grey,0,3,0).rotateX(PI/2);
  plane(5.44,3,walls,0,1.5,2.3,PI);
  for(const s of [-1,1]){
    plane(4.6,3,walls,2.72*s,1.5,0,-s*PI/2);
    box(2.69*s,.071,0,.06,.142,4.6,iron);
    box(0,.071,2.27*s,5.44,.142,.06,iron);
    box(2.62*s,2.86,0,.2,.28,4.6,0x6c7779);
    box(0,2.88,2.22*s,5.08,.24,.16,0x596366);
    box(2.266*s,1.5,-2.35,.908,3,.1,0x677477);
  }
  box(0,.416,-2.35,3.63,.832,.1,0x697678);
  box(0,2.78,-2.35,3.63,.44,.1,0x5d6f72);
  wood(0,.84,-2.19,3.82,.064,.31,walnut);
  box(0,2.57,-2.245,3.73,.11,.125,iron);
  for(let i=-2;i<=2;i++)steel(i*.897,1.68,-2.289,.041,1.73,.112,black);
  for(const y of [.89,2.18,2.52])steel(0,y,-2.28,3.61,.047,.096,black);
  for(let i=0;i<9;i++)steel(0,2.538-.044*i,-2.16,3.63,.011,.061,0x515858,0,-.5);
  for(const x of [-1.45,1.45])tube(x,2.36,-2.13,.003,.39,bone);
  // Two parallax layers beyond the wet pane. The near raindrops catch
  // both cold light from the sky and warm reflections from the desk.
  scene.background=new T.Color(0x142c41);
  const skyline=paint(2048,768,c=>{
    const sky=c.createLinearGradient(0,0,0,768);
    sky.addColorStop(0,'#061727');sky.addColorStop(.48,'#385772');sky.addColorStop(1,'#0e2131');
    c.fillStyle=sky;c.fillRect(0,0,2048,768);

    for(let i=0;i<40;i++){
      const x=i*53,y=rng()*156+257;
      c.fillStyle=i%2?'#192d3f':'#0d2133';c.fillRect(x,y,48,580);
      c.fillRect(x+12,y-13,21,14);c.fillRect(x+17,y-26,1,26);
      for(let k=0;k<150;k++){
        if(rng()<.58)continue;
        c.fillStyle=rng()<.64?'#b9dbf787':'#ffd39a94';
        c.fillRect(x+3+k%5*9,y+8+Math.floor(k/5)*13,4,6);
      }
    }
    const mist=c.createLinearGradient(0,573,0,767);
    mist.addColorStop(0,'#0a192500');mist.addColorStop(1,'#0a1925');
    c.fillStyle=mist;c.fillRect(0,573,2048,195);
    c.filter='blur(2.7px)';c.drawImage(c.canvas,0,0);
  });
  // Wrap the distant city past both returns of the window. At the sill a
  // player can look along the glass and see well beyond a flat backdrop.
  skyline.wrapS=T.MirroredRepeatWrapping;skyline.repeat.set(2,6.4);skyline.offset.y=-2.7;
  add(new T.CylinderGeometry(19,19,128,96,1,true),unlit({map:skyline,side:T.BackSide}),0,1.9,0);
  const panes=paint(1024,512,c=>{
    c.fillStyle='#2042585e';c.fillRect(0,0,1024,512);
    const shine=(x,y,r,color)=>{
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color);g.addColorStop(1,'rgba(55,66,73,0)');
      c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
    };
    shine(407,464,130,'#ffa45065');shine(503,225,421,'#509ac842');
    for(let i=0;i<3150;i++){
      const x=1024*rng(),y=512*rng(),r=.3+rng()**3*1.42;
      c.fillStyle='#03070c56';c.fillRect(x,y,r,r*1.7);
      c.fillStyle='#b4edff7f';c.fillRect(x,y+r,r,.63*r);
      if(i%16===0)c.fillRect(x,y,.4,-rng()*75);
    }
  });
  const paneLight=unlit({map:panes,transparent:true,depthWrite:false});
  const glassTime={value:0};
  paneLight.onBeforeCompile=fx=>{
    fx.uniforms.glassTime=glassTime;
    fx.fragmentShader='uniform float glassTime;\n'+fx.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 glass=vMapUv*vec2(43.,5.);
      float lane=floor(glass.x);
      float lag=fract(11.91*sin(lane*4.131));
      glass.y+=glassTime*(.076+.39*lag)+17.5*lag;
      vec2 bead=fract(glass)-.5;
      float path=.145*sin(lane*4.+9.*vMapUv.y)+.089*cos(vMapUv.y*34.+lane);
      bead.x+=path;
      bead.y*=4.1;
      float mask=smoothstep(.49,.84,lag);
      float drop=1.-smoothstep(.096,.166,length(bead));
      float tail=(1.-smoothstep(.016,.052,abs(bead.x)))*smoothstep(.072,.22,bead.y)*(1.-smoothstep(.22,1.79,bead.y));
      vec3 reflected=mix(vec3(.69,.37,.12),vec3(.23,.52,.76),vMapUv.y);
      float glint=1.-smoothstep(.003,.065,length(bead+vec2(.047,.075)));
      diffuseColor.rgb+=mask*reflected*(.21*drop+1.2*glint+.052*tail);
      diffuseColor.a+=mask*(.4*drop+.036*tail);
    `);
  };
  plane(3.64,1.74,paneLight,0,1.69,-2.344);
  for(let i=0;i<112;i++){
    const x=rng()*11-5.5,y=rng()*3.2-1.34,z=-7-rng()*6;
    glints.push([x,y,z,.087+rng()*.22,.162,.03,rng()>.64?0xffbe7c:0x88badf]);
  }
  const rain=new T.BufferGeometry();
  const drops=Array.from({length:230},()=>[rng()*3.58-1.79,rng(),.012+rng()**3*.092,.2+rng()**2]);
  const lines=new T.Float32BufferAttribute(new Float32Array(drops.length*6),3);
  rain.setAttribute('position',lines);
  const streams=new T.LineSegments(rain,new T.LineBasicMaterial({color:0xa0e1ff,transparent:true,opacity:.128,depthWrite:false}));
  streams.frustumCulled=false;scene.add(streams);
  // Bench edge, recessed drawers, articulated task-light cable.
  wood(0,.794,0,1.152,.035,.782,0x875843);
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      wood(.506*s,.388,.318*t,.071,.771,.071,walnut);
      shade(.506*s,.001,.318*t,.21,.18);
      steel(.506*s,.036,.318*t,.075,.055,.075,iron);
    }
    wood(.506*s,.697,0,.064,.16,.628,0xa57756);
    wood(.506*s,.213,0,.051,.047,.61,0x875e48);
    wood(0,.693,.326*s,.985,.166,.052,0x543f34);
    for(const t of [-1,1]){
      wood(.23*t,.698,.351*s,.452,.126,.022,walnut);
      steel(.23*t,.707,.372*s,.105,.018,.025,brass);
    }
  }
  const cable=new T.CatmullRomCurve3([[-.18,.833,-.108],[-.28,.829,-.25],[-.23,.826,-.375],[-.207,.806,-.401],[-.222,.753,-.393],[-.283,.675,-.34]].map(a=>new T.Vector3(...a)));
  add(new T.TubeGeometry(cable,36,.002,6),matte(black),0,0,0);

  // Blue-and-white brush pots, each turned from a continuous profile. The
  // painted branches run around the body under the clear glaze.
  const glaze=paint(1024,512,c=>{
    c.fillStyle='#e4dfc9';c.fillRect(0,0,1024,512);
    c.strokeStyle='#173e70';
    for(const y of [63,76,88,360,372,457,481]){
      c.lineWidth=y%2?7:3;
      c.beginPath();c.moveTo(0,y);c.lineTo(1024,y);c.stroke();
    }
    c.fillStyle='#24578a';
    for(let i=0;i<12;i++){
      c.save();c.translate(42.667+85.333*i,411);
      c.beginPath();c.arc(0,0,22,0,2*PI);c.stroke();
      for(let k=0;k<4;k++){
        c.rotate(.5*PI);c.beginPath();c.ellipse(0,7,4,8,0,0,PI*2);c.fill();
      }
      c.restore();
    }
    for(let i=0;i<6;i++){
      c.save();c.translate(85.33+170.667*i,221);
      c.lineWidth=6;c.beginPath();c.moveTo(-88,8);c.bezierCurveTo(-65,176,65,130,65,73);
      c.bezierCurveTo(65,9,-32,70,20,77);c.stroke();
      c.save();c.translate(0,-16);
      for(let k=0;k<10;k++){
        c.rotate(.2*PI);c.fillStyle='#275b88';
        c.beginPath();c.ellipse(0,42,13,32,-.16,0,PI*2);c.fill();
        c.fillStyle='#baccbd';c.beginPath();c.ellipse(-2,43,3,14,-.21,0,PI*2);c.fill();
      }
      c.restore();
      c.fillStyle='#153d69';
      for(let k=0;k<6;k++){
        c.beginPath();c.ellipse(k*21-68,86+19*sin(k),8,19,k*.6,0,2*PI);c.fill();
      }
      c.restore();
    }
    for(let i=0;i<7600;i++){
      c.fillStyle='#2b332212';c.fillRect(rng()*1024,rng()*512,1.5,1.5);
    }
  });
  const glazed=matte(0xf3f0e9,{map:glaze,roughness:.24,bumpMap:glaze,bumpScale:.00015});
  const potShape=new T.LatheGeometry([[0,0],[.31,0],[.325,.035],[.313,.071],[.402,.156],
    [.462,.289],[.494,.5],[.468,.64],[.422,.72],[.333,.777],[.289,.814],[.29,.91],
    [.34,.96],[.331,1],[.294,.994],[.271,.956],[.255,.836],[.326,.737],[.407,.62],[.42,.37],[0,.12]].map(a=>new T.Vector2(...a)),48);
  const porcelain=matte(0x6d9693,{roughness:.19});
  const oxblood=matte(0x692715,{roughness:.29});
  const bowl=new T.LatheGeometry([[0,0],[.301,0],[.32,.097],[.338,.153],[.518,.209],[.702,.364],
    [.913,.677],[1,.974],[.99,1],[.947,.981],[.862,.704],[.684,.436],[.49,.28],[.296,.218],[0,.218]].map(a=>new T.Vector2(...a)),48);
  const pot=(x,y,z,h,brushes=false,style=0)=>{
    const jar=add(style===2?bowl:potShape,[glazed,porcelain,porcelain,oxblood][style],x,y,z);
    jar.scale.setScalar(h);jar.rotation.y=rng()*6;
    if(style===1)jar.scale.y*=1.72;
    if(style===3)jar.scale.y*=.772;
    shade(x,y+.00035,z,h*1.314,h*1.42);
    if(!brushes)return;
    for(let i=0;i<10;i++){
      const u=cos(i*2.4),v=sin(i*2.4),angle=(.15+.17*rng()),length=.122+.115*rng(),r=.0021+rng()**3*.0048;
      const dx=sin(angle)*u,dy=cos(angle),dz=sin(angle)*v,bx=x+h*.13*u,bz=z+h*.13*v;
      const segment=(offset,d,r,color)=>tube(bx+offset*dx,y+h+offset*dy,bz+offset*dz,r,d,color,-Math.atan2(dx,dy),Math.asin(dz));
      segment((length-.044)/2,length+.044,r,i%3?0x64392a:0x241f20);
      segment(length-.01,.029,r*1.11,i%3?brass:0x85888a);
      const start=length+.021;
      tips.push([bx+start*dx,y+h+start*dy,bz+start*dz,r*1.27,.036,r*1.27,
        i%2?0xc4ac8b:0x976240,0,Math.asin(dz),-Math.atan2(dx,dy)]);
    }
  };
  pot(-.376,.826,-.183,.105,true);
  pot(-.478,.826,-.087,.062,false,2);
  // Screw-top amber bottles, ivory paper labels, writing tools and silk.
  function bottle(x,y,z,h) {
    const r=.222*h;
    tube(x,y+.337*h,z,r,h*.674,0x663615);
    tube(x,y+.319*h,z,r*1.012,h*.343,0xd5c2a5);
    tube(x,y+.429*h,z,r*1.03,h*.015,0x793627);
    tube(x,y+.682*h,z,r*.87,.076*h,0x6d4127);
    tube(x,y+.771*h,z,r*.582,h*.13,0x6d4127);
    tube(x,y+.904*h,z,r*.65,.193*h,black);
    tube(x,y+.847*h,z,r*.66,.02*h,brass);
    shade(x,y+.0004,z,h*.78,h*.75);
  }
  for(let i=0;i<5;i++)bottle(-.49+i*.061,.826,-.281+rng()*.026,.075+.057*rng());
  shade(.419,.8265,.009,.31,.49);
  shade(-.228,.82675,.045,.129,.22);
  shade(-.174,.827,-.104,.18,.152);
  shade(.154,.82675,-.028,.182,.178);
  shade(-.032,.8269,-.202,.32,.163);
  const rolls=matte(0x336886,{roughness:.81,map:mats.cloth.map});
  const silk=add(new T.CylinderGeometry(.026,.026,.253,40),rolls,.482,.852,.015);
  silk.rotation.set(PI/2,.18,0,'YXZ');
  for(const k of [-1,1])tube(.482+.18*.084*k,.852,.015+.983*.084*k,.0265,.005,0xc39853,0,PI/2);
  // Folding magnifier on a brass rim with two thin knurled bands.
  const brassMat=matte(brass,{metalness:.83,roughness:.29});
  const glass=matte(0xc3e2ea,{metalness:.47,roughness:.15,transparent:true,opacity:.18});
  add(new T.CylinderGeometry(.042,.042,.003,64),glass,.33,.834,.09);
  for(const r of [.042,.045])add(new T.TorusGeometry(r,.0026,10,64),brassMat,.33,.834,.09).rotateX(PI/2);
  tube(.33,.835,.193,.008,.117,0x673c24,0,PI/2);
  for(const z of [.139,.149,.245,.252])tube(.33,.835,z,.009,.006,brass,0,PI/2);
  const folio=new T.MeshStandardMaterial({map:rubbing(table),roughness:.82});
  // Enlargements of the ribbons before restoration keep the two ends
  // distinct. A pencilled circle marks the space above the central knob.
  const details=['綬帶局部','鏡緣紋飾','鸞鳥紋樣'].map((name,i)=>{
    const map=paint(512,684,c=>{
      c.fillStyle=i===1?'#283640':'#d7cbb4';c.fillRect(0,0,512,684);
      c.fillStyle=i===1?'#fff5da':'#2a2927';c.font='23px "Songti TC",serif';
      c.fillText(name,50,72);c.font='15px Georgia';c.fillText('0742   /   '+(i+1),367,72);
      c.fillRect(49,94,414,1);
      c.save();c.beginPath();c.arc(256,342,208,0,2*PI);c.clip();
      const [x,y,d]=[[275,365,215],[248,155,259],[367,312,247]][i];
      c.drawImage(folio.map.image,x,y,d,d,48,134,416,416);c.restore();
      c.strokeStyle=i===1?'#a8b9cd':'#785e4b';c.beginPath();c.arc(256,342,214,0,PI*2);c.stroke();
      for(let j=0;j<63;j++)c.fillRect(52+3.6*j,618,1,j%5?-5:-13);
      if(!i){
        c.strokeStyle='#ab4a36';c.lineWidth=3;
        c.beginPath();c.ellipse(252,339,46,31,-.153,0,2*PI);c.stroke();
        c.beginPath();c.moveTo(281,363);c.lineTo(385,568);c.lineTo(450,568);c.stroke();
      }
    });
    return matte(0xe8e1d4,{map});
  });
  function paperStack(x,y,z,n,angle,top=folio){
    for(let i=0;i<n;i++)box(x,y+.0025+i*.005,z,.18,.005,.242,i%4?0xb9a889:0xa19071,angle+.06*rng());
    plane(.18,.24,top,x,y+n*.005+.0003,z,angle).rotateX(-PI/2);
  }
  paperStack(.338,.826,-.179,3,-.11);
  // Lab stool with bent tubular rails, moved out of the approach to the
  // mirror. Shadows on the tile are separate from the movable camera.
  const stoolX=-1.142,stoolZ=.51;
  tube(stoolX,.481,stoolZ,.193,.047,0x492e27);
  tube(stoolX,.449,stoolZ,.167,.022,black);
  tube(stoolX,.432,stoolZ,.101,.035,iron);
  for(let i=0;i<4;i++){
    const d=i*PI/2,a=sin(d),b=cos(d);
    tube(stoolX+.148*a,.228,stoolZ+.148*b,.014,.44,iron,-a*.12,b*.12);
    tube(stoolX+.174*a,.02,stoolZ+.174*b,.019,.036,black);
  }
  shade(stoolX,.001,stoolZ,.8,.78);
  add(new T.TorusGeometry(.16,.01,8,40),brassMat,stoolX,.145,stoolZ).rotateX(PI/2);
  // Flat file storage along the west wall. Recessed card holders and the
  // high lip on each drawer catch the work light across their upper edge.
  function drawers(s,z,n,w,h=.84) {
    const x=s*2.429;
    wood(x,h/2,z,.523,h,n*w,0x795745);
    wood(s*2.398,h+.031,z,.632,.062,n*w+.046,0xbc9876);
    for(let i=0;i<n;i++){
      const centre=z+w*(i-(n-1)/2);
      const rows=i%2?3:6;
      for(let j=0;j<rows;j++){
        const size=(h-.123)/rows,y=.095+(j+.5)*size;
        wood(2.154*s,y,centre,.027,size-.008,w-.025,(j+i)%3?walnut:0xb9926f);
        steel(2.138*s,y,centre,.009,.041,.107,brass);
        box(2.132*s,y+.004,centre,.008,.021,.09,bone);
        for(const d of [-.302,.302]){
          steel(2.117*s,y,centre+d*w,.017,.013,.091,brass);
          for(const k of [-.038,.038])steel(2.131*s,y,centre+d*w+k,.031,.015,.012,brass);
        }
      }
      shade(s*2.168,.0009,centre,.561,w*1.6);
    }
  }
  drawers(-1,0,5,.791);
  drawers(1,0,4,.978);
  function archive(x,y,z,n){
    for(let j=0;j<n;j++){
      const top=y+.045+j*.095;
      const a=.047*(rng()-.5);
      box(x,top,z,.333,.088,.233,j%2?0x8d6e4a:0x997c54,a);
      box(x,top+.026,z,.343,.028,.241,0xbb976b,a);
      steel(x-.167*Math.sign(x),top-.006,z,.006,.031,.102,0x765739);
      box(x-.171*Math.sign(x),top-.006,z,.004,.023,.087,0xdfcfa8);
    }
  }
  function books(x,y,z,count){
    const hues=[0x785549,0x4b5955,0x394655,0x907c65,0x693b28,0x746146];
    const s=Math.sign(x);
    for(let j=0;j<count;j++){
      const w=.023+rng()*.04,h=.171+.118*rng(),d=.174+rng()*.08;
      const centre=z+w/2;
      const edge=x-d*s*.5;
      box(x,y+.5*h,centre,d,h,w,hues[Math.floor(rng()*hues.length)]);
      for(const a of [.088,.759,.84])box(edge,y+a*h,centre,.004,.004,w*.92,0xcca267);
      box(edge,y+.221*h,centre,.004,.036,w*.65,bone);
      box(x,y+h+.0006,centre,d*.93,.002,w*.86,0xb3a482);
      z+=w+.002;
    }
  }
  // Right-hand glazed study case from the opening shot. Give its shelves
  // their own pools of amber light behind the blue porcelain.
  for(let i=0;i<5;i++){
    wood(2.495,1.645,-1.95+i*.975,.415,1.479,.047,0x86664a);
    steel(2.23,1.645,-1.95+i*.975,.033,1.49,.03,iron);
  }
  for(let j=0;j<4;j++){
    const y=.92+.476*j;
    wood(2.47,y,0,.45,.037,3.943,walnut);
    steel(2.228,y,0,.037,.046,3.943,black);
    if(j===0||j===3)continue;
    lit.push([2.36,y-.025,-.989,.018,.014,1.85,0xe69b54]);
  }
  for(let i=0;i<4;i++){
    const z=-1.47+i*.975;
    if(i%2)archive(2.455,.939,z-.26,3);else books(2.48,.939,z-.437,8);
    pot(2.47,.939,z+.181,i===0?.25:i===1?.143:i===2?.176:.331,false,[0,2,1,3][i]);
    books(2.472,1.415,z-.4,6);
    if(i%2===0)archive(2.46,1.415,z+.22,3);
    else pot(2.48,1.415,z+.21,i===1?.312:.181,false,i===1?0:2);
    archive(2.46,1.891,z-.242,3);
    if(i%2)books(2.47,1.891,z-.037,7);else pot(2.457,1.891,z+.212,i===2?.317:.217,false,i===2?0:1);
  }
  point(2.08,1.57,-1.021,0xffc689,.82,2.22);
  point(1.944,1.958,1.243,0xfcc991,.716,2.38);
  for(let i=0;i<4;i++){
    const z=-1.463+i*.975;
    plane(.946,1.38,matte(0x7db4cf,{transparent:true,opacity:.071,metalness:.42,roughness:.53,depthWrite:false}),2.235,1.63,z,-PI/2);
    steel(2.212,1.517,z+.412,.03,.207,.022,brass);
  }
  // A set of working proofs, including the signed card on the table.
  wood(-2.661,1.66,-.422,.105,1.24,2.665,walnut);
  box(-2.597,1.66,-.422,.029,1.168,2.595,0x393f40);
  const copies=matte(0xcac6ba,{map:new T.CanvasTexture(record)});
  copies.map.colorSpace=T.SRGBColorSpace;
  function pinned(z,y,w,h,m,angle){
    const sheet=plane(w,h,m,-2.576+rng()*.009,y,z,PI/2);
    sheet.rotateZ(angle);
    tube(-2.556,y+h*.46,z,.009,.022,brass,PI/2);
  }
  pinned(-1.267,1.73,.585,.78,folio,-.04);
  pinned(-.604,1.929,.392,.403,copies,.07);
  pinned(.362,1.628,.567,.756,details[0],.02);
  pinned(-.283,1.412,.305,.406,details[1],-.025);
  steel(-2.488,2.297,-.422,.283,.041,2.678,iron);
  lit.push([-2.392,2.276,-.422,.046,.018,2.551,0xffe6b4]);
  point(-2.197,1.996,-.654,0xffcd86,.94,2.53);
  point(-2.172,1.833,.529,0xffe6ba,.487,2.11);
  archive(-2.453,.902,-1.719,3);
  archive(-2.416,.902,-1.427,2);
  books(-2.437,.902,1.114,10);
  pot(-2.426,.902,-1.124,.159,true);
  paperStack(-2.327,.902,.462,6,1.505);
  for(let j=0;j<10;j++)bottle(-2.439+j%2*.096,.902,.748+.077*Math.floor(j/2),.099+.06*rng());
  // Stereo inspection microscope, eyepieces angled toward the open aisle.
  box(-2.361,.934,-.246,.304,.061,.253,0xa69889);
  tube(-2.482,1.149,-.246,.016,.421,0xbdc0b9);
  box(-2.388,1.292,-.246,.213,.077,.091,0x979891);
  tube(-2.324,1.227,-.246,.062,.097,0xaca99e);
  tube(-2.324,1.155,-.246,.041,.063,black);
  tube(-2.324,1.125,-.246,.042,.014,brass);
  tube(-2.324,.972,-.246,.087,.023,black);
  for(const d of [-1,1]){
    tube(-2.255,1.354,-.246+d*.034,.021,.153,black,-.92);
    tube(-2.193,1.402,-.246+d*.034,.029,.023,iron,-.92);
    tube(-2.451,1.282,-.246+d*.067,.033,.043,black,0,PI/2);
  }

  // Service door and the spill of the corridor night light.
  const doorX=1.075;
  wood(doorX,1.094,2.254,1.055,2.158,.066,0x745749);
  for(const s of [-1,1]){
    wood(doorX+s*.55,1.11,2.218,.068,2.22,.103,0x654a3a);
    steel(doorX+s*.158,1.639,2.199,.017,.64,.047,iron);
    steel(doorX,1.639+s*.319,2.199,.33,.019,.047,iron);
    lit.push([doorX+s*.517,1.09,2.221,.006,2.13,.008,0xab8353]);
  }
  wood(doorX,2.21,2.218,1.163,.07,.103,0x664b39);
  steel(doorX,.204,2.211,.937,.286,.021,iron);
  steel(doorX-.41,1.033,2.189,.057,.218,.039,brass);
  steel(doorX-.352,1.067,2.144,.148,.026,.076,brass);
  const frosted=paint(128,256,c=>{
    const g=c.createLinearGradient(0,0,0,256);
    g.addColorStop(0,'#ffda95');g.addColorStop(.39,'#c49662');g.addColorStop(1,'#634e40');
    c.fillStyle=g;c.fillRect(0,0,128,256);
    for(let i=0;i<64;i++){
      c.fillStyle=i%2?'#9d682c31':'#f7eac742';c.fillRect(2*i,0,1,256);
    }
  });
  plane(.303,.644,unlit({map:frosted}),doorX,1.639,2.208,PI);
  lit.push([doorX,.015,2.217,1.035,.018,.013,0xe9b572]);
  point(doorX,.069,2.141,0xffb967,.167,.958);
  point(.793,1.709,1.878,0xffc578,.204,1.55);
  // Wall clock follows the paused recording, down to the same minute.
  const face=paint(512,512,c=>{
    c.translate(256,256);
    c.fillStyle='#d6ceb7';c.beginPath();c.arc(0,0,256,0,2*PI);c.fill();
    c.fillStyle='#201b18';c.font='32px Georgia,serif';c.textAlign='center';
    for(let i=0;i<60;i++){
      c.fillRect(-2,-238,4,i%5?11:28);c.rotate(PI/30);
    }
    for(let i=1;i<=12;i++)c.fillText(i,181*sin(PI*i/6),12-181*cos(PI*i/6));
    for(const [angle,w,h,color] of [[11.783*PI/6,12,125,'#291e18'],[47*PI/30,8,173,'#251d19'],[.81,3,191,'#9f4526']]){
      c.save();c.rotate(angle);c.fillStyle=color;c.fillRect(-w/2,-h,w,h+24);c.restore();
    }
    c.beginPath();c.arc(0,0,13,0,2*PI);c.fill();
  });
  tube(-.12,1.968,2.254,.184,.076,black,0,PI/2);
  const dial=add(new T.CircleGeometry(.17,64),matte(0xffffff,{map:face}),-.12,1.968,2.214);
  dial.rotation.y=PI;
  add(new T.TorusGeometry(.17,.006,10,64),brassMat,-.12,1.968,2.211);
  // A bank of flat boxes on a low return, tucked under two framed proofs.
  wood(-.993,.403,2.096,1.525,.806,.392,0x805940);
  wood(-.993,.827,2.085,1.563,.045,.423,walnut);
  for(let i=0;i<4;i++){
    const x=-1.551+i*.373;
    wood(x,.443,1.891,.364,.67,.032,0xa67e5a);
    steel(x+(i%2?-.136:.136),.537,1.864,.018,.186,.04,brass);
  }
  for(let i=0;i<3;i++){
    const x=-1.442+.375*i;
    for(let j=0;j<2+i%2;j++){
      box(x,.89+j*.084,2.064,.323,.081,.248,0xb19671);
      box(x,.895+j*.084,1.938,.093,.032,.01,bone);
      box(x,.902+j*.084,2.064,.332,.012,.254,0x775e42);
    }
  }
  pot(-.397,.85,2.068,.142,false,1);
  for(const x of [-1.401,-.786]){
    wood(x,1.755,2.253,.495,.648,.053,0x503e33);
    plane(.418,.557,x<-1?details[2]:details[1],x,1.755,2.223,PI);
  }
  // Shallow radiator and archive jars on the sill.
  box(0,.459,-2.206,2.465,.54,.088,iron);
  for(let i=0;i<36;i++)box(-1.176+i*.0672,.453,-2.146,.049,.542,.122,0x697373);
  for(const s of [-1,1]){
    tube(s*1.24,.121,-2.162,.019,.24,0x8e795e);
    box(s*1.232,.204,-2.162,.117,.054,.06,iron);
  }
  pot(1.443,.872,-2.18,.244);
  pot(1.208,.872,-2.173,.102,false,3);
  // Bound folders left on the sill. Their linen spines face indoors.
  for(let j=0;j<6;j++){
    const x=-1.551+j*.056,h=.209+rng()*.109;
    box(x,.872+h/2,-2.193,.053,h,.203,j%2?0x673426:0x28383e);
    box(x,.909,-2.089,.031,.051,.007,bone);
    for(const d of [.036,.047])box(x,.872+h-d,-2.089,.051,.004,.007,brass);
  }
  for(const x of [-1.33,1.33]){
    steel(x,2.913,-.26,.181,.102,2.11,iron);
    lit.push([x,2.856,-.26,.128,.009,2.057,0x6c7783]);
  }
  point(.128,1.896,-1.946,0x93d6ff,3.91,4.67);
  point(-.113,1.53,.045,0xffcd86,1.05,2.824);
  point(-.614,2.27,1.637,0xffcc89,.936,2.229);
  scene.environmentIntensity=.362;
  const timber=mats.wood.clone();timber.color.setHex(0xffffff);timber.bumpScale=.0009;
  const cube=new T.BoxGeometry();
  instances(scene,cube,timber,boards,false);
  instances(scene,cube,matte(0xffffff),boxes,false);
  instances(scene,cube,matte(0xffffff,{roughness:.39,metalness:.54}),metal,false);
  instances(scene,cube,unlit({}),lit,false,false);
  const bulbs=paint(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#ffffffef');g.addColorStop(.24,'#ffffffdc');
    g.addColorStop(.39,'#ffffff52');g.addColorStop(1,'#ffffff00');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  instances(scene,new T.PlaneGeometry(),unlit({map:bulbs,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),glints,false,false);
  instances(scene,new T.CylinderGeometry(1,1,1,24),matte(0xffffff,{roughness:.38,metalness:.39}),rods,false);
  instances(scene,new T.CylinderGeometry(.21,1,1,12),matte(0xffffff),tips,false);
  const pollen=table.children.find(o=>o.isPoints);
  function update(time=0){
    glassTime.value=time;
    for(let i=0;i<drops.length;i++){
      const [x,phase,h,speed]=drops[i],u=(phase+time*speed*.256)%1;
      const y=2.5-1.54*u;
      lines.setXYZ(2*i,x,y,-2.334);
      lines.setXYZ(2*i+1,x+.001,y-h,-2.334);
    }
    lines.needsUpdate=true;
    if(pollen)pollen.position.set(.7*sin(time*.12),.54*cos(time*.337),.68*sin(time*.156));
  }
  update(0);

  // Clip each component of the displacement against the furniture, leaving
  // the tangential component free for sliding along a drawer or table edge.
  const solids=[[-.755,.755,-.57,.57],[-1.515,-.73,.141,.882],[-1.963,-.041,1.69,2.3]];
  function move(p,dx,dz){
    const clamp=T.MathUtils.clamp;
    const count=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.082));
    for(let i=0;i<count;i++){
      p.x=clamp(p.x+dx/count,-1.882,1.882);
      for(const [l,r,b,f] of solids){
        if(p.x>l&&p.x<r&&p.z>b&&p.z<f)p.x=dx>0?l:r;
      }
      p.z=clamp(p.z+dz/count,-1.862,2.012);
      for(const [l,r,b,f] of solids){
        if(p.x>l&&p.x<r&&p.z>b&&p.z<f)p.z=dz>0?b:f;
      }
    }
  }
  return {scene,spawn,places,move,update,record};
}

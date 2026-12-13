import * as T from 'three';

// Bind the sculpture directly to the capture skeleton. One shared draw per creature,
// including all the clay feathers, brows, teeth, glaze colours and whiskers.
const ink=0x100f15,amber=0x8d501d,jade=0x174440,ivory=0xe6be81,gold=0xd99b46,red=0x91250f;
const kinds={
  guardian:[jade,amber,ivory], clay:[0x552812,jade,0xd59d54], fox:[0x62251f,0x301433,0xf3d7bf],
  ape:[0x615356,0x45302e,0xf1e6c9], zhuque:[0x7d1516,0xe05b16,gold],
  market:[0x433154,0x1a786d,ivory],pingkang:[0x822046,0xe0979a,0xfff2d3],
  qujiang:[0xb52c19,0x126869,0xffb34c],daming:[0x34324c,0x993621,0xfff2d8],
  hanyuan:[0x312138,0x8f3d23,0xf7c264],secret:[0x1f3943,0x3f8b94,0xb8faff]
};
const cache=new Map();
const glaze=new T.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:.28});
glaze.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 clay;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nclay=position;');
  s.fragmentShader='varying vec3 clay;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float wash=sin(clay.x*64.+sin(clay.z*36.)+sin(clay.y*15.));
    float kiln=sin(clay.x*211.+clay.z*53.+sin(clay.y*109.));
    float drip=sin(49.*clay.x+41.*clay.z+3.2*sin(8.*clay.y+wash));
    float speck=fract(sin(dot(floor(clay*193.),vec3(11.52,78.23,42.61)))*4721.);
    float edgeBand=sin(clay.y*111.+sin(37.*clay.x+clay.z*51.)*1.8+5.*wash);
    float shade=.46+.17*wash+.09*kiln+.12*drip+.19*speck;
    diffuseColor.rgb*=shade;
    diffuseColor.rgb+=vec3(.122,.061,.014)*smoothstep(.71,1.,edgeBand)*max(0.,drip);
    diffuseColor.rgb*=smoothstep(.01,.58,clay.y)*.85+.15;
  `).replace('#include <opaque_fragment>',`
    float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    outgoingLight+=.085*edge*vec3(1.,.75,.42);
    if(vColor.r>1.5) outgoingLight=vColor.rgb;
    #include <opaque_fragment>
  `);
};
function sculpture(template,id){
  if(cache.has(id))return cache.get(id);
  const [body,accent,mask]=kinds[id];
  const fox=id==='fox'||id==='pingkang',ape=id==='ape'||id==='daming',dragon=id==='qujiang';
  const crown=id==='hanyuan'||id==='secret',market=id==='market';
  const boss=!['guardian','clay','ape','fox'].includes(id);
  const P=[],C=[],B=[],W=[],I=[];
  const bones=template.skeleton.bones;
  const eye=new T.Color(2.2,.074,.004);
  function add(g,joint,color){
    const b=bones.findIndex(o=>o.name==='mixamorig'+joint);
    if(b<0)throw new Error('未知骨架 '+joint);
    const c=new T.Color(color),attr=g.attributes.position,base=P.length/3;
    P.push(...attr.array);
    for(let i=0;i<attr.count;i++){
      C.push(c.r,c.g,c.b);B.push(b,0,0,0);W.push(1,0,0,0);
    }
    if(g.index)for(const n of g.index.array)I.push(n+base);
    else for(let i=0;i<attr.count;i++)I.push(base+i);
  }
  function oval(b,c,x,y,z,w,h,d,tilt=0,pitch=0){
    const g=new T.SphereGeometry(1,boss?12:8,boss?8:5);
    g.scale(w,h,d).rotateZ(tilt).rotateX(pitch).translate(x,y,z);add(g,b,c);
  }
  // Sweep a tapered cross-section along a curved centreline.
  function curl(b,c,rows,flat=1){
    const path=new T.CatmullRomCurve3(rows.map(p=>new T.Vector3(...p)));
    const n=(rows.length-1)*(boss?4:2),sides=boss?8:6;
    const g=new T.TubeGeometry(path,n,1,sides,false),v=g.attributes.position;
    const q=new T.Vector3();
    for(let i=0;i<=n;i++){
      const t=i/n,k=t*(rows.length-1),j=Math.min(rows.length-2,Math.floor(k));
      const center=path.getPoint(t),radius=T.MathUtils.lerp(rows[j][3],rows[j+1][3],k-j);
      for(let h=0;h<=sides;h++){
        const a=h*2*Math.PI/sides;
        q.copy(center).addScaledVector(g.normals[i],-Math.cos(a)*radius).addScaledVector(g.binormals[i],Math.sin(a)*radius);
        v.setXYZ(i*(sides+1)+h,q.x,q.y,center.z+(q.z-center.z)*flat);
      }
    }
    add(g,b,c);
  }
  function loop(b,c,x,y,z,r,t,angle=0){
    add(new T.TorusGeometry(r,t,5,boss?32:16).rotateX(angle).translate(x,y,z),b,c);
  }
  const chest='Spine2',head='Head',hips='Hips';
  const bulk=ape?1.43:fox?.86:1.13;
  oval('Spine1',body,0,1.3,-.03,.205*bulk,.33,.18);
  oval(chest,body,0,1.5,-.025,.29*bulk,.255,.207*bulk);
  oval(hips,body,0,1.06,-.035,.225*bulk,.22,.193);
  oval('Neck',accent,0,1.64,.016,.16,.165,.16);
  for(let i=0;i<3;i++)oval('Spine1',i===1?accent:gold,0,1.19+i*.039,-.032,.229*bulk,.035,.193);
  loop(chest,gold,0,1.46,.19*bulk,.108,.019);
  oval(chest,accent,0,1.46,.19*bulk,.108,.106,.036);
  oval(chest,mask,0,1.46,.227*bulk,.045,.049,.017);
  for(const s of [-1,1]){
    const side=s>0?'Left':'Right',arm=side+'Arm',low=side+'ForeArm',hand=side+'Hand';
    const leg=side+'UpLeg',shin=side+'Leg',foot=side+'Foot';
    // Shingled scales and a trailing mantle break up the outline as the torso flexes.
    for(let j=0;j<4;j++){
      const x=.064+j*.052;
      curl(hips,j%2?body:accent,[[s*x,1.16,.125-j*.048,.078],[s*(x+.051),.885,.163-j*.086,.096],[s*(x+.092),.586+j*.06,.147-j*.139,.004]],.41);
      if(!ape)curl(chest,j%2?body:accent,[[s*.083,1.55-j*.047,.148,.061],[s*.228*bulk,1.605-j*.064,.129,.058],[s*.32*bulk,1.656-j*.091,.015,.004]],.55);
    }
    for(let j=0;j<3;j++){
      curl(arm,j===1?accent:body,[[s*(.143+j*.073),1.68,.027,.09],[s*(.26+j*.076),1.69,.136,.079],[s*(.33+j*.07),1.62,.187,.003]]);
      curl(low,j===1?accent:body,[[s*(.63+j*.097),1.665,.02,.122],[s*(.614+j*.097),1.756,.021,.086],[s*(.485+j*.116),1.88-j*.035,-.076,.001]]);
      curl(shin,j===2?gold:body,[[s*(.074+j*.039),.674,.135,.059],[s*(.094+j*.04),.554,.131,.049],[s*(.083+j*.039),.28,-.034,.003]]);
    }
    oval(leg,body,.11*s,.856,.04,.141*bulk,.275,.151,0,-.29);
    oval(shin,body,.117*s,.492,-.02,.105,.279,.122,0,.52);
    oval(shin,body,.115*s,.65,.136,.107,.128,.085);
    oval(foot,ink,.121*s,.161,-.044,.103,.201,.106,0,-.64);
    oval(foot,accent,.128*s,.082,.035,.132,.083,.175);
    for(let j=-1;j<=1;j++)oval(foot,mask,.124*s+.06*j,.063,.174,.035,.046,.071);
    oval(arm,body,.35*s,1.665,0,.26,.126*bulk,.121*bulk);
    oval(arm,accent,.236*s,1.665,0,.175,.149*bulk,.169*bulk);
    oval(low,body,.735*s,1.665,0,.252,.097*bulk,.103*bulk);
    oval(low,gold,.881*s,1.665,0,.031,.103*bulk,.112*bulk);
    oval(hand,body,1.005*s,1.655,0,.13*bulk,.112*bulk,.118*bulk);
    for(let j=-1;j<=1;j++)curl(hand,mask,[[1.03*s,1.64,j*.061,.038],[1.175*s,1.60,j*.067,.027],[1.2*s,1.427,j*.066,.001]]);
    if(fox||market){
      for(let i=0;i<3;i++)curl(hips,i===1?gold:accent,[[s*(.1+i*.055),1.19,.09,.054],[s*(.16+i*.06),.94,.116,.083],[s*(.27+i*.083),.57+i*.14,-.172,.004]],.32);
    }else if(ape){
      for(let i=0;i<5;i++)curl(arm,mask,[[s*(.17+i*.04),1.74,.012,.09],[s*(.22+i*.045),1.74,.11,.082],[s*(.29+i*.08),1.58,.17,.001]]);
      for(let i=0;i<3;i++)curl(low,mask,[[s*(.6+i*.085),1.74,0,.078],[s*(.58+i*.09),1.78,-.05,.062],[s*(.47+i*.11),1.81,-.22,.001]]);
    }else{
      for(let i=0;i<(boss?7:4);i++){
        const length=boss?1.02:.66;
        curl(chest,[accent,mask,body,gold][i%4],[[s*.16,1.52,-.091,.075],[s*.36,1.66-i*.04,-.19,.104],
          [s*length*.77,1.79-i*.079,-.24,.061],[s*(length-i*.038),2.05-i*.125,-.36,.001]],.66);
      }
    }
  }
  // Paired glazed cheeks, brow ridges, deep mouth and projecting canines.
  oval(head,body,0,1.774,.102,.233,.255,.218);
  oval(head,ape?0x4e2122:mask,0,1.786,.21,fox?.185:.206,ape?.176:.222,.172);
  const snout=dragon?.18:fox?.114:ape?.053:0;
  oval(head,ink,0,1.642,.34+snout,.132,.094,.061);
  oval(head,mask,0,1.563,.303+snout,.12,.046,.106);
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      curl(head,j===2?accent:mask,[[s*.139,1.81-j*.04,.295,.054],[s*.213,1.767-j*.055,.249,.043],[s*(.347-j*.029),1.838-j*.14,.122,.001]]);
      if(!fox&&!ape)curl(head,j===1?accent:body,[[s*(.042+j*.036),1.608,.281,.042],[s*(.069+j*.041),1.5,.32,.031],[s*(.105+j*.038),1.345+j*.029,.213,.001]]);
    }
    oval(head,accent,.111*s,1.742,.327,.105,.071,.059,s*.31);
    oval(head,ink,.087*s,1.804,.356,.082,.052,.038,s*.37);
    oval(head,eye,.089*s,1.805,.387,fox?.052:.039,fox?.011:.018,.02,s*.34);
    oval(head,ink,.089*s,1.805,.405,.005,.016,.005,s*.34);
    curl(head,accent,[[s*.005,1.834,.381,.02],[s*.097,1.878,.358,.042],[s*.21,1.919,.268,.006]]);
    oval(head,ape?0x74392e:mask,.051*s,1.705,.369+snout*.5,fox?.055:.079,.061,.072+snout*.5);
    if(dragon||fox)curl(head,accent,[[s*.155,1.776,.317,.032],[s*.07,1.752,.438,.022],[s*.043,1.736,.43+snout,.004]]);
    for(let j=0;j<3;j++){
      const px=s*(.018+j*.023),z=.394+snout;
      curl(head,ivory,[[px,1.676,z,.014],[px,1.651,z+.003,.009],[px,1.625+.01*(j%2),z-.01,.001]]);
    }
    if(!fox)curl(head,ivory,[[s*.081,1.69,.398+snout,.032],[s*.105,1.631,.415+snout,.022],[s*.086,1.536,.407+snout,.001]]);
    if(fox){
      curl(head,body,[[s*.119,1.898,.09,.093],[s*.19,2.064,.083,.072],[s*.267,2.236,.014,.001]],.64);
      curl(head,mask,[[s*.125,1.932,.152,.048],[s*.184,2.04,.138,.043],[s*.233,2.16,.084,.001]],.44);
    }else if(ape){
      oval(head,accent,s*.21,1.79,.132,.083,.102,.055);
      for(let i=0;i<4;i++)curl(head,mask,[[s*.17,1.882-i*.06,.2,.065],[s*.216,1.88-i*.067,.18,.061],[s*(.38-i*.036),1.97-i*.14,.05,.001]]);
    }else{
      curl(head,gold,[[s*.133,1.922,.101,.079],[s*.284,2.088,.06,.056],[s*.285,2.245,-.023,.031],[s*.191,2.318,.024,.001]]);
      oval(head,accent,s*.246,1.842,.057,.076,.17,.076,-s*.95);
      if(dragon){
        curl(head,mask,[[s*.19,1.941,.04,.062],[s*.38,2.104,-.07,.044],[s*.588,2.125,-.23,.028],[s*.67,2.306,-.413,.001]]);
        for(let i=0;i<4;i++)curl(head,i%2?gold:body,[[s*(.068+i*.013),1.596,.492,.034],[s*(.089+i*.021),1.49,.46,.039],[s*(.032+i*.065),1.226+i*.046,.246,.001]]);
      }
      if(dragon||crown)curl(head,mask,[[s*.265,2.089,.008,.047],[s*.45,2.19,-.06,.027],[s*.5,2.37,-.21,.001]]);
    }
    if(dragon){
      curl(head,gold,[[s*.08,1.713,.429+snout,.017],[s*.32,1.59,.53,.015],[s*.65,1.72,.27,.009],[s*.57,1.94,.19,.001]]);
    }
  }
  oval(head,ink,0,1.755,.419+snout,fox?.035:.069,ape?.062:.039,.039);
  if(ape){
    for(const s of [-1,1]){
      oval(head,ink,s*.042,1.729,.429+snout,.041,.033,.034);
      for(let i=0;i<6;i++)curl(head,mask,[[s*(.018+i*.029),1.932,.25,.05],[s*(.003+i*.046),2.014-i*.014,.16,.057],[s*(.009+i*.069),2.186-i*.055,-.17,.004]]);
    }
  }
  if(crown){
    loop(head,ink,0,1.921,.361,.068,.018);
    oval(head,eye,0,1.918,.374,.015,.047,.014);
  }
  if(!crown)oval(head,red,0,1.92,.353,.022,.055,.015);
  if(fox){
    const count=boss?9:1;
    for(let i=0;i<count;i++){
      const a=boss?(i-(count-1)/2)*.45:1.56,dx=Math.sin(a),dy=Math.cos(a);
      const tail=[[0,1.02,-.16,.062],[dx*.43,.909,-.56,.115],[dx*.83,1.14+dy*.48,-.83,.167],[dx*1.12,1.32+dy*.97,-1,.08]];
      curl(hips,body,tail);curl(hips,accent,[tail[3],[dx*1.21,1.4+dy*1.04,-.98,.083],[dx*1.29,1.5+dy*1.21,-.846,.001]]);
    }
  }
  if(!fox&&!ape&&!dragon)for(const s of [-1,1]){
    curl(head,accent,[[s*.113,1.716,.396,.019],[s*.21,1.589,.436,.014],[s*.355,1.64,.357,.01],[s*.34,1.72,.32,.001]]);
  }
  if(ape)for(let i=-3;i<=3;i++)curl(head,mask,[[i*.038,1.62,.307,.044],[i*.045,1.542,.307,.047],[i*.061,1.355+Math.abs(i)*.057,.25,.001]]);
  if(crown||market||id==='daming'){
    loop(chest,gold,0,1.766,-.385,.667,.034);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,x=Math.sin(a),y=Math.cos(a);
      if(market){
        const shape=new T.Shape();shape.absarc(0,0,.145,0,Math.PI*2,false);
        const hole=new T.Path();hole.moveTo(-.05,-.05);hole.lineTo(-.05,.05);hole.lineTo(.05,.05);hole.lineTo(.05,-.05);hole.closePath();shape.holes.push(hole);
        add(new T.ExtrudeGeometry(shape,{depth:.022,bevelEnabled:false,curveSegments:12}).translate(x*.667,1.766+y*.667,-.353),chest,gold);
      }else curl(chest,accent,[[x*.62,1.766+y*.62,-.373,.062],[x*.76,1.766+y*.76,-.365,.042],[x*.95+y*.08,1.766+y*.95-x*.08,-.4,.001]]);
    }
  }
  if(id==='zhuque'||crown){
    for(let i=-3;i<=3;i++)curl(head,i%2?accent:gold,[[i*.032,1.919,.182,.055],[i*.061,2.059,.12,.068],[i*.05,2.224,-.021,.043],[i*.07,2.467-Math.abs(i)*.095,-.057,.001]]);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(P,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(C,3));
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(B,4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(W,4));
  geometry.setIndex(I);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  cache.set(id,geometry);return geometry;
}

export function demonRig(shared,e,area){
  const boss=e.role==='boss';
  const id=boss?(e.secret?'secret':area.id):e.role==='runner'?'fox':e.role==='elite'?'ape':e.id%3?'guardian':'clay';
  const geometry=sculpture(shared.templates[boss?'oni_boss':'oni_grunt'],id);
  const shape=()=>geometry;
  return {...shared,art:{geometry:shape,corpseGeometry:shape},material:()=>glaze};
}

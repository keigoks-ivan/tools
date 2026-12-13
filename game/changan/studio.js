import { autograph } from './handwriting.js';

// One studio unit is a centimetre. The back of the fictional mirror faces
// the camera. Carve a matching pair of birds and cloud scrolls into a radial
// casting using a height field. Every raised contour is part of the mesh.
const {sin,cos,PI,abs,min,max,pow}=Math;
const tau=2*PI;
const sat=u=>min(1,max(0,u));
const ease=u=>{u=sat(u);return u*u*(3-2*u);};
const mix=(a,b,t)=>a+(b-a)*t;

function register(draw,size=1024) {
  const c=document.createElement('canvas');
  c.width=c.height=size;
  draw(c.getContext('2d'),size);
  return c;
}

function ornament() {
  const plate=register(ctx=>{
    ctx.fillStyle='#171717';ctx.fillRect(0,0,1024,1024);
    ctx.translate(512,512);
    ctx.lineCap=ctx.lineJoin='round';
    const carve=(d,width,colour='#cfcfcf',fill=false)=>{
      const path=new Path2D(d);
      ctx.lineWidth=width;ctx.strokeStyle=ctx.fillStyle=colour;
      if(fill)ctx.fill(path);else ctx.stroke(path);
    };
    const oval=(x,y,a,b,r,colour)=>{
      ctx.beginPath();ctx.ellipse(x,y,a,b,r,0,tau);ctx.fillStyle=colour;ctx.fill();
    };
    for (let i=0;i<8;i++) {
      ctx.save();ctx.rotate(i*PI/4);
      carve('M-119 -375 Q-91 -364 -52 -391 C-6 -424 -32 -453 -63 -431 C-87 -413 -58 -397 -46 -414',11);
      carve('M-88 -374 Q-63 -368 -27 -388 C7 -412 29 -417 62 -394 Q97 -369 117 -377',8);
      carve('M119 -387 Q85 -391 74 -420 C62 -458 15 -442 28 -422 Q40 -407 51 -425',10);
      carve('M-13 -414 Q-23 -442 4 -458 Q-11 -425 14 -423',7);
      oval(0,-83,16,36,0,'#d7d7d7');
      oval(0,-80,6,24,0,'#858585');
      ctx.rotate(PI/8);
      oval(0,-74,12,26,0,'#929292');
      ctx.restore();
    }
    for (const side of [-1,1]) {
      ctx.save();
      ctx.scale(side,1);
      // Crested head, beak and ribbon, raised breast and pinions.
      carve('M119 -156 C95 -210 140 -252 193 -214 Q247 -190 227 -130 Q215 -88 239 -66 Q276 -21 247 55 Q217 128 149 95 C96 55 100 -15 157 -67 Q182 -102 157 -142 Z',1,'#a9a9a9',true);
      carve('M128 -166 Q95 -175 67 -139 Q96 -149 128 -137 L146 -155Z',1,'#dfdfdf',true);
      carve('M120 -200 C82 -224 98 -258 127 -254 Q155 -252 137 -235',9);
      carve('M134 -211 C169 -257 230 -253 244 -208 Q207 -232 172 -209',9);
      carve('M96 -149 C43 -179 58 -116 104 -123 Q127 -127 110 -140 Q64 -152 57 -91 Q46 -34 12 -54',7);
      oval(153,-179,22,18,-.26,'#eeeeee');
      oval(151,-180,13,11,-.26,'#373737');
      oval(149,-181,6,5,0,'#eeeeee');
      carve('M180 -199 Q225 -183 209 -148 Q201 -127 198 -108',12,'#dedede');
      carve('M139 -128 Q164 -135 182 -110 Q190 -86 161 -51 Q110 -8 139 43',9,'#e3e3e3');
      carve('M179 57 C140 -42 267 -52 264 -166 C310 -115 329 -32 291 24 Q244 98 179 57 Z',1,'#8b8b8b',true);
      for(let j=0;j<6;j++) {
        const u=204+j*7,v=19+j*8,y=-159+j*29;
        carve('M'+u+' '+v+' Q'+(279+11*j)+' '+(y+62)+' '+(267+8*j)+' '+y,10,'#ececec');
      }
      for(let j=0;j<4;j++) oval(184+j*16,8+j*11,8,28,-.4,'#eaeaea');
      carve('M205 82 C279 76 286 168 233 190 Q201 206 198 173 Q192 145 216 153',14);
      carve('M208 83 C330 69 301 218 137 238 C79 243 100 177 126 198',12);
      carve('M213 91 C212 136 120 130 130 161 C138 183 177 169 167 147',10);
      carve('M230 208 Q194 284 102 272 C63 266 51 224 84 230',11);
      carve('M175 259 Q119 311 67 297 Q40 286 67 274',8);
      carve('M182 -271 Q107 -276 65 -226 Q63 -296 182 -271',7);
      carve('M-4 149 C36 186 16 231 62 200 Q87 180 62 171 Q44 172 53 189',9);
      ctx.restore();
    }
    for(const y of [-272,258])for(let i=0;i<9;i++){
      const a=i*tau/9;
      oval(sin(a)*38,y+cos(a)*38,11,26,-a,'#d9d9d9');
      oval(sin(a)*38,y+cos(a)*38,3,14,-a,'#656565');
      oval(0,y,17,17,0,'#dedede');
    }
    for(let i=0;i<115;i++) oval(338*sin(tau*i/115),338*cos(tau*i/115),5,5,0,'#eeeeee');
  });
  const field=register(c=>{ c.filter='blur(2.3px)';c.drawImage(plate,0,0); });
  const pixels=field.getContext('2d').getImageData(0,0,1024,1024).data;
  return (x,z)=>pixels[((512+Math.floor(x*64))+(512+Math.floor(z*64))*1024)*4]/255;
}

function casting(T,rng) {
  const engraving=ornament();
  // Patina islands have a dark undercut, turquoise deposits and worn,
  // brighter high points. Pitting continues over lettering and relief.
  const noise=Float32Array.from({length:128*128},rng);
  const hash=(i,j)=>noise[(i&127)+128*(j&127)];
  const fbm=(x,z)=>{
    let f=0,w=.52;
    for(let i=0;i<6;i++) {
      const a=Math.floor(x),b=Math.floor(z),u=ease(x-a),v=ease(z-b);
      f+=w*mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v);
      x=x*2.23+30;z=z*2.23+21;w*=.51;
    }
    return f;
  };
  const ring=(r,a,w)=>Math.exp(-(((r-a)/w)**2));
  const edge=a=>7.85-.63*pow(.5-.5*cos(a*8),2.24);
  const height=(x,z)=>{
    const r=Math.hypot(x,z),d=edge(Math.atan2(z,x))-r;
    return .504+.221*engraving(x,z)+.103*ring(r,5.10,.053)+.101*ring(r,5.51,.052)
      +.09*ring(r,1.89,.082)+.123*ring(r,.865,.158)+.226*ring(d,.11,.136)+.108*ring(d,.332,.041);
  };
  const pos=[],uv=[],rgb=[],index=[],count=512,rings=226;
  const circle=(x,y,z,relief)=>{
    const f=fbm(x*1.21,z*1.21)+.112*rng()-.145*relief;
    const patina=ease((f-.592)*8.4);
    const shine=(.17+.64*relief+.31*rng())*(1-.87*ease((f-.39)*3.7));
    pos.push(x,y,z);
    uv.push(.5+x/16,.5-z/16);
    rgb.push(mix(.56*shine,.042,patina),mix(.337*shine,.143,patina),mix(.133*shine,.117,patina));
  };
  for (let j=0;j<=rings+2;j++) {
    for(let i=0;i<count;i++) {
      const a=tau*i/count,r=j<rings?edge(a)*j/rings:edge(a)-(j===rings+2 ? .04:0);
      const x=sin(a)*r,z=cos(a)*r,h=height(x,z);
      const y=(j<=rings?h:j===rings+1 ? .338:.119)+.006*(rng()-.5);
      circle(x,y,z,max(0,(y-.492)*4));
      if(j){
        const v=j*count+i,k=j*count+(i+1)%count;
        index.push(v-count,v,k-count,k-count,v,k);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();
  const size=512,bytes=Uint8Array.from({length:size*size},()=>Math.floor(rng()*255));
  const pit=new T.DataTexture(bytes,size,size,T.RedFormat);
  pit.wrapS=pit.wrapT=T.RepeatWrapping;
  pit.repeat.setScalar(2.5);
  pit.minFilter=T.LinearMipmapLinearFilter;pit.magFilter=T.LinearFilter;
  pit.generateMipmaps=pit.needsUpdate=true;
  const material=new T.MeshStandardMaterial({vertexColors:true,metalness:.78,roughness:.505,bumpMap:pit,bumpScale:.0042});
  return {mesh:new T.Mesh(g,material),height};
}

export function createStudio(T,mats) {
  let seed=742;
  const rng=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.145,225);
  const {mesh, height}=casting(T,rng);
  mesh.receiveShadow=mesh.castShadow=true;
  scene.add(mesh);
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const standard=(color,metalness=.04,roughness=.77)=>new T.MeshStandardMaterial({color,metalness,roughness});
  const add=(g,m,x=0,y=0,z=0,parent=scene)=>{
    const obj=new T.Mesh(g,m);
    obj.position.set(x,y,z);
    obj.receiveShadow=obj.castShadow=true;parent.add(obj);return obj;
  };
  const board=(m,x,y,z,w,h,d,a=0)=>add(new T.BoxGeometry(w,h,d),m,x,y,z).rotateY(a);
  const rod=(m,x,y,z,r,h,end=r,parent=scene)=>add(new T.CylinderGeometry(end,r,h,32),m,x,y,z,parent);
  const texture=canvas=>{
    const tex=new T.CanvasTexture(canvas);
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
  };
  const print=(m,x,y,z,w,h,a)=>{
    const obj=add(new T.PlaneGeometry(w,h).rotateX(-PI/2),m,x,y,z);
    obj.rotation.y=a;return obj;
  };
  const alloy=standard(0x856038,.81,.379),silver=standard(0xb4b9bd,.84,.27);
  const lacquer=standard(0x16222f,.48,.315),matte=standard(0x121722),ivory=standard(0xc5b796);
  const charcoal=standard(0x292e31),linen=mats.cloth.clone();
  linen.color.setHex(0x364863);
  linen.map=linen.bumpMap=linen.map.clone();
  linen.map.repeat.set(9.4,6.6);linen.bumpScale=.014;
  const pad=mats.cloth.clone();pad.color.setHex(0x536477);
  const knob=alloy.clone();knob.roughness=.45;
  knob.map=mats.stone.map.clone();knob.map.repeat.set(3,2);
  knob.bumpMap=mesh.material.bumpMap;knob.bumpScale=.021;
  rod(knob,0,.721,0,.872,.26,.746);
  const arch=new T.TorusGeometry(.589,.246,18,42,PI);
  add(arch,knob,0,.808,0).rotateY(.286);
  for(const r of [.732,.835])add(new T.TorusGeometry(r,.045,8,64),knob,0,.833,0).rotateX(PI/2);
  // Dark work mat with a separate pad.
  // The first view catches the edge of an open tray, conservation jars
  // and a paper delivery tag tied to the inspection pad.
  const wall=mats.wood.clone();wall.color.setHex(0x44342d);
  board(wall,0,-1.124,0,115,1.46,78);
  board(linen,0,-.373,0,72,.059,51,.014);
  const tray=mats.wood.clone();tray.color.setHex(0x785643);
  board(tray,-3,-.142,-19.42,18,.4,7.2);
  for(const side of [-1,1]){
    board(tray,-3,1.07,-19.42+side*3.5,18,2.72,.28);
    board(tray,-3+side*8.9,1.07,-19.42,.28,2.72,7.2);
  }
  const glass=standard(0x58402d,.44,.196);
  const labels=texture(register(c=>{
    c.scale(.5,.5);
    c.fillStyle='#bdb095';c.fillRect(0,0,1024,1024);
    c.textAlign='center';
    for(let i=0;i<4;i++){
      const y=i*256;
      c.fillStyle='#6a3931';c.fillRect(0,y+29,1024,7);c.fillRect(0,y+224,1024,4);
      c.fillStyle='#2c2924';c.font='bold 78px "Songti TC",serif';
      c.fillText(['試　樣','蒸餾水','色　粉','樹　脂'][i],512,y+127);
      c.font='49px Georgia';c.fillText('No. 0'+(i+1),512,y+193);
    }
  },512));
  for(let i=0;i<4;i++){
    const x=-9.4+i*4.25,h=4.3+1.8*(i%2),z=-19.45+rng()*.86;
    const mat=labels.clone();mat.repeat.set(1,.25);mat.offset.set(0,.75-i*.25);mat.needsUpdate=true;
    const label=new T.MeshStandardMaterial({map:mat,roughness:.82});
    rod(glass,x,h*.5,z,1.78,h);
    rod(label,x,h*.45,z,1.8,h*.47).rotateY(PI-.42+.51*rng());
    rod(glass,x,h+.43,z,1.78,.86,.98);
    rod(lacquer,x,h+1.3,z,1.13,1.19);
    rod(alloy,x,h+1.04,z,1.15,.08);
  }
  const tag=texture(register(c=>{
    c.scale(.5,.5);
    c.fillStyle='#f4e6c8';c.fillRect(0,0,1024,1024);
    c.scale(1,2.4);c.fillStyle='#7f3d28';
    c.font='68px "Songti TC",serif';c.fillText('交　件',201,156);
    c.fillStyle='#3a3029';c.font='94px "Kaiti TC",serif';c.fillText('明日　09:00',202,323);
    c.fillRect(202,196,712,4);
    c.beginPath();c.arc(95,200,35,0,tau);c.fill();
  },512));
  print(new T.MeshStandardMaterial({map:tag}),-9.04,-.266,14.15,7.36,3.09,.235);
  const twine=new T.CatmullRomCurve3([[-8.91,.112,9.46],[-9.8,-.019,10.78],[-13.1,-.247,13.1],[-13.7,-.23,15.32],[-11.95,-.19,14.86]].map(p=>v(...p)));
  add(new T.TubeGeometry(twine,35,.033,6),standard(0x307393));

  const stitch=texture(register((c,n)=>{
    c.strokeStyle='#c1ab7b';c.lineWidth=1.8;c.setLineDash([8,6]);
    c.strokeRect(11,11,n-22,n-22);
  }));
  print(new T.MeshStandardMaterial({map:stitch,transparent:true,opacity:.55,depthWrite:false}),0,.126,0,20.2,19.35,.123);
  board(matte,0,-.176,0,20.34,.419,19.49,.123);
  board(pad,0,.036,0,20.24,.157,19.39,.123);
  const card=texture(register(ctx=>{
    ctx.fillStyle='#e5dac1';ctx.fillRect(0,0,1024,1024);
    ctx.fillStyle='#332b28';
    ctx.fillRect(60,202,900,5);
    ctx.font='bold 60px "Songti TC",serif';ctx.fillText('文 物 修 復 記 錄',62,148);
    ctx.font='32px Georgia, serif';ctx.fillText('NO.  0742',764,142);
    ctx.strokeStyle='#877861';ctx.lineWidth=2;
    ctx.strokeRect(64,273,894,630);
    ctx.beginPath();ctx.moveTo(287,273);ctx.lineTo(287,903);
    ctx.fillStyle='#635749';ctx.font='42px "Songti TC",serif';
    ['器　名','年　代','狀　況','記　錄'].forEach((txt,i)=>{
      const y=273+157.5*i;ctx.fillText(txt,108,y+95);
      if (i>0){ctx.moveTo(64,y);ctx.lineTo(956,y);}
    });ctx.stroke();
    ctx.font='79px Restorer,"Kaiti TC",serif';ctx.fillStyle='#233847';
    ctx.save();ctx.rotate(-.036);
    ['菱花雙鸞鏡','唐','鏡背見裂痕'].forEach((txt,i)=>ctx.fillText(txt,320,385+i*157));
    autograph(ctx,366,848,87,false);
    ctx.restore();
    ctx.save();ctx.translate(755,656);ctx.rotate(-.14);
    ctx.fillStyle=ctx.strokeStyle='#a44635';ctx.lineWidth=5;
    ctx.strokeRect(0,0,167,96);ctx.strokeRect(8,8,151,80);
    ctx.font='bold 51px "Songti TC",serif';ctx.fillText('待修',33,64);
    ctx.restore();
    for(let i=0;i<13000;i++){
      ctx.fillStyle='rgba(95,75,37,.13)';ctx.fillRect(1024*rng(),1024*rng(),1+2*rng(),1);
    }
  }));
  const paper=new T.MeshStandardMaterial({map:card,roughness:.86});
  for(let i=0;i<3;i++)board(ivory,15.93,-.306+.051*i,-3.072,10.55,.043,10.82,-.124+.048*i);
  print(paper,15.93,-.164,-3.072,10.55,10.82,-.077);
  // The playhead is stuck one second from the end of the recording.
  const phone=new T.Group();
  scene.add(phone);
  phone.rotation.y=.185;
  const shell=(w,h,r,d,mat,y)=>{
    const shape=new T.Shape();
    shape.moveTo(-w/2+r,-h/2);
    shape.lineTo(w/2-r,-h/2);shape.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);
    shape.lineTo(w/2,h/2-r);shape.quadraticCurveTo(w/2,h/2,w/2-r,h/2);
    shape.lineTo(-w/2+r,h/2);shape.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);
    shape.lineTo(-w/2,-h/2+r);shape.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);
    const g=new T.ExtrudeGeometry(shape,{depth:d,bevelSize:.04,bevelThickness:.035,bevelSegments:3,curveSegments:8});
    return add(g.rotateX(-PI/2),mat,0,y,0,phone);
  };
  shell(7.12,14.77,1.03,.59,standard(0x687786,.78,.27),-.303);
  shell(7.02,14.67,.99,.1,standard(0x07090d,.35,.19),.358);
  for(const z of [-3,-1.32])add(new T.BoxGeometry(.098,.18,1.34),silver,-3.615,.009,z,phone);
  const screen=texture(register(c=>{
    c.scale(1,.475);
    const backdrop=c.createLinearGradient(0,0,770,2156);
    backdrop.addColorStop(0,'#263345');backdrop.addColorStop(.54,'#385874');backdrop.addColorStop(1,'#081626');
    c.fillStyle=backdrop;c.beginPath();c.roundRect(0,0,1024,2156,131);c.fill();
    c.clip();
    for(let i=0;i<12;i++){
      c.beginPath();c.moveTo(0,2030-i*14);
      c.bezierCurveTo(293,1222-i*48,596,1887-i*35,1024,817-i*17);
      c.lineTo(1024,2200);c.lineTo(0,2200);c.fillStyle='#07142220';c.fill();
    }
    c.fillStyle='#080b12';c.beginPath();c.roundRect(369,31,286,74,38);c.fill();
    c.textAlign='center';c.fillStyle='#d2e1ea';c.font='48px sans-serif';
    c.fillText('星期三',512,303);
    c.font='200 204px sans-serif';c.fillText('23:47',512,529);
    c.fillStyle='#071629bc';c.beginPath();c.roundRect(42,749,940,521,63);c.fill();
    c.strokeStyle='#99c1df58';c.lineWidth=3;c.stroke();
    c.fillStyle='#fff3dc';c.font='bold 100px "PingFang TC",sans-serif';c.fillText('爸',202,924);
    c.fillStyle='#bcd5e9';c.font='57px "PingFang TC",sans-serif';c.fillText('語音訊息',441,915);
    c.fillStyle='#eef9fc';c.font='74px sans-serif';c.fillText('0:07',800,924);
    c.beginPath();c.arc(202,1095,79,0,tau);c.fillStyle='#d6eef7';c.fill();
    c.beginPath();c.moveTo(182,1053);c.lineTo(248,1095);c.lineTo(182,1137);c.fillStyle='#20374b';c.fill();
    for(let j=0;j<50;j++){
      const height=10+88*pow(.5+.5*sin(j*1.17)*cos(j*.23),2)+34*rng();
      c.fillStyle=j<43?'#9dd5df':'#5a6a80';
      c.beginPath();c.roundRect(329+j*11,1095-height*.5,6,height,3);c.fill();
    }
    c.fillStyle='#eaf9ff';
    c.beginPath();c.arc(801,1095,12,0,tau);c.fill();
    c.beginPath();c.roundRect(335,2100,354,11,8);c.fill();
    const reflection=c.createLinearGradient(0,0,700,660);
    reflection.addColorStop(0,'#f3deb034');reflection.addColorStop(.65,'#f3deb005');
    c.fillStyle=reflection;c.fillRect(0,0,1024,2156);
  }));
  const display=new T.MeshBasicMaterial({map:screen,transparent:true,depthWrite:false});
  add(new T.PlaneGeometry(6.76,14.28).rotateX(-PI/2),display,0,.502,0,phone).castShadow=false;
  const spill=new T.PointLight(0x87cfee,0,12,2);
  spill.position.set(-18.9,1.2,3);scene.add(spill);
  // Steel scale along the edge of the pad.
  const ruler=texture(register(c=>{
    c.fillStyle='#d3d8d9';c.fillRect(0,0,1024,1024);
    c.fillStyle='#222a33';
    c.font='40px Georgia';
    for(let i=0;i<=150;i++){
      const x=i*6.25+43;
      c.fillRect(x,0,i%10?1:2,i%10===0?205:i%5===0?151:85);
      if(i%10===0){c.save();c.scale(1,7.1);c.fillText(String(i/10),x-11,83);c.restore();}
    }
  }));
  board(silver,-14.52,-.291,3.6,16.29,.09,1.68,1.327);
  print(new T.MeshStandardMaterial({map:ruler,metalness:.4,roughness:.55}),-14.52,-.232,3.6,16.29,1.68,1.327);
  // Tapered boxwood brushes with nickel ferrules and contrasting bristle tips.
  function brush(x,z,a,scale,pitch,lift) {
    const group=new T.Group();
    group.position.set(x,lift,z);group.rotation.y=a;group.rotation.z=-PI/2-pitch;
    group.scale.setScalar(scale);scene.add(group);
    const handle=mats.wood.clone();handle.color.setHex(0xb0723e);
    rod(handle,0,1.73,0,.347,12.46,.219,group);
    rod(silver,0,-5.923,0,.35,2.85,.328,group);
    for(const d of [-7.21,-5.44,-5.23,-4.61])rod(lacquer,0,d,0,.357,.074,.357,group);
    rod(standard(0x9f6d42),0,-8.59,0,.103,2.56,.348,group);
    const lines=[],hues=[];
    for(let j=0;j<440;j++) {
      const t=tau*rng(),r=Math.sqrt(rng());
      for(let i=0;i<3;i++) {
        const pt=u=>[cos(t)*r*(.361-.27*u),-7.28-2.76*u,sin(t)*r*(.361-.24*u)+.21*u*u];
        const shade=.35+rng()*.57;
        lines.push(...pt(i/3),...pt((i+1)/3));
        hues.push(shade,shade*.51,shade*.29,shade,shade*.56,shade*.31);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(lines,3));g.setAttribute('color',new T.Float32BufferAttribute(hues,3));
    group.add(new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true})));
  }
  brush(13.18,8.72,-.68,.939,.057,.378);brush(12.76,9.66,-.66,.744,.039,.106);
  const cup=mats.stone.clone();cup.color.setHex(0x495254);
  rod(cup,15.78,.587,-13.5,3.01,1.86,3.26);
  rod(charcoal,15.78,1.531,-13.5,2.92,.044);
  add(new T.TorusGeometry(3.18,.144,8,64),silver,15.78,1.515,-13.5).rotateX(PI/2);
  for(let i=0;i<4;i++)rod(ivory,14.3+i,1.83,-13.5,.123,7,.12).rotateX(1.54+i*.06);
  // Task light, enamel shade and a pair of movable joints.
  rod(lacquer,-17.8,.021,-10.45,5.03,.69,4.64);
  rod(lacquer,-17.8,.461,-10.45,3.16,.53,2.85);
  for (const side of [-1,1])rod(silver,-19.5,8.424,-10.45+side*.49,.146,16.51).rotateZ(.23);
  const neck=new T.Group();neck.position.set(-20.87,16,-10.45);neck.rotation.z=-PI*.33;scene.add(neck);
  rod(lacquer,0,3.94,0,.372,8.4,.384,neck);
  const lamp=new T.Group();lamp.position.set(-14.8,17.2,-10.45);lamp.rotation.z=.641;scene.add(lamp);
  rod(lacquer,0,.4,0,5.78,5.33,2.38,lamp);
  lamp.rotation.x=-.472;
  rod(lacquer,0,4.36,0,2.36,3.32,2.212,lamp);
  rod(new T.MeshBasicMaterial({color:0xffe4af}),0,-2.307,0,5.623,.051,5.635,lamp);
  add(new T.TorusGeometry(5.737,.115,8,64),alloy,0,-2.31,0,lamp).rotateX(PI/2);

  // Distant apartment lights, defocused through the workshop's wet window.
  const night=texture(register(c=>{
    const sky=c.createLinearGradient(0,0,0,1024);
    sky.addColorStop(0,'#07101a');sky.addColorStop(.75,'#243c51');sky.addColorStop(1,'#0f2132');
    c.fillStyle=sky;c.fillRect(0,0,1024,1024);
    c.filter='blur(4px)';
    for(let i=0;i<19;i++){
      const x=58*i-14,y=669+rng()*177;
      c.fillStyle=i%2?'#051525':'#102234';c.fillRect(x,y,61,377);
      for(let j=0;j<44;j++){
        if(rng()<.57)continue;
        c.fillStyle=rng()>.5?'#ffe3b8':'#8ec9ef';
        c.fillRect(x+(j%4)*13+6,y+14+Math.floor(j/4)*27,7,11);
      }
    }
    for(let i=0;i<56;i++){
      c.beginPath();c.arc(rng()*1024,699+309*rng(),rng()*12+2,0,tau);
      c.fillStyle=i%7?'#b0ddff63':'#fba87dad';c.fill();
    }
    c.filter='none';
    for(let i=0;i<680;i++){
      const x=1024*rng(),y=631+393*rng(),r=1+rng();
      c.fillStyle='#010a1455';c.fillRect(x,y,r,9*r);
      c.fillStyle='#d7ebff44';c.fillRect(x,y+7*r,r,r*2);
    }
  }));
  night.wrapS=T.MirroredRepeatWrapping;night.repeat.x=2;night.offset.x=-.5;
  const glassPane=add(new T.PlaneGeometry(370,92),new T.MeshBasicMaterial({map:night}),-2,42,-48);
  glassPane.castShadow=false;
  for(const x of [-78,-52,-26,2,30,58,86])board(matte,x,28,-47,1.05,65,1.38);
  board(matte,0,.2,-46,275,7,3.6);
  const pool=texture(register(c=>{
    const g=c.createRadialGradient(128,128,0,128,128,128);
    g.addColorStop(0,'#ffd5a081');g.addColorStop(.35,'#ffb95c36');g.addColorStop(1,'#ff962600');
    c.fillStyle=g;c.fillRect(0,0,256,256);
  },256));
  const lampGlow=new T.Sprite(new T.SpriteMaterial({map:pool,blending:T.AdditiveBlending,depthWrite:false}));
  lampGlow.scale.set(24,19,1);lampGlow.position.y=-3.8;lamp.add(lampGlow);
  scene.background=new T.Color(0x08111b);
  scene.environment=texture(register((c,n)=>{
    c.fillStyle='#171920';c.fillRect(0,0,n,n);
    c.fillStyle='#8496ad';c.fillRect(0,186,n,222);
    c.fillStyle='#ffffff';c.fillRect(380,42,65,419);c.fillRect(452,42,65,419);
    c.fillStyle='#f6c889';c.fillRect(683,58,223,169);
  }));
  scene.environment.mapping=T.EquirectangularReflectionMapping;
  scene.environmentIntensity=.54;
  scene.add(new T.HemisphereLight(0x94bfd7,0x282133,.56));
  const key=new T.SpotLight(0xffcb83,3330,74,.923,.75,2);
  key.position.set(-11.5,14,-9.4);
  key.castShadow=true;key.shadow.mapSize.set(1024,1024);
  key.shadow.bias=-.00042;key.shadow.normalBias=.028;
  key.shadow.camera.near=1;key.shadow.camera.far=65;
  scene.add(key,key.target);
  const rim=new T.PointLight(0x9dbffc,628,60,2);
  rim.position.set(6.6,8.05,-13.283);scene.add(rim);

  // The original gap between the two bird ribbons has been filled.
  const seam=[];
  for(let i=0;i<40;i++){
    const x=(i/39-.5)*.436,z=-.857+.039*cos(x*15);
    seam.push(v(x,height(x,z)+.052,z));
  }
  const seamMetal=standard(0xe8a65a,.67,.34);
  add(new T.TubeGeometry(new T.CatmullRomCurve3(seam),39,.05,10),seamMetal);
  const knot=new T.PointLight(0xffbe70,0,4.3,2);
  knot.position.set(0,1.12,-.98);scene.add(knot);
  // A narrow fissure sits on the relief, tracing both ridges and hollows.
  const path=[[-1.64,7.19],[-1.35,6.78],[-1.56,6.33],[-.63,5.92],[-.07,5.486],[.462,5.526],[.924,4.365],[1.536,4.111],[1.656,3.787],[2.165,3.484],[2.33,2.77],[2.81,2.46],[3.072,1.63],[3.892,1.354],[4.526,.482],[4.85,.534],[5.54,-.312],[6.463,-.387],[7.709,-1.12]];
  const fissure=[],dust=[];
  const shimmer=new T.ShaderMaterial({
    uniforms:{intensity:{value:0}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec3 eye,n;
      void main(){
        n=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }
    `,
    fragmentShader:`
      varying vec3 eye,n;
      uniform float intensity;
      void main(){
        float d=clamp(dot(normalize(n),normalize(eye)),0.,1.);
        float halo=pow(d,6.)*.24+pow(d,52.)*.79;
        gl_FragColor=vec4(1.,.345,.055,intensity*halo);
      }
    `
  });
  function crack(points,width){
    const edges=[];
    for (let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,w]=points[i];
      for(let j=0;j<25;j++){
        const t=j/25;
        const a=mix(x,u,t)+.011*(rng()-.5),b=mix(z,w,t)+.015*(rng()-.5);
        edges.push(v(a,height(a,b)+.036,b));
      }
    }
    const trace=new T.CatmullRomCurve3(edges);
    const cut=add(new T.TubeGeometry(trace,edges.length,width,6),new T.MeshBasicMaterial({color:0x090504}));
    cut.castShadow=false;fissure.push(cut);
    const glow=add(new T.TubeGeometry(trace,edges.length,width*7,10),shimmer);
    glow.castShadow=false;
  }
  crack(path,.019);
  crack([[1.536,4.111],[1.036,3.745],[.576,3.65],[-.22,2.84]],.009);
  crack([[3.892,1.354],[4.66,1.895],[4.839,2.24],[5.576,2.41],[5.839,2.802]],.009);
  const spark=new T.PointLight(0xff9b39,0,8,2);
  spark.position.set(2.44,.968,2.672);scene.add(spark);
  const cloud=new T.BufferGeometry(), motes=new T.PointsMaterial({color:0xffdfb0,size:.029,transparent:true,opacity:.384,depthWrite:false});
  for(let j=0;j<286;j++)dust.push(rng()*28-14,.85+rng()*10,rng()*18-10);
  cloud.setAttribute('position',new T.Float32BufferAttribute(dust,3));
  const pollen=new T.Points(cloud,motes);scene.add(pollen);
  const target=v(0,0,0);
  function frame(t) {
    const wake=ease((t-4.36)/.283);
    const hum=max(0,t-(t<4.57?4.36:4.57));
    const vibration=t<4.36||t>4.78?0:sin(hum*133)*Math.exp(-hum*13);
    phone.position.set(-22.4+.042*vibration,0,4.51+.027*vibration);
    display.opacity=wake;spill.intensity=8*wake;
    const hit=time=>time<0?0:Math.exp(-time*8)*sin(time*24);
    const knocks=hit(t-9.68)+hit(t-10.39)+hit(t-11.10);
    const open=ease((t-12.88)/.866);
    const flare=ease((t-13.744)/1.266);
    const dark=ease((t-11.45)/1.35);
    const narrow=sat((1.35-camera.aspect)/.87);
    let yaw,elevation,distance,roll,focus=0;
    if(t<4.2){
      const k=t/4.2;
      yaw=.356-.676*k;elevation=.174+.595*ease(k);
      distance=(58.5-12.8*k)*(1+.173*narrow);
      roll=-.049+.016*k;
      target.set(-2.94+.71*k+1.81*narrow,3.79-3.29*ease(k),-4.52+3.76*k);
      focus=1.2-3.83*(1-ease(k*1.32));
    }else if(t<8.6){
      const k=(t-4.2)/4.4;
      yaw=.585-.421*k;elevation=.73+.42*k;
      distance=(19.81-8.72*k)*(1+(1.35-.35*k)*narrow);
      roll=.055-.142*k;
      target.set(-20.94-1.36*k-narrow*(.91-.73*k),.502,3.13+1.228*k);
      focus=-.73*(1-ease(k*2.5));
    }else if(t<12.88){
      const k=(t-8.6)/4.28;
      yaw=-.59+.394*k;elevation=.808+.525*k;
      distance=(23.6-14.76*k)*(1+.52*narrow);
      roll=-.061+.104*k;
      target.set(-.335+.335*k,.694,-.51-.39*k+.015*knocks);
    }else{
      const k=(t-12.88)/2.12;
      yaw=.496-.37*k;elevation=1.046-.409*k;
      distance=(15.86-13.95*pow(k,1.17))*(1+.55*narrow);
      roll=.036+.176*k;
      target.set(2.637-.197*k,.611,2.547+.125*k);
    }
    camera.position.set(sin(yaw)*cos(elevation),sin(elevation),cos(yaw)*cos(elevation)).multiplyScalar(distance).add(target);
    camera.lookAt(target);camera.rotateZ(roll);
    camera.userData.focus=distance+focus;
    key.intensity=3330*(1-.88*dark+.177*knocks);
    seamMetal.emissive.setRGB(.31*dark+1.8*open,.11*dark+open,.02*dark+.12*open);
    knot.intensity=(dark*.54+open*1.57)*(1-.83*flare);
    spark.intensity=open*(.48+.105*sin(t*18))+flare*10.8;
    for(const o of fissure) o.material.color.setRGB(.013+open*4,.003+open*.874+flare*1.671,.002+open*.083+flare*.712);
    shimmer.uniforms.intensity.value=open+flare*1.91;
    pollen.position.set(t*.16,cos(t*.72)*.48,t*.144);
  }
  frame(0);
  return {scene,camera,frame,record:card.image};
}

import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, random } from '../changan/environment.js';

const {PI,sin,cos,hypot}=Math,sides=[-1,1];
const hide=0xbb8353,russet=0x885137,mane=0x583729,cream=0xe7bb81,leather=0x472a20,brass=0xd89b49;

// Contours perpendicular to the spine in the sagittal plane. The same
// sections describe the muzzle, the S of the neck and the taper of each leg.
function contour(rows,n=12){
  const pos=[],uv=[],rgb=[],faces=[];
  for(let j=0;j<rows.length;j++){
    const [y,z,w,d,color]=rows[j],c=new T.Color(color);
    const a=rows[Math.max(0,j-1)],b=rows[Math.min(j+1,rows.length-1)];
    const angle=Math.atan2(b[0]-a[0],b[1]-a[1]);
    for(let i=0;i<=n;i++){
      const r=i*2*PI/n,v=d*sin(r),k=pos.length/3;
      pos.push(w*cos(r),y+v*cos(angle),z-v*sin(angle));
      uv.push(i/n,j/(rows.length-1));rgb.push(c.r,c.g,c.b);
      if(i<n&&j<rows.length-1)faces.push(k,k+1,k+n+1,k+1,k+n+2,k+n+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(faces);
  for(const [name,data,size] of [['position',pos,3],['color',rgb,3],['uv',uv,2]])
    geo.setAttribute(name,new T.Float32BufferAttribute(data,size));
  geo.computeVertexNormals();
  return geo;
}

// Merge rigid parts per joint. All six animals reuse the same sculpt.
function sculpt(){
  const parts=[];
  function add(g,col,x,y,z,rx=0,rz=0){
    if(col!==null){
      const c=new T.Color(col),rgb=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
      for(let i=0;i<rgb.count;i++)rgb.setXYZ(i,c.r,c.g,c.b);
      g.setAttribute('color',rgb);
    }
    parts.push(g.rotateX(rx).rotateZ(rz).translate(x,y,z));
  }
  return {
    section:(rows,x=0,y=0,z=0,n)=>add(contour(rows,n),null,x,y,z),
    oval:(x,y,z,w,h,d,col,rx,rz)=>add(new T.SphereGeometry(1,10,7).scale(w,h,d),col,x,y,z,rx,rz),
    bar:(x,y,z,w,h,d,col,rx,rz)=>add(new T.BoxGeometry(w,h,d),col,x,y,z,rx,rz),
    cord(points,r,col){
      const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
      add(new T.TubeGeometry(path,points.length*2,r,5,false),col,0,0,0);
    },
    finish(){
      const geo=mergeGeometries(parts);
      for(const g of parts)g.dispose();
      parts.length=0;
      return geo;
    }
  };
}

function anatomy(){
  const {section,oval,cord,finish}=sculpt();
  section([[1.5,-1.08,.01,.01,russet],[1.49,-1,.21,.25,hide],[1.5,-.79,.36,.44,hide],
    [1.49,-.55,.43,.54,hide],[1.46,-.1,.49,.58,hide],[1.45,.33,.47,.52,hide],
    [1.49,.65,.41,.48,hide],[1.47,.9,.32,.38,hide],[1.48,1.04,.17,.23,russet],[1.5,1.09,.01,.01,mane]],0,0,0,18);
  for(const k of sides){
    section([[1.67,0,.37,.46,hide],[1.98,.02,.36,.42,hide],[2.14,.06,.32,.34,hide],
      [2.32,.088,.23,.24,russet],[2.43,.09,.15,.155,mane],[2.49,.081,.03,.025,mane]],0,0,k*.48);
    for(let j=0;j<10;j++){
      const a=j*2.4;
      oval(.13*cos(a),2.38+.04*cos(j),k*.48+.08+.14*sin(a),.055,.119,.064,mane,-.38);
    }
  }
  const body=finish();
  // The neck pivots from inside the shoulder.
  section([[0,0,.26,.35,russet],[.04,-.26,.28,.356,hide],[.12,-.47,.241,.323,hide],
    [.32,-.62,.207,.256,hide],[.57,-.68,.177,.212,hide],[.81,-.7,.153,.168,hide],
    [.98,-.73,.143,.151,russet],[1.06,-.76,.096,.09,russet]],0,0,0,16);
  for(let j=0;j<9;j++){
    const y=.31+j*.075;
    oval(0,y,-.32-.25*sin(y*1.65),.104,.14,.126,mane,.41);
    oval(0,y-.14,-.8-.09*sin(y*2),.115,.195,.078,russet,-.3);
  }
  const neck=finish();
  section([[.01,.19,.025,.04,russet],[.03,.09,.144,.174,russet],[.038,-.04,.182,.206,hide],
    [.022,-.156,.167,.174,hide],[-.009,-.258,.129,.127,cream],[-.044,-.36,.119,.109,cream],
    [-.06,-.464,.133,.107,0xc49168],[-.078,-.528,.092,.073,0x8a5841],[-.09,-.547,.012,.012,mane]],0,0,0,16);
  oval(0,-.147,-.31,.108,.068,.19,cream,.08);
  for(const k of sides){
    oval(k*.123,.2,.064,.059,.133,.069,russet,.46,-k*.28);
    oval(k*.137,.22,.027,.038,.084,.032,mane,.46,-k*.28);
    oval(k*.156,.064,-.134,.031,.045,.054,leather);
    oval(k*.171,.065,-.149,.023,.033,.034,0x170f0c);
    oval(k*.19,.073,-.155,.006,.008,.008,0xffdf93);
    oval(k*.154,.112,-.137,.043,.025,.068,russet,.27);
    oval(k*.098,-.053,-.493,.017,.016,.049,leather,-.41);
    cord([[k*.09,-.131,-.294],[k*.114,-.14,-.419],[k*.07,-.143,-.506]],.009,leather);
    cord([[k*.106,.15,.072],[k*.184,-.024,-.045],[k*.13,-.067,-.37]],.016,leather);
    cord([[k*.13,-.067,-.37],[k*.245,-.51,-.11],[k*.275,-.57,.44]],.009,leather);
    for(const [x,y,z] of [[.184,-.024,-.045],[.13,-.067,-.37]])
      oval(k*x,y,z,.026,.027,.026,brass);
  }
  cord([[.132,-.081,-.37],[.094,.034,-.37],[0,.074,-.37],[-.094,.034,-.37],[-.132,-.081,-.37]],.018,0xa24226);
  const head=finish();
  section([[0,0,.047,.045,mane],[-.31,.093,.037,.04,russet],[-.61,.127,.033,.03,russet],
    [-.7,.126,.065,.059,mane],[-.86,.11,.056,.062,mane],[-.98,.073,.004,.004,leather]],0,0,0,8);
  const tail=finish();
  const thighs=sides.map(k=>{
    section([[.265,0,.05,.066,hide],[.12,0,.163,.216,hide],[-.08,0,.168,.21,hide],
      [-.27,k*.022,.121,.15,hide],[-.43,k*.025,.081,.089,hide],
      [-.59,0,.065,.073,cream],[-.69,0,.086,.092,russet],[-.77,0,.036,.038,russet]],0,0,0,10);
    return finish();
  });
  section([[.044,0,.064,.07,russet],[-.04,0,.079,.085,russet],[-.158,0,.054,.056,hide],
    [-.49,0,.044,.05,cream],[-.595,0,.065,.07,russet],[-.67,0,.051,.061,mane]],0,0,0,9);
  const shin=finish();
  for(const k of sides)oval(k*.043,-.034,-.067,.059,.068,.153,0x4a3026);
  const foot=finish();
  return {body,neck,head,tail,thighs,shin,foot};
}

// Indigo and madder tell the two routes apart even from behind.
function cargo(d){
  const {bar,oval,cord,finish}=sculpt(),dyed=d<0?0x245265:0xa03822;
  for(const k of sides){
    bar(.467*k,1.56,0,.1,.985,1.56,dyed);
    for(const y of [1.092,1.23,1.989])bar(.52*k,y,0,.019,.029,1.51,brass);
    for(let j=-6;j<=6;j++){
      const z=j*.117;
      bar(.522*k,1.161,z,.016,.066,.066,cream,PI/4);
      oval(.492*k,1.012,z,.026,.085,.025,j%2?dyed:brass);
    }
    for(const m of sides){
      bar(.52*k,1.578,m*.731,.02,.98,.027,brass);
      bar(.467*k,1.50,m*.79,.105,.878,.034,leather);
      for(let j=0;j<6;j++)bar(.471*k,1.14+.14*j,m*.813,.052,.052,.028,brass,0,.785);
    }
    if(d<0){
      bar(k*.686,1.61,0,.337,.555,1.24,0x9c6436);
      for(let i=0;i<12;i++){
        bar(k*.856,1.36+.045*i,0,.022,.03,1.23,i%2?0xd6a45d:0xc68a46);
        for(const m of sides)bar(k*.686,1.36+.045*i,m*.626,.346,.03,.016,0xcc9450);
      }
      for(const y of [1.32,1.87,1.924])bar(k*.69,y,0,.407,.052,1.31,0x633c22);
      for(let i=-4;i<=4;i++)bar(k*.866,1.61,.144*i,.018,.544,.027,0x916039);
      bar(k*.896,1.716,0,.035,.227,.165,leather);
      bar(k*.916,1.69,0,.019,.065,.064,brass,PI/4);
    }else{
      for(const [x,y,col] of [[.64,1.407,0x2a555a],[.78,1.574,0xb74727],[.64,1.749,0xedbc6e],[.775,1.902,0x476084]]){
        const z=.04*sin(y*28);
        cord([[k*x,y,-.66+z],[k*x,y,z],[k*x,y,.66+z]],.119,col);
        for(const m of sides){
          oval(k*x,y,m*.655+z,.119,.023,.119,cream,PI/2);
          oval(k*x,y,m*.676+z,.071,.016,.071,col,PI/2);
          oval(k*x,y,m*.686+z,.033,.012,.033,leather,PI/2);
        }
      }
    }
    for(const m of sides){
      const z=.397*m;
      cord([[k*.058,2.274,z],[k*.366,2.109,z],[k*.532,2.058,z],[k*.899,1.971,z],[k*.917,1.317,z],[k*.487,1.277,z]],.034,leather);
      for(const y of [1.414,1.79])bar(k*.933,y,z,.044,.072,.089,brass);
    }
    cord([[k*.459,1.656,-.69],[k*.34,1.443,-.978],[0,1.35,-1.192]],.037,dyed);
    cord([[k*.453,1.564,.655],[k*.369,1.472,.918],[0,1.398,1.083]],.035,leather);
    for(let j=0;j<5;j++){
      const a=j*.29;
      oval(k*.431*cos(a),1.492-.122*sin(a),.795+.283*sin(a),.025,.025,.025,brass);
    }
  }
  return finish();
}

function fleece(){
  const rng=random(681);
  const map=paint(512,512,c=>{
    c.fillStyle='#ece1d3';c.fillRect(0,0,512,512);
    for(let i=0;i<32000;i++){
      const x=rng()*512,y=rng()*532-12,wave=sin(x*.14+y*.08)*2.7;
      c.lineWidth=.44+1.27*rng();c.strokeStyle=i%3?'#fffffa7a':'#54321b57';
      c.beginPath();c.moveTo(x,y);c.lineTo(x+wave+rng()*3-1.5,y+rng()*13);c.stroke();
    }
  });
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.016,vertexColors:true,roughness:.94});
}

export function caravans(s,files=sides){
  const model=anatomy(),fur=fleece(),pack=new T.MeshStandardMaterial({vertexColors:true,roughness:.8});
  const coats=[fur,fur.clone(),fur.clone()];
  coats[1].color.setHex(0xc9a78b);coats[2].color.setHex(0xffe7b1);
  for(const d of files){
    const cargoMesh=cargo(d);
    for(let i=0;i<3;i++){
      const beast=s.group(d*(20+[0,1.7,.6][i]),0,113+i*4.5);
      const add=(g,parent=beast,x=0,y=0,z=0,m=coats[i])=>s.item(g,m,x,y,z,parent);
      const body=add(model.body),neck=add(model.neck,body,0,1.48,-.776);
      const head=add(model.head,neck,0,.968,-.73),tail=add(model.tail,body,0,1.65,1);
      const load=add(cargoMesh,body,0,0,0,pack);
      const bell=s.group(0,1.35,-1.19,body);
      s.rod([0,0,0],[0,-.15,0],.017,leather,s.plain,bell);
      s.oval(0,-.172,0,.082,.102,.082,brass,s.metal,bell);
      s.oval(0,-.23,0,.097,.023,.097,brass,s.metal,bell);
      const legs=[];
      for(const k of sides)for(const end of sides){
        const thigh=add(model.thighs[(end+1)/2],beast,k*.226,1.416,end*.677);
        const shin=add(model.shin,thigh,0,-.7),foot=add(model.foot,shin,0,-.666);
        legs.push({thigh,shin,foot,end,offset:(k===1?PI:0)+(end===1?.61:0)});
      }
      let stride=0,last=0;
      s.ticks.push((t,r)=>{
        const train=r.caravans?.find(q=>q.x===d*20);
        if(!train)return;
        const dt=Math.max(0,t-last);last=t;
        stride+=((train.walking?1:0)-stride)*(1-Math.exp(-dt*11));
        const phase=(113-train.z)*2.69+i*1.42,breath=sin(t*1.69+i*3+d);
        beast.position.z=train.z+i*4.5;
        body.position.y=.009*breath+.022*stride*cos(2*phase);
        body.rotation.z=stride*.035*sin(phase);
        load.rotation.x=.025*stride*sin(2*phase-.53);
        neck.rotation.x=.062*stride*sin(phase)+.022*breath;
        head.rotation.y=.21*sin(.91*t+i*2+d);
        head.rotation.x=.047*sin(t*1.37+i)+.043*stride*cos(phase);
        tail.rotation.z=.191*sin(t*2+i)+.17*stride*cos(phase);
        bell.rotation.x=.13*breath+.43*stride*sin(phase+.31);
        // Solve hip and knee for the foot target. In stance, the foot
        // travels backward relative to the body at the convoy's speed.
        for(const {thigh,shin,foot,end,offset} of legs){
          const f=((phase+offset)/(PI*2))%1,swing=Math.max(0,(f-.52)/.48);
          const z=stride*(swing ? .607*cos(PI*swing):(f-.26)*2.336)+end*.027;
          const lift=.162*stride*sin(PI*swing);
          const height=1.446+body.position.y-.155*stride;
          const h=height-.1-lift,len=hypot(z,h);
          const bend=end*Math.acos(T.MathUtils.clamp((len*len-.7**2-.666**2)/(2*.7*.666),-1,1));
          thigh.position.y=height;
          thigh.rotation.x=-Math.atan2(z,h)-Math.atan2(.666*sin(bend),.7+.666*cos(bend));
          shin.rotation.x=bend;
          foot.rotation.x=-thigh.rotation.x-bend+.29*stride*sin(2*PI*swing);
        }
      });
    }
  }
}

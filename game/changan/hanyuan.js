import * as T from 'three';
import { paint, instances } from './environment.js';

const {sin,cos,PI,hypot,abs}=Math,tau=2*PI,sides=[-1,1];
const cinnabar=0xb1391e,deep=0x6d241e,lacquer=0x49201b,blue=0x214742;
const jade=0x42786e,brass=0xd9aa5e,limestone=0xe8dcc2;
const west=-1,east=1;

export const site={
  id:'hanyuan',name:'含元殿',title:'龍首原上',subtitle:'大明宮前朝 · 曉日初升',reward:'雙閣圖',
  intro:'鏡光越過丹鳳門。沈硯站在龍首原下，手裡多了一幅沒畫完的宮圖。畫工阿簡第一次隨師傅來，只記得高處飛起兩隻鳥，不知該往哪兒添翼。這趟遊歷只在鏡中，唐人入宮有禁，不能如此自由出入。',
  history:'《唐六典》記元正、冬至在含元殿聽朝，殿東有翔鸞閣，西有棲鳳閣，飛廊相連。龍尾道遺跡有分期，早期南伸與後來兩側盤上的復原、改建年代仍有討論。本景採兩閣內側登臺的解讀，未在正中設御階。坡度、臺高、閣樓、彩畫與朝庭尺度為遊戲推演，不能視作天寶元年實測。阿簡與宮圖為虛構。',
  sources:[
    ['《唐六典》卷七 · 大明宮與含元殿','https://zh.wikisource.org/wiki/%E5%94%90%E5%85%AD%E5%85%B8/%E5%8D%B707'],
    ['《唐律疏議》卷七 · 衛禁','https://zh.wikisource.org/zh-hant/唐律疏議/卷第七'],
    ['中國社會科學網 · 訪含元殿發掘主持人安家瑤','https://www.cssn.cn/dfpd/dh/202506/t20250619_5882312.shtml'],
    ['〈唐長安大明宮含元殿復原研究報告〉 · 早晚遺跡及復原推論，轉載','https://www.sohu.com/a/419447405_501362'],
    ['何歲利〈唐大明宮考古新成果與宮城建築布局〉','https://img.dpm.org.cn/Uploads/file/2025/07/17/1752722606mrRKbMRSX218986.pdf#page=12']
  ],
  spawn:{x:0,z:81,yaw:0,pitch:-.124},bounds:[-85,85,-31.58,91],
  opening:[-6.2,4.67,91,0,12.7,-30,58],
  sky:{fog:0xe9d5bc,density:.00257,sun:0xffd796,power:4.03,hemisphere:0xb8d7ff,earth:0xdf9571,ambient:1.92,sky:0xfff8ed,angle:[59,37,26]},
  points:[
    {x:0,z:68,y:1.24,title:'畫中雙翼',hint:'沿中線向北，在廣庭攤開畫稿',radius:3.6,
      shot:[-.53,2.113,67.536,.033,1.016,66.176,46],
      text:'紙角寫著「元正、冬至」。一年裡這兩個日子，朝臣在含元殿朝賀。阿簡只畫了殿，還有兩段懸空的飛廊。',
      button:'循飛廊望去',sound:'hushPaper',result:'高臺兩旁各立一閣，像鳥展開翅膀。面朝北，右手邊是東。先去那座閣下。'},
    {x:45,z:18,y:1.083,title:'翔鸞閣下',hint:'走到東閣內側，找向上延伸的磚道',radius:4.52,
      shot:[42.56,1.874,27.26,56.61,17.97,-3.5,65],
      text:'兩條上殿的路，從東西兩閣內側向高處盤去。沈硯看懂了畫裡的空白。廣庭正中，原本就不必畫一條直上大殿的御階。',
      button:'在東翼添上翔鸞',sound:'hushBell',result:'東閣名翔鸞。沿腳下的坡道往北，到第一層臺上左轉，阿簡的另一幅畫稿就在那兒。'},
    {x:10,z:-26,y:5.323,title:'雙閣入畫',hint:'登上第一層臺，沿石欄向西走',radius:3.72,
      shot:[10.137,6.46,-26.401,10.039,5.21,-27.671,45],
      text:'隔著殿前廣庭望過去，西閣與東閣遙遙相對，名叫棲鳳。阿簡在邊上試了好幾筆，都捨不得落墨。',
      button:'補上棲鳳，合卷',sound:'hushPaper',result:'沈硯補上最後一筆。阿簡寫了一行小字。「師傅說，飛廊要留一點白，好讓兩隻鳥還有地方飛。」'}
  ],build
};


function materials({rng}){
  function repeat(tex){
    tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
    return new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:.008,roughness:.78});
  }
  function masonry(bricks){
    return repeat(paint(768,768,c=>{
      const w=bricks?96:128,h=bricks?32:128;
      c.fillStyle='#62554a';c.fillRect(0,0,768,768);
      for(let j=0;j<768/h;j++)for(let i=-1;i<768/w;i++){
        const x=w*i+(bricks?(j%2)*w/2:0),y=h*j;
        const u=Math.round((bricks?197:143)+rng()*33);
        c.fillStyle='rgb('+u+','+(u-3)+','+(u-(bricks?6:3))+')';
        c.fillRect(x,y,w-1.8,h-1.8);
        c.fillStyle='#efe0c582';c.fillRect(x,y,w-1,2.1);
        c.fillStyle='#4f403249';c.fillRect(x+w-3,y,2,h);
        if(!bricks){
          c.save();c.translate(x+w/2,y+h/2);
          c.lineWidth=1.8;c.strokeStyle='#514a4659';
          for(const r of [17,49,56]){c.beginPath();c.arc(0,0,r,0,tau);c.stroke();}
          for(let k=0;k<12;k++){
            c.rotate(PI/6);c.beginPath();c.moveTo(0,18);
            c.bezierCurveTo(-17,29,-4,41,0,47);c.bezierCurveTo(4,41,17,29,0,18);c.stroke();
          }
          c.restore();
        }
      }
      for(let j=0;j<53500;j++){
        c.fillStyle=j%3?'#6a493323':'#fffce048';
        c.fillRect(rng()*768,rng()*768,5*rng(),2.8*rng());
      }
    }));
  }
  const roof=repeat(paint(512,512,c=>{
    for(let j=0;j<8;j++)for(let i=0;i<16;i++){
      const x=i*32,y=j*64;
      const g=c.createLinearGradient(x,y,x+32,y);
      for(const [p,k] of [[0,'#1d2931'],[.42,'#64727a'],[.67,'#263137'],[.82,'#7d898a'],[.98,'#344349']])g.addColorStop(p,k);
      c.fillStyle=g;c.fillRect(x,y,32,64);
      c.fillStyle='#12131166';c.fillRect(x,y,32,4);
      c.fillStyle='#e0f4ef60';c.fillRect(x,y+62,32,2);
    }
  }));
  roof.side=T.DoubleSide;roof.roughness=.61;
  const wall=masonry(true),walk=masonry(false);
  return {wall,walk,roof};
}

// The lower roof leaves an open rectangle for the clerestory. Ridges
// are rounded in profile while the eaves rise gently at the corners.
function hip(s,m,x,y,z,w,d,h,opening=0,finial=1){
  const verts=[],uv=[],index=[],stop=1-opening/d,edge=0x285050;
  function at(a,b,t,q){
    const X=(a?q:b)*(w-d*t),Z=(a?b:q)*d*(1-t);
    const lift=h*(.68*t+.32*t*t)+.054*d*Math.pow(abs(X/w*Z/d),5);
    return [x+X,y+lift,z+Z];
  }
  for(const a of [0,1])for(const b of sides){
    const N=Math.round((a?w:d)*1.18)+6,L=6;
    for(let j=0;j<=L;j++)for(let i=0;i<=N;i++){
      const k=verts.length/3,t=j/L*stop,p=at(a,b,t,i*2/N-1);
      verts.push(...p);uv.push((a?p[0]:p[2])/4.6,t*d/3.1);
      if(i<N&&j<L){
        const tri=[k,k+1,k+N+1,k+1,k+N+2,k+N+1];
        index.push(...((a&&b===1)||(!a&&b===-1)?tri:tri.reverse()));
      }
    }
    for(let j=0;j<12;j++){
      const p=at(a,b,0,j/6-1),q=at(a,b,0,(j+1)/6-1);
      s.rod(p,q,.197*finial,edge,s.plain);
      p[1]-=.254*finial;q[1]-=.254*finial;s.rod(p,q,.162*finial,deep);
    }
  }
  for(const a of sides)for(const b of sides){
    for(let j=0;j<7;j++)s.rod(at(1,a,j/7*stop,b),at(1,a,(j+1)/7*stop,b),.226*finial,edge,s.plain);
    const p=at(1,a,0,b);
    s.rod(p,[p[0],p[1]-.86*finial,p[2]],.021*finial,brass,s.metal);
    s.oval(p[0],p[1]-.94*finial,p[2],.114*finial,.237*finial,.114*finial,brass,s.metal);
  }
  if(!opening){
    s.box(x,y+h,z,2*(w-d)+1.2,.606*finial,.783*finial,edge,s.plain);
    for(const a of sides){
      const end=x+a*(w-d);
      for(let j=0;j<9;j++){
        const t=j/8;
        s.box(end+a*finial*.546*t*t,y+h+2.188*t*finial,z,(1.832-t*1.521)*finial,.39*finial,
          (.895-.361*t)*finial,edge,s.plain,0,0,a*.55*t);
      }
      s.box(end,y+h+.225*finial,z,1.98*finial,.613*finial,1.09*finial,0x467068,s.plain);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);g.computeVertexNormals();s.item(g,m.roof,0,0,0);
}

function complex(s,m){
  const {box,rod,plain,metal,mats}=s;
  const studs=[];
  function pillars(x,z,y,top,bays,depth,pitch,level,open=false){
    const w=bays*pitch/2,d=depth/2,u=bays>6?1:.733,h=top-y;
    if(!open)box(x,y+h*.47,z,2*w-.98*u,h*.94,depth-1.35*u,lacquer);
    for(let a of sides){
      const Z=z+a*d;
      for(let j=0;j<=bays;j++){
        const X=x+(j-bays*.5)*pitch;
        rod([X,y,Z],[X,top-1.2*u,Z],.404*u,cinnabar);
        box(X,y+.291*u,Z,1.08*u,.585*u,1.11*u,limestone,mats.plaster);
        for(const Y of [y+.767*u,top-2.51*u])
          rod([X,Y-.08*u,Z],[X,Y+.08*u,Z],.442*u,brass,metal);
        if(!open&&j<bays&&a===1){
          const mid=X+pitch/2;
          for(let k=-6;k<=6;k++)
            box(mid+k*pitch/15,y+h*.426,Z-.563*u,.112*u,h*.802,.206*u,0xb44626);
          if(level===0){
            box(mid,y+h*.244,Z-.487*u,pitch-.796,h*.474,.207*u,0xab321f);
            for(let k=0;k<6;k++)for(let r=0;r<4;r++)
              studs.push([mid+(k-2.5)*.52*u,y+.61+r*.774*u,Z-.305*u,.075*u,.075*u,.048*u,brass]);
          }
          for(const f of [.44,.71])box(mid,y+h*f,Z-.31*u,pitch,.133*u,.157*u,deep);
        }
      }
      box(x,top-2.428*u,Z,2*w+.887*u,.458*u,.613*u,deep);
      box(x,top-2.406*u,Z+a*.329*u,2*w+.803*u,.085*u,.046*u,brass,metal);
      box(x,top-.92*u,Z+a*1.514*u,2*w+4.251*u,.384*u,.429*u,jade);
      box(x,top-.403*u,Z+a*2.445*u,2*w+5.208*u,.279*u,.411*u,deep);
      for(let j=0;j<=2*bays;j++){
        const X=x+(j-bays)*pitch*.5;
        for(let k=0;k<3;k++){
          const Y=top-(1.984-.518*k)*u;
          const P=Z+a*(.516+.677*k)*u;
          box(X,Y,P,.42*u,.46*u,1.766*u,k%2?jade:blue);
          box(X,Y+.273*u,P+a*.5*u,1.698*u,.181*u,.474*u,cinnabar);
          box(X,Y+.312*u,P+a*.778*u,.412*u,.238*u,.369*u,0xd1a15b);
        }
      }
      for(let k=0;k<=bays*7;k++)box(x+(k/7-bays*.5)*pitch,top-.188*u,Z+a*1.458*u,.25*u,.234*u,3.832*u,
        0xb45f32,mats.wood,0,a*.146);
      const side=x+a*w;
      box(side,top-1.95*u,z,.57*u,.653*u,depth,deep);
      box(side+a*1.285*u,top-.71*u,z,2.997*u,.992*u,depth+3.539*u,blue);
      for(let k=1;k<Math.ceil(depth/4);k++){
        const v=z-d+depth*k/Math.ceil(depth/4);
        rod([side,y,v],[side,top-.63*u,v],.373*u,cinnabar);
        box(side+a*.66*u,top-1.142*u,v,2.758*u,.631*u,.631*u,deep);
      }
    }
    box(x,top-.587*u,z,2*w,1.37*u,depth,lacquer);
  }

  // The main timber core has eleven bays. The upper structures, details
  // of the tiled roofs and decorative colours remain conjectural.
  pillars(0,-61.73,15.24,23.713,13,28.26,5.152,0);
  pillars(0,-61.73,23.31,30.483,11,19.4,5.29,1);
  hip(s,m,0,23.72,-61.73,37.7,18.5,7.94,9.41,1.1);
  hip(s,m,0,30.48,-61.73,33.13,14.76,9.81,0,1.32);

  // Each wing turns south before reaching its pavilion.
  for(const a of sides){
    const hall=60.86*a;
    pillars(hall,-4.18,13.23,19.461,3,9.862,4.42,0);
    pillars(hall,-4.18,19.042,25.726,3,7.593,3.783,1);
    hip(s,m,hall,19.46,-4.18,9.27,7.391,4.32,3.58,.822);
    hip(s,m,hall,25.716,-4.18,8.51,6.845,4.776,0,.936);
    pillars(a*76.27,-4.21,12.977,18.227,1,4.519,4.893,0);
    hip(s,m,a*76.27,18.224,-4.21,5.317,4.674,3.573,0,.669);
    // Small timber walkways behind the front of the upper terrace.
    for(const [x1,z1,x2,z2,n] of [[a*33,-53,hall,-53,6],[hall,-53,hall,-9.2,9],[a*67.21,-5,a*74.3,-5,2]]){
      const A=x2-x1,B=z2-z1,dist=hypot(A,B),yaw=Math.atan2(-B,A);
      const x=x1+A*.5,z=z1+B*.5;
      box(x,11.258,z,dist+1.61,4.02,5.792,0xc4a381,mats.plaster,yaw);
      box(x,13.276,z,dist+1.61,.389,6.291,limestone,mats.plaster,yaw);
      for(const b of sides){
        box(x+b*B/dist*1.89,17.989,z-b*A/dist*1.89,dist+.935,.371,4.637,0xaaa99f,mats.tile,yaw,-b*.441);
        box(x+b*B/dist*2,16.987,z-b*A/dist*2,dist+.467,.483,.551,deep,mats.wood,yaw);
        for(let i=0;i<=n;i++){
          const U=x1+A*i/n+b*B/dist*2.094,V=z1+B*i/n-b*A/dist*2.094;
          rod([U,13.3,V],[U,17.503,V],.219,cinnabar);
        }
      }
      box(x,19.067,z,dist+.971,.48,.51,jade,plain,yaw);
    }
    // The gate is much further south than this bounded walk. Only show
    // the side precincts tapering towards the distant haze.
    for(let j=0;j<4;j++){
      const x=a*(42+19.372*j),z=149.2-j*4;
      box(x,2.947,z,19.89,5.914,11.63,0xbf8764,mats.plaster);
      box(x,5.43,z-.496,20.74,1.69,13.58,0x674d3c);
      for(const b of sides)box(x,7.62,z+b*3.92,20.76,.68,8.539,0xb7b6a7,mats.tile,0,b*.319);
    }
    for(let j=0;j<16;j++){
      const x=a*(32.46+j*4.83),z=142.89-4*Math.floor(j/4);
      rod([x,0,z],[x,5.66,z],.224,cinnabar);
      box(x,.42,z,.85,.84,.78,limestone,mats.stone);
      box(x,5.36,z,1.73,.33,.64,deep);
      for(const y of [1.19,4.99])box(x+a*2.42,y,z,4.89,.125,.17,deep);
    }
    // Distant silhouettes mark the edges of the forecourt.
    for(let j=0;j<3;j++){
      const x=a*(105+17*j),z=29+38*j;
      box(x,3.8,z,13.71,7.61,69,0xc8a582,mats.plaster);
      box(x,8.14,z,15,1.643,71,deep);
      for(const d of sides)box(x+d*4.61,10.63,z,11,.41,73,0xcac4b5,mats.tile,0,0,-d*.306);
      for(let k=0;k<14;k++)rod([x-a*7.849,.17,z-32.5+5*k],[x-a*7.849,8.41,z-32.5+5*k],.272,cinnabar);
    }
  }
  instances(s.root,new T.SphereGeometry(1,6,4),metal,studs,false);
}

const rampWidth=7.5,platform=4.2,foot=18,run=38;
const up=z=>platform*T.MathUtils.clamp((foot-z)/run,0,1);

function terrace(s,m){
  const {box,oval,rod,root,plain,mats,rng}=s;
  const rail=0xbabcb9;
  function paving(x,z,w,d,y0,y1=y0){
    const g=new T.PlaneGeometry(w,d).rotateX(-PI/2);
    const p=g.attributes.position;
    for(let i=0;i<4;i++){
      const u=p.getX(i),v=p.getZ(i);
      p.setY(i,y0+(y1-y0)*(.5-v/d));
      g.attributes.uv.setXY(i,u/3.56,v/3.56);
    }
    g.computeVertexNormals();
    s.item(g,m.walk,x,.008,z).castShadow=false;
  }
  function slab(x,z,w,d,low,high){
    // Repeating the brick bond in world units prevents the view from
    // stretching to the width of the entire plinth.
    const g=new T.BoxGeometry(w,high-low,d),p=g.attributes.position;
    const n=g.attributes.normal;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getZ(i),y=p.getY(i);
      g.attributes.uv.setXY(i,(abs(n.getX(i))>.7?v:u)/3.893,(abs(n.getY(i))>.7?v:y)/3.893);
    }
    s.item(g,m.wall,x,(low+high)*.5,z);
    box(x,high-.214,z,w+.298,.247,d+.298,0xb4afa0,mats.plaster);
    box(x,low+.216,z,w+.12,.285,d+.244,0xc8c6b8,mats.stone);
  }
  function balustrade(x1,z1,x2,z2,h1,h2=h1,fancy=false){
    const dx=x2-x1,dz=z2-z1,n=Math.ceil(hypot(dx,dz)/2.57);
    for(let j=0;j<=n;j++){
      const x=x1+dx*j/n,z=z1+dz*j/n,y=h1+(h2-h1)*j/n;
      box(x,y+.51,z,.202,1.06,.202,rail,mats.plaster);
      box(x,y+.146,z,.33,.289,.33,limestone,mats.plaster);
      box(x,y+1.035,z,.292,.127,.292,0xf4e6cb,mats.plaster);
      oval(x,y+1.194,z,.139,.169,.139,limestone,mats.plaster);
      if(fancy&&j%2===0){
        box(x,y-.216,z+.419,.473,.234,.903,limestone,mats.plaster);
        oval(x,y-.235,z+.922,.203,.167,.246,limestone,mats.plaster);
        oval(x,y-.251,z+1.122,.105,.048,.064,0x4c493d,plain);
      }
    }
    for(const [y,r] of [[.236,.085],[.674,.057],[.91,.088]])
      rod([x1,h1+y,z1],[x2,h2+y,z2],r,rail,mats.plaster);
  }
  // Access ends on the lower terrace. The two ramps join it at grade,
  // without a third staircase on the centre line.
  s.canWalk=(x,z)=>{
    const X=abs(x);
    if(z>=18.28)return true;
    if(z<=-20.42)return X<48.35;
    if(abs(X-45)<3.38)return true;
    if(z>-19.51&&X<40.88)return true;
    return z>7.81&&X>49.12;
  };
  s.height=(x,z)=>z<=-20?platform:abs(abs(x)-45)<rampWidth*.5?up(z):0;
  const floor=new T.PlaneGeometry(418,358,112,111).rotateX(-PI/2);
  const p=floor.attributes.position,tints=[];
  for(let j=0;j<p.count;j++){
    const x=p.getX(j),z=p.getZ(j);
    const u=.68+.274*rng()+.118*sin(x*.135-z*.162);
    floor.attributes.uv.setXY(j,x*.624,z*.624);
    tints.push(u*1.14,u*.981,u*.826);
  }
  floor.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  const soil=mats.dust.clone();soil.vertexColors=true;
  soil.map=soil.bumpMap=mats.dust.map.clone();soil.map.repeat.setScalar(.51);
  soil.bumpScale=.019;
  s.item(floor,soil,0,-.009,0).castShadow=false;
  paving(0,61.9,6.26,162.6,0);
  slab(0,-55,97.7,70,-.263,platform);
  paving(0,-26.2,97.6,12.4,platform);
  slab(0,-60.39,91.2,56,platform,8.69);
  slab(0,-61.73,76.7,42.6,8.69,13.248);
  slab(0,-61.73,70.956,32,13.248,15.24);
  balustrade(-40.986,-20.286,40.986,-20.286,platform,platform,true);
  balustrade(-45.33,-32.59,45.33,-32.59,8.69,8.69,true);
  balustrade(-22.26,-40.622,22.26,-40.622,13.248,13.248,true);
  for(const a of sides){
    balustrade(a*28.49,-40.622,a*38,-40.622,13.248,13.248,true);
    for(const d of sides){
      const x=a*25.349+d*2.888;
      balustrade(x,-32.73,x,-40.485,8.945,13.248);
    }
  }
  for(const a of sides){
    const x=a*45;
    // A sloped masonry core and a separately tiled surface share the
    // same interpolation as world.floor().
    const g=new T.BoxGeometry(rampWidth,1,run),p=g.attributes.position;
    for(let j=0;j<p.count;j++){
      const z=p.getZ(j)-1;
      p.setY(j,p.getY(j)>0?up(z):-.08);
      g.attributes.uv.setXY(j,z/3.91,p.getY(j)/3.91);
    }
    g.computeVertexNormals();s.item(g,m.wall,x,0,-1);
    paving(x,-1,rampWidth,run,0,platform);
    balustrade(x+a*3.644,18,x+a*3.644,-20,0,platform);
    balustrade(x+a*3.644,-20,x+a*3.644,-31.83,platform);
    balustrade(x-a*3.644,18,x-a*3.644,-20.16,0,platform);
    paving(x,50.2,rampWidth,64.4,0);
    for(const b of sides){
      const dx=x+b*3.633;
      box(dx,.238,18.55,.552,.472,.839,rail,mats.plaster);
      box(dx,.535,18.55,.617,.116,.916,limestone,mats.plaster);
      oval(dx,.709,18.55,.28,.177,.249,limestone,mats.plaster);
    }
    const X=61.1*a;
    slab(X,-30.2,24.31,73.6,-.161,5.176);
    slab(X,-30.56,22.55,71.842,5.176,9.27);
    slab(X,-28.979,19.993,66.141,9.27,13.23);
    slab(76.391*a,-5.23,10.721,16.795,-.057,12.977);
    balustrade(X-9.794,3.715,X+9.794,3.715,13.23,13.23,true);
    balustrade(X-a*9.812,3.68,X-a*9.812,-27.333,13.23);
    balustrade(X-10.841,5.131,X+10.841,5.131,9.27);
    box(89.9*a,2.971,-38,57.24,6.14,13.78,0xc69265,mats.plaster);
    // Two higher flights are visible beyond the accessible low court.
    for(let j=0;j<12;j++){
      box(a*25.28,8.78+j*.187,-33.06-j*.655,5.719,.41+j*.374,.67,limestone,mats.plaster);
      box(a*26.34,13.24+j*.083,-40.88-j*.389,4.461,.19+j*.166,.406,limestone,mats.plaster);
    }
  }
}

function drawings(s){
  const {box,oval,rod,item,metal,mats,rng,solid}=s;
  const grain=paint(1024,512,c=>{
    const aged=c.createRadialGradient(513,208,71,485,201,523);
    aged.addColorStop(0,'#f3e1b7');aged.addColorStop(.83,'#dfc898');aged.addColorStop(1,'#b79c65');
    c.fillStyle=aged;c.fillRect(0,0,1024,512);
    for(let j=0;j<17832;j++){
      c.fillStyle=j%2?'#8f5d322b':'#fff8db42';
      c.fillRect(rng()*1024,512*rng(),1+rng()*7,rng()+.66);
    }
    c.strokeStyle='#995434';c.lineWidth=2.5;c.strokeRect(49,29,926,454);
    c.strokeRect(54,34,916,444);
    for(let i=0;i<5;i++){
      c.beginPath();c.moveTo(54,251.6);
      for(let x=54;x<971;x+=7)c.lineTo(x,165-i*9+24*sin(.012*x+2)+9*sin(.044*x)+6*rng());
      c.lineTo(970,276);c.lineTo(54,276);c.closePath();
      c.fillStyle='#6f817529';c.fill();
    }
  });
  function plan(step){
    const page=paint(1024,512,c=>{
      c.drawImage(grain.image,0,0);
      c.lineJoin='round';c.lineCap='round';
      function roof(x,y,w){
        c.fillStyle='#364c4f';c.strokeStyle='#41372c';c.lineWidth=2.1;
        c.beginPath();c.moveTo(x-w,y);
        c.quadraticCurveTo(x-w*.55,y+.034*w,x-w*.44,y-w*.24);
        c.lineTo(x+w*.44,y-w*.24);c.quadraticCurveTo(x+w*.55,y+.034*w,x+w,y);
        c.lineTo(x+w*.86,y+.047*w);c.lineTo(x-w*.86,y+.047*w);c.closePath();
        c.fill();c.stroke();
        c.fillStyle='#b2935a';c.fillRect(x-w*.82,y+w*.029,w*1.64,3);
      }
      function building(x,y,w,n){
        const h=w*.31;
        c.fillStyle='#714132';c.fillRect(x-w*.69,y-h,1.38*w,h);
        c.fillStyle='#c76736';
        for(let i=0;i<=n;i++)c.fillRect(x-w*.69+w*1.38*i/n-2.1,y-h,4.2,h);
        c.fillStyle='#85603c';c.fillRect(x-w*.745,y-1.2,w*1.49,4.5);
        roof(x,y-h,w);roof(x,y-h*1.58,w*.831);
      }
      for(const [y,w,h] of [[365,693,26],[338,595,25],[311,398,38]]){
        c.fillStyle='#91846c';c.fillRect(512-w/2,y-h,w,h);
        c.strokeStyle='#463c2b';c.strokeRect(512-w/2,y-h,w,h);
      }
      for(const a of sides){
        c.fillStyle='#734333';c.fillRect(a<0?157:654,252,213,43);
        c.fillStyle='#465a51';c.fillRect(a<0?148:647,244,229,13);
        if((a===east&&step>0)||(a===west&&step>1)){
          const x=512+a*316;
          c.fillStyle='#776a55';c.fillRect(x-75,291,150,69);
          building(x,291,103,3);
        }
      }
      building(512,273,192,11);
      function caption(text,x,y,size){
        c.font=size+'px JourneyInk,Clerk,"Kaiti TC",serif';
        c.fillStyle='#412c1e';c.textAlign='center';
        for(let i=0;i<text.length;i++)c.fillText(text[i],x,y+i*size);
      }
      caption('含元',512,86,41);
      if(step>0)caption('翔鸞',824,109,46);
      if(step>1)caption('棲鳳',200,109,46);
      caption('元正',558,411,39);caption('冬至',466,411,39);
    });
    return new T.MeshStandardMaterial({map:page,roughness:.92,side:T.DoubleSide});
  }
  const pages=[plan(0),plan(1),plan(2)];grain.dispose();
  function desk(x,z,y,n){
    const w=2.063,d=1.021,h=.981+y;
    solid(x,z,w,d,h);
    for(const a of sides){
      for(const b of sides){
        const X=x+a*.883,Z=z+b*.394;
        box(X,y+.417,Z,.112,.917,.11,lacquer);
        box(X,y+.117,Z,.145,.158,.145,deep);
        box(X,y+.141,Z,.151,.031,.146,brass,metal);
        box(X,y+.809,Z,.174,.176,.168,deep);
      }
      box(x,h-.161,z+a*.394,w-.177,.128,.068,deep);
      box(x,h-.141,z+a*.436,w-.186,.016,.015,brass,metal);
      box(x+a*.884,h-.621,z,.087,.095,.829,lacquer);
    }
    box(x,h-.052,z,w,.102,d,0x83402b);
    box(x,h+.01,z,1.719,.025,.876,blue,mats.cloth);
    for(const a of sides){
      for(const offset of [.391,.408])box(x,h+.026,z+a*offset,1.712,.006,.008,brass,mats.cloth);
      const X=x+a*.63;
      rod([X,h+.079,z-.397],[X,h+.079,z+.397],.037,lacquer);
      rod([X,h+.079,z-.344],[X,h+.079,z+.344],.058,n?0xd9b781:0xd1b983,mats.cloth);
      for(const b of sides)rod([X,h+.079,z+b*.362],[X,h+.079,z+b*.382],.042,brass,metal);
    }
    const g=new T.PlaneGeometry(1.262,.635,36,4).rotateX(-PI/2);
    const p=g.attributes.position;
    for(let j=0;j<p.count;j++)p.setY(j,.034+.066*Math.pow(abs(p.getX(j))/.632,16)+.004*sin(p.getX(j)*12));
    g.computeVertexNormals();
    const page=item(g,pages[n],x,h,z);
    rod([x+.783,h+.056,z-.22],[x+.759,h+.049,z+.221],.013,0xc4783b);
    oval(x+.754,h+.04,z+.271,.013,.015,.063,0x251918);
    for(let j=0;j<3;j++)box(x-.746,h+.052,z-.08+j*.115,.059,.056,.067,j?cinnabar:jade);
    const glow=s.glow(x+.344,h+.107,z-.026,.91,0xffbd69,.39);
    s.ticks.push((t,r)=>{
      glow.visible=r.step===n*2;glow.material.opacity=.37+.22*sin(2.71*t);
      page.material=pages[r.step>=3?2:r.step>=2?1:0];
    });
  }
  desk(0,66.176,0,0);desk(10,-27.671,platform,1);
  // Twin points of light at the foot of the eastern ramp tie the
  // architectural observation to the corresponding wing on the drawing.
  for(const a of sides){
    const lamp=s.glow(45+a*3.633,.971,18.55,2.431,0xffc369,.7);
    s.ticks.push((t,r)=>{
      lamp.visible=r.step===1;lamp.material.opacity=.59+.323*cos(2.02*t);
    });
  }
}

function swallows(s){
  // A pair of small silhouettes crosses the space the painter left blank.
  const {group,item,ticks}=s;
  const feather=new T.MeshBasicMaterial({color:0x25272a,side:T.DoubleSide});
  function sheet(points,parent){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.computeVertexNormals();
    return item(geo,feather,0,0,0,parent);
  }
  for(const side of sides){
    const bird=group(0,0,0);
    const wings=[];
    for(const b of sides){
      const wing=sheet([.182,0,0,-.154,0,0,-.096,.12,.655*b,
        -.096,.12,.655*b,-.154,0,0,-.188,.04,.262*b],bird);
      wings.push(wing);
      sheet([.246,0,0,-.133,.051,0,-.432,0,.14*b,
        .243,0,0,-.432,0,.14*b,-.128,-.074,0],bird);
    }
    ticks.push(t=>{
      const a=.147*t+.062*side;
      bird.position.set(47*sin(a),22.8+side*1.24+3.6*sin(a*2.1),18+24*cos(a)+side);
      bird.rotation.y=Math.atan2(24*sin(a),47*cos(a));
      bird.rotation.z=.104*cos(a*2.1);
      const flap=.241+.648*sin(24*t+side)*T.MathUtils.smoothstep(sin(1.82*t+side*.13),-.49,.45);
      wings[0].rotation.x=flap;wings[1].rotation.x=-flap;
    });
  }
}

function build(s){
  const m=materials(s);
  s.sky.rotation.y+=PI;
  // Blend to the clear zenith above the cloud bank. The folded sky dome
  // has a single polar UV and would otherwise stretch the top row.
  s.sky.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.242,.348,.466),smoothstep(.758,.876,vMapUv.y));`);
  };
  terrace(s,m);
  complex(s,m);
  drawings(s);
  swallows(s);
}

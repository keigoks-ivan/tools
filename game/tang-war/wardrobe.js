import * as T from 'three';
import { forge, sample, tau, PLAIN, LAMELLAR, CLOTH, METAL, LEATHER, HAIR, SKIN, BROCADE } from './forge.js';

// 唐代步騎甲制。Bright-mirror armour for officers, plain lamellar for the ranks, all cut to one
// broad-shouldered frame. Coordinates are metres on the frame's own T-pose, facing +z.
const {sin,cos,abs,PI,pow,exp,max,min}=Math;
export const joints=['C_Hips','C_Spine','C_Chest','C_UpperChest','C_Neck','C_Head',
  'L_Shoulder','L_UpperArm','L_LowerArm','L_Hand','R_Shoulder','R_UpperArm','R_LowerArm','R_Hand',
  'L_UpperLeg','L_LowerLeg','L_Foot','L_ToeBase','R_UpperLeg','R_LowerLeg','R_Foot','R_ToeBase'];
export const frame={shoulder:.152,elbow:.378,hand:.603,arm:1.378,leg:.092};
export const A=frame.arm,Z=-.025;
const gilt=0xc89236,iron=0x8d939c,dark=0x3a3a42,cord=0x8f1f17,hide=0x4a2d1c,wood=0x6a3f22,ink=0x120f10;

// ---- head -------------------------------------------------------------
const skull=[[1.716,.004,.0,-.03],[1.706,.044,.034,-.066],[1.682,.067,.066,-.092],[1.65,.0755,.083,-.102],[1.622,.0765,.087,-.103],
  [1.602,.0755,.083,-.101],[1.58,.0745,.084,-.095],[1.556,.0715,.085,-.083],[1.534,.066,.084,-.066],[1.512,.057,.082,-.046],[1.494,.043,.078,-.022],[1.484,.022,.07,.0],[1.481,.003,.05,.02]];
const bump=(x,y,w,h)=>exp(-((x/w)**2+(y/h)**2));
function faceAt(x,y){
  const t=(()=>{for(let i=0;i<skull.length-1;i++)if(y>=skull[i+1][0])return i+(skull[i][0]-y)/(skull[i][0]-skull[i+1][0]);return skull.length-1})()/(skull.length-1);
  const [,w,f,b]=sample(skull,t),c=Math.sqrt(max(0,1-(x/w)**2));
  return (f+b)/2+(f-b)/2*pow(c,.72)+relief(x,y);
}
function relief(x,y){
  const a=abs(x);
  return .0062*bump(a-.03,y-1.628,.026,.009)-.0085*bump(a-.031,y-1.607,.018,.011)+.0055*bump(a-.044,y-1.577,.02,.017)
    +.0195*bump(x,y-1.574,.0098,.028)+.0085*bump(x,y-1.563,.0135,.008)+.0048*bump(x,y-1.538,.024,.0065)
    +.004*bump(x,y-1.526,.02,.005)-.004*bump(x,y-1.532,.023,.0022)+.005*bump(x,y-1.497,.022,.012);
}
export function head(g,{skin=0xb98460,beard='none',hair=0x15110f,q=1,eyes=true,brow=0x15110f}={}){
  const h='C_Head';
  g.patch(h,skin,SKIN,q>.6?34:14,q>.6?30:11,(u,v)=>{
    const [y,w,f,b]=sample(skull,v),a=(u-.5)*tau,l=sin(a),z=cos(a);
    const d=(f+b)/2+(f-b)/2*pow(abs(z),z>0?.72:1)*Math.sign(z);
    const lip=.75*bump(w*l,y-1.5325,.025,.006)*max(0,z),flush=.12*bump(abs(w*l)-.045,y-1.575,.022,.02);
    return [w*l,y,d+(z>0?relief(w*l,y)*z:0),u*.4,v*.3,0,1-lip*.35-flush*.2-.28*bump(abs(w*l)-.031,y-1.607,.02,.009)*max(0,z)];
  });
  g.tube('C_Neck',skin,[[0,1.515,-.03,.052],[0,1.45,-.034,.056],[0,1.385,-.03,.066]],{tile:SKIN,sides:q>.6?12:7,seg:3});
  for(const s of [-1,1]){
    if(eyes){
      const x=s*.0305,y=1.6065,z=faceAt(x,y);
      g.oval(h,0xd9cfc0,x,y,z-.0005,.0135,.0048,.0042,{n:8,rz:s*.09});
      g.oval(h,0x1c100a,x-s*.001,y,z+.0022,.0056,.0049,.003,{n:8});
      g.tube(h,ink,[[x-s*.0145,y+.002,z-.001,.0011],[x,y+.0062,z+.0038,.0019],[x+s*.0155,y+.004,z-.0035,.0009]],{sides:5,seg:6});
      g.tube(h,brow,[[s*.009,1.621,faceAt(.009,1.621)+.0015,.0028],[s*.027,1.630,faceAt(.027,1.63)+.0025,.0046],[s*.05,1.632,faceAt(.05,1.632)+.001,.0022]],{tile:HAIR,sides:5,seg:7});
    }
    if(q>.6)g.oval(h,skin,s*.0775,1.585,-.012,.0085,.026,.015,{tile:SKIN,n:8,rz:-s*.14});
  }
  if(beard!=='none'){
    const long={short:.026,full:.085,long:.16,wild:.105}[beard],wide=beard==='wild'?1.22:1;
    g.patch(h,hair,HAIR,q>.6?18:8,q>.6?9:4,(u,v)=>{
      const a=(u-.5)*2.7,c=cos(a),w=.0765*wide*(1-.34*v*v),top=1.5185+.052*pow(abs(sin(a)),2.2);
      const y=top-v*(long*pow(c>0?c:0,.8)+.022);
      const zed=-.008+(.0925-.028*v*(beard==='short'?1:-.2))*pow(max(0,c),.62);
      return [w*sin(a),y,zed+.004*sin(u*60)*v,u*.25,v*long*1.5+.03,.12*v*v*(long>.08?1:0),.8+.2*sin(u*47)];
    });
    for(const s of [-1,1])g.tube(h,hair,[[s*.003,1.5475,faceAt(.004,1.547)+.003,.0036],[s*.022,1.542,faceAt(.022,1.542)+.005,.0055],
      [s*.04,1.521,faceAt(.04,1.521)+.006,.0036],[s*(.05+(long>.08?.012:0)),1.497-(long>.08?.02:0),.068,.0006]],{tile:HAIR,sides:5,seg:8});
  }
}

// ---- helmets ----------------------------------------------------------
function plume(g,color,team,{high=.2,back=.2,q=1,wild=.35}={}){
  const n=q>.6?9:4;
  for(let i=0;i<n;i++){
    const a=i/n*tau,r=.016+.012*(i%3);
    g.tube('C_Head',color,[[0,1.782,-.02,.007],[sin(a)*r*.7,1.80+high*.62,-.03+cos(a)*r*.5,.017],
      [sin(a)*r*2.0,1.80+high*(.96-.1*(i%2)),-.06-back*.4+cos(a)*r,.0185],[sin(a)*r*2.7,1.80+high*(.5-.12*(i%3)),-.08-back,.0015]],
      {tile:HAIR,sides:q>.6?6:4,seg:q>.6?8:4,wind:wild,team});
  }
}
export function helmet(g,{steel=iron,trim=gilt,lining=cord,team=0,crest=cord,crestTeam=0,wings=false,q=1,high=.19,visor=true}={}){
  const h='C_Head',cols=q>.6?28:12;
  // Bowl of riveted leaves.
  g.patch(h,steel,METAL,cols,q>.6?9:4,(u,v)=>{
    const a=(u-.5)*tau,k=v*PI/2,r=sin(k)*(1+.018*abs(cos(a*4))),lift=.012*max(0,cos(a))*v**3;
    return [.0905*r*sin(a),1.632+.135*cos(k)+lift,-.012+.1075*r*cos(a),u*.6,v*.15,0,.72+.28*abs(cos(a*4))];
  },team);
  g.tube(h,trim,[[0,1.764,-.012,.018],[0,1.785,-.014,.010],[0,1.80,-.016,.005]],{tile:METAL,sides:8,seg:3});
  const ring=Array.from({length:q>.6?25:11},(_,i,n=q>.6?24:10)=>{const a=(i/n-.5)*tau;return [.0925*sin(a),1.634+.012*max(0,cos(a)),-.012+.110*cos(a),.0052]});
  g.tube(h,trim,ring,{tile:METAL,sides:5,seg:cols});
  if(visor&&q>.6){
    g.patch(h,trim,METAL,12,3,(u,v)=>{const a=(u-.5)*1.5;return [.094*sin(a)*(1+.1*v),1.65-.016*v+.006*cos(a*3),-.012+(.112+.026*v)*cos(a),u*.2,v*.04]});
    g.oval(h,trim,0,1.688,.098,.019,.027,.01,{tile:METAL,n:10});g.oval(h,0x7c1512,0,1.688,.107,.009,.012,.006,{n:8});
    for(let i=0;i<4;i++){const a=i*PI/2+PI/4;g.tube(h,trim,[[.088*sin(a),1.655,-.012+.105*cos(a),.0035],[.06*sin(a),1.725,-.012+.073*cos(a),.0035],[.01*sin(a),1.766,-.012+.01*cos(a),.0035]],{tile:METAL,sides:4,seg:6})}
  }
  // Neck guard hangs to the collar and opens at the face.
  g.patch(h,steel,LAMELLAR,q>.6?24:10,q>.6?7:3,(u,v)=>{
    const a=.92+u*(tau-1.84),f=1+.42*v*v;
    return [.0905*f*sin(a),1.632-.215*v+.03*v*abs(sin(a)),-.016+(.104+.022*v)*(cos(a)>0?1:f)*cos(a),a*.11,v*.215];
  },team*.6);
  g.tube(h,lining,Array.from({length:15},(_,i)=>{const a=.92+i/14*(tau-1.84);return [.130*sin(a),1.417+.03*abs(sin(a)),-.016+(.126)*(cos(a)>0?1:1.42)*cos(a)*1,.006]}),{tile:CLOTH,sides:5,seg:q>.6?24:10});
  if(wings)for(const s of [-1,1]){
    // 鳳翅: gilt wings sweep up from the temples.
    for(let i=0;i<5;i++)g.patch(h,i%2?0xe0b25c:trim,METAL,3,8,(u,v)=>{
      const a=.35+i*.23,l=.07+.028*(4-i)*.62,w=(u-.5)*.021*sin(PI*min(1,v*.93+.1));
      return [s*(.088+.02*v+.012*i*.2),1.655+l*v*sin(a+1.0*v*.4)+w*cos(a),-.01-.018*i-l*v*cos(a)*.75+w*sin(a),u*.03,v*.1];
    });
    g.oval(h,trim,s*.094,1.654,.004,.008,.018,.018,{tile:METAL,n:8});
  }
  plume(g,crest,crestTeam,{q,high,back:high*.8});
}
function wrap(g,{color=0x2c2624,team=1,q=1}={}){
  // 幞頭 and head cloth for archers and light troops.
  g.patch('C_Head',color,CLOTH,q>.6?22:10,q>.6?8:4,(u,v)=>{
    const a=(u-.5)*tau,k=v*PI/2;
    return [.084*sin(k)*sin(a),1.645+(.085+.03*(cos(a)<0?1:0))*cos(k),-.018+.1*sin(k)*cos(a),u*.5,v*.12];
  },team);
  g.tube('C_Head',color,[[.02,1.655,-.12,.012],[.045,1.60,-.17,.011],[.06,1.50,-.2,.002]],{tile:CLOTH,sides:5,seg:6,wind:.7,team});
}
function tiedHair(g,{hair=0x15110f,band=cord,q=1}={}){
  const h='C_Head';
  g.patch(h,hair,HAIR,q>.6?22:10,q>.6?9:4,(u,v)=>{
    const a=(u-.5)*tau,k=v*PI/2,low=cos(a)>.1?0:.07;
    return [.085*sin(k)*sin(a),1.628+.103*cos(k)-low*v**7+.022*max(0,cos(a))*v,-.014+.1*sin(k)*cos(a),u*.5,v*.16];
  });
  g.oval(h,hair,0,1.752,-.03,.032,.037,.034,{tile:HAIR,n:10});
  g.tube(h,band,Array.from({length:13},(_,i)=>[.027*sin(i*tau/12),1.726,-.03+.028*cos(i*tau/12),.006]),{tile:CLOTH,sides:5,seg:12});
  g.tube(h,gilt,[[-.06,1.752,-.03,.0035],[.06,1.752,-.03,.0035]],{tile:METAL,sides:5,seg:2});
  for(const s of [-1,1])g.tube(h,band,[[s*.01,1.728,-.06,.006],[s*.03,1.69,-.14,.007],[s*.05,1.58,-.2,.001]],{tile:CLOTH,sides:4,seg:7,wind:.8});
}

// ---- body -------------------------------------------------------------
function torso(g,{under,underTeam=0,q}){
  const cols=q>.6?24:10;
  g.shell(['C_UpperChest','C_Neck'],under,[[1.45,.064,.062,-.03],[1.41,.085,.076,-.028]],{tile:CLOTH,cols,rowsPer:1,team:underTeam});
  g.shell('C_UpperChest',under,[[1.425,.07,.07,-.028],[1.40,.152,.092,-.022],[1.35,.168,.112,-.012],[1.26,.162,.118,-.006]],{tile:CLOTH,cols,rowsPer:1,team:underTeam});
  g.shell(['C_Chest','C_Hips'],under,[[1.27,.162,.117,-.006],[1.16,.146,.11,0],[1.06,.146,.112,0],[.97,.160,.125,-.002]],{tile:CLOTH,cols,rowsPer:2,team:underTeam,blend:(a,v)=>v});
}
function limbs(g,{under,underTeam=0,q,greave=iron,bracer=iron,trim=gilt,boot=0x2a1c14,plates=true,skin=0xb98460,bare=false}){
  const c=q>.6?14:7;
  for(const s of [-1,1]){
    const S=s>0?'L':'R',up=S+'_UpperArm',low=S+'_LowerArm',hand=S+'_Hand';
    const arm=bare?skin:under,mat=bare?SKIN:CLOTH,t=bare?0:underTeam;
    g.sleeve([S+'_Shoulder',up],arm,[[s*.085,.058,.066],[s*.152,.060,.064],[s*.185,.058,.060]],A-.004,Z,{tile:mat,cols:c,team:t,blend:true,rowsPer:1});
    g.sleeve(up,arm,[[s*.18,.058,.060],[s*.26,.052+(bare?.006:.004),.053],[s*.35,.044,.045],[s*.386,.043,.043]],A-.002,Z,{tile:mat,cols:c,team:t});
    g.sleeve(low,arm,[[s*.372,.043,.044],[s*.43,.046,.046],[s*.52,.037,.038],[s*.59,.029,.034]],A,Z,{tile:mat,cols:c,team:t});
    if(bracer){
      g.sleeve(low,bracer,[[s*.425,.052,.052],[s*.46,.052,.052],[s*.575,.038,.041],[s*.59,.041,.044]],A,Z,{tile:plates?LAMELLAR:LEATHER,cols:c});
      if(q>.6)for(const x of [.43,.588])g.sleeve(low,trim,[[s*(x-.006),.054-(x-.43)*.08,.054-(x-.43)*.066],[s*(x+.006),.054-(x-.43)*.08,.054-(x-.43)*.066]],A,Z,{tile:METAL,cols:c,rowsPer:1});
    }
    // A closed fist: it always holds something.
    g.oval(hand,skin,s*.645,A-.004,Z+.004,.047,.026,.037,{tile:SKIN,n:q>.6?10:6});
    if(q>.6){
      for(let i=0;i<4;i++)g.tube(hand,skin,[[s*(.676-.004*i),A+.012,Z-.024+.0165*i,.0105],[s*.698,A-.006,Z-.024+.0165*i,.0105],[s*.69,A-.032,Z-.024+.0165*i,.0095],[s*.664,A-.037,Z-.024+.0165*i,.008]],{tile:SKIN,sides:6,seg:6});
      g.tube(hand,skin,[[s*.62,A-.006,Z+.034,.013],[s*.652,A-.026,Z+.045,.0125],[s*.678,A-.038,Z+.03,.009]],{tile:SKIN,sides:6,seg:5});
    }
    const leg=S+'_UpperLeg',shin=S+'_LowerLeg',foot=S+'_Foot',x=s*frame.leg;
    g.tube(leg,under,[[x*.85,1.0,0,.098],[x,.86,.004,.094],[x,.70,.004,.077],[x,.575,.0,.066]],{tile:CLOTH,sides:c,seg:q>.6?6:3,team:underTeam});
    g.tube(shin,under,[[x,.60,0,.068],[x,.50,-.012,.067],[x,.34,-.018,.056]],{tile:CLOTH,sides:c,seg:3,team:underTeam});
    if(greave){
      g.tube(shin,greave,[[x,.545,-.002,.072],[x,.46,-.010,.074],[x,.28,-.018,.057],[x,.15,-.026,.053]],{tile:plates?LAMELLAR:LEATHER,sides:c,seg:q>.6?7:3});
      if(q>.6){g.oval(shin,trim,x,.575,.058,.05,.052,.026,{tile:METAL,n:12});g.oval(shin,0x7c1512,x,.575,.082,.015,.017,.008,{n:8})}
    }
    g.tube(shin,boot,[[x,.27,-.02,.06],[x,.17,-.026,.056],[x,.10,-.03,.05]],{tile:LEATHER,sides:c,seg:3});
    g.tube([foot,S+'_ToeBase'],boot,[[x,.11,-.055,.04],[x,.062,-.052,.048],[x,.045,.03,.046],[x,.043,.11,.036],[x,.06,.155,.006]],{tile:LEATHER,sides:c,seg:q>.6?9:5});
  }
}
// Skirt of plates in two flaps that ride on the thighs, over a pleated robe.
function skirt(g,{plate=iron,under,underTeam=0,q,hem=.50,robe=.43,trim=gilt,plateTeam=0,tile=LAMELLAR}){
  const cols=q>.6?30:14;
  if(robe)for(const s of [-1,1])g.patch(['C_Hips',(s>0?'L':'R')+'_UpperLeg'],under,CLOTH,q>.6?16:7,q>.6?9:4,(u,v)=>{
    const a=s*(-.10+u*(PI+.2)),f=1+.42*v+.05*v*sin(a*9);
    return [(.148+.02*v)*f*sin(a)+s*.012*v,.99-(.99-robe)*v,-.002+.122*f*cos(a)-.02*v,u*.5,v*.5,.22*v*v,.92+.18*sin(a*9),min(.86,v*2)];
  },underTeam);
  for(const s of [-1,1]){
    const leg=(s>0?'L':'R')+'_UpperLeg';
    g.patch(['C_Hips',leg],plate,tile,q>.6?14:6,q>.6?9:4,(u,v)=>{
      const a=s*(.16+u*2.62),f=1+.50*v;
      return [(.172)*f*sin(a)+s*.018*v,1.035-(1.035-hem)*v-.02*sin(u*PI)*v,-.002+.146*f*cos(a),u*.42,v*(1.035-hem),0,1,min(.9,v*2.2)];
    },plateTeam);
    g.tube(['C_Hips',leg],trim,Array.from({length:9},(_,i)=>{const u=i/8,a=s*(.16+u*2.62),f=1.51;return [.172*f*sin(a)+s*.018,hem-.02*sin(u*PI),-.002+.146*f*cos(a),.0065]}),{tile:tile===LAMELLAR?CLOTH:METAL,sides:5,seg:q>.6?14:6,blend:.86});
  }
  return cols;
}
function belt(g,{y=1.02,w=.165,d=.139,color=0x2d1a12,trim=gilt,q,beast=true}){
  g.shell('C_Hips',color,[[y+.026,w,d],[y,w*1.02,d*1.02],[y-.026,w*1.02,d*1.02]],{tile:LEATHER,cols:q>.6?28:12,rowsPer:1});
  if(!beast){g.oval('C_Hips',trim,0,y,d,.03,.024,.012,{tile:METAL,n:8});return}
  g.oval('C_Hips',trim,0,y-.004,d+.008,.047,.042,.022,{tile:METAL,n:14});
  if(q>.6){
    g.oval('C_Hips',0xe6bd6a,0,y+.004,d+.028,.02,.018,.012,{tile:METAL,n:10});
    for(const s of [-1,1]){g.oval('C_Hips',ink,s*.02,y+.014,d+.026,.007,.005,.005,{n:6});
      for(let i=1;i<5;i++)g.oval('C_Hips',trim,w*1.03*sin(s*i*.36),y,d*1.03*cos(i*.36),.011,.015,.006,{tile:METAL,n:8})}
  }
}

// Somebody's neighbour: a long robe, a knot of hair, nothing in the hands.
function townsman(team,q,detail){
  const g=forge(joints,detail),skin=0xb98460;
  torso(g,{under:0xffffff,underTeam:1,q});limbs(g,{under:0xffffff,underTeam:1,q,greave:0x5b4a36,plates:false,bracer:0x5b4a36,trim:0x5b4a36,skin});
  skirt(g,{plate:0xffffff,under:0xffffff,underTeam:1,plateTeam:1,q,hem:.36,robe:.30,trim:0x4b3a28,tile:CLOTH});
  belt(g,{q,trim:0x6b5230,beast:false,color:0x4b3a28});head(g,{skin,q:q>.6?.7:.3,beard:'none',eyes:q>.6});tiedHair(g,{band:0x8a6a3c,q});
  return g.finish();
}
export function soldier(kind,team,q=1,detail=1){
  if(kind==='folk')return townsman(team,q,detail);
  const g=forge(joints,detail),tang=team==='tang';
  const steel=tang?0x9aa0a8:0x4d5058,trim=tang?gilt:0x8a8f96,cloth=0xffffff,skin=tang?0xb98460:0xa8714e;
  const shield=kind==='guard',archer=kind==='archer',heavy=kind==='blade';
  torso(g,{under:cloth,underTeam:1,q});
  limbs(g,{under:cloth,underTeam:1,q,greave:heavy?steel:0x3a2417,plates:heavy,bracer:archer?0x4b2d1a:steel,trim,skin});
  // A coat of plates to the waist with two cords, and a short skirt.
  if(!archer){
    g.shell('C_UpperChest',steel,[[1.40,.150,.104,-.016],[1.35,.174,.126,-.008],[1.25,.170,.131,-.002]],{tile:LAMELLAR,cols:q>.6?28:12,rowsPer:2});
    g.shell(['C_Chest','C_Hips'],steel,[[1.262,.170,.130,-.002],[1.15,.156,.124,0],[1.03,.160,.130,0]],{tile:LAMELLAR,cols:q>.6?28:12,rowsPer:2,blend:(a,v)=>v});
    skirt(g,{plate:steel,under:cloth,underTeam:1,q,hem:heavy?.47:.60,robe:.47,trim:tang?0x8f1f17:0x2b2d33});
    for(const s of [-1,1]){
      const S=s>0?'L':'R';
      g.sleeve([S+'_Shoulder',S+'_UpperArm'],steel,[[s*.12,.075,.092,.018],[s*.185,.082,.094,.010],[s*.255,.079,.090,-.002],[s*.31,.072,.086,-.008]],A,Z,{tile:LAMELLAR,cols:q>.6?14:7,from:-2.0,to:2.0,blend:true,rowsPer:q>.6?2:1});
      if(q>.6)g.tube('C_UpperChest',0x3a2417,[[s*.085,1.425,-.06,.012],[s*.09,1.432,.02,.012],[s*.083,1.37,.108,.012],[s*.08,1.27,.133,.012]],{tile:LEATHER,sides:6,seg:8});
      if(q>.6&&heavy){g.oval('C_UpperChest',trim,s*.078,1.325,.122,.048,.048,.012,{tile:METAL,n:16})}
    }
    g.tube('C_UpperChest',0xffffff,Array.from({length:13},(_,i)=>[.098*sin(i*tau/12),1.418+.008*cos(i*tau/12),-.024+.09*cos(i*tau/12),.022]),{tile:CLOTH,sides:6,seg:q>.6?16:9,team:1});
  }else{
    skirt(g,{plate:0xffffff,under:cloth,underTeam:1,plateTeam:1,q,hem:.60,robe:.5,trim:0x3a2417,tile:CLOTH});
    g.patch('C_Chest',0x4b2d1a,LEATHER,8,5,(u,v)=>{const a=(u-.5)*2.2;return [.168*sin(a),1.36-.28*v,-.004+.126*cos(a),u*.3,v*.3]});
    // Quiver on the hip.
    g.tube('C_Hips',0x3a2417,[[-.2,.78,-.05,.042],[-.17,1.12,-.10,.052]],{tile:LEATHER,sides:8,seg:3});
    for(let i=0;i<5;i++)g.tube('C_Hips',0xd9ccb0,[[-.17+.012*(i-2),1.1,-.1+.01*(i%3),.004],[-.162+.016*(i-2),1.24,-.112+.012*(i%3),.011]],{sides:4,seg:1});
  }
  belt(g,{q,trim,beast:false,color:0x2d1a12});
  head(g,{skin,q:q>.6?.7:.3,beard:tang?'short':'full',eyes:q>.6});
  if(archer)wrap(g,{color:0xffffff,team:1,q});
  else helmet(g,{steel,trim,q:q>.6?.7:.3,team:0,crest:0xffffff,crestTeam:tang?1:.0,high:tang?.12:.09,visor:false});
  if(!tang&&!archer){
    // Fan-yang troops: fur at the collar and a pale yak tail.
    g.tube('C_UpperChest',0x6b5136,Array.from({length:13},(_,i)=>[.118*sin(i*tau/12),1.41+.006*cos(i*tau/12),-.024+.1*cos(i*tau/12),.034]),{tile:HAIR,sides:6,seg:q>.6?18:9});
  }
  arm(g,{spear:'spear',guard:'sabre',blade:'modao',archer:'bow',rider:'lance'}[kind],{q,trim,tassel:0xffffff,team:1,plain:true});
  if(shield)roundShield(g,{q,tang});
  return g.finish();
}

export function roundShield(g,{q,tang}){
  const n=q>.6?24:12,x=.64,y=A-.02,z=Z+.06;
  g.patch('L_LowerArm',0xffffff,LEATHER,n,q>.6?6:3,(u,v)=>{const a=u*tau,r=.33*v;return [x-.08+r*cos(a),y+r*sin(a)*1.12,z+.03+.06*(1-v*v),a*r,r]},1);
  g.tube('L_LowerArm',tang?gilt:0x777c84,Array.from({length:17},(_,i)=>[x-.08+.33*cos(i*tau/16),y+.37*sin(i*tau/16),z+.03,.012]),{tile:METAL,sides:5,seg:n});
  g.oval('L_LowerArm',tang?gilt:0x777c84,x-.08,y,z+.09,.07,.075,.032,{tile:METAL,n:q>.6?14:8});
  if(q>.6)for(let i=0;i<8;i++){const a=i*tau/8;g.oval('L_LowerArm',tang?gilt:0x777c84,x-.08+.22*cos(a),y+.245*sin(a),z+.068,.014,.014,.01,{tile:METAL,n:6})}
}

// ---- weapons ----------------------------------------------------------
// In the T-pose the fist points along x and whatever it grips runs along +z.
function blade(g,b,at,{from,to,width,thick=.008,color=0xc9d0d8,both=false,tip=.14,curve=0,belly=0}){
  const sec=14,len=to-from;
  const edge=both?[[-1,0],[-.5,1],[.5,1],[1,0],[.5,-1],[-.5,-1],[-1,0]]:[[-1,-.8],[-1,.8],[.3,1],[1,0],[.3,-1],[-1,-.8]];
  g.patch(b,color,METAL,edge.length-1,sec,(u,v)=>{
    const i=Math.round(u*(edge.length-1)),[p,n]=edge[i],t=v;
    const w=width*(both?min(1,.62+t*3):1)*(1+belly*sin(t*PI*.9))*min(1,(1-t)/tip+.02),bend=curve*t*t;
    return [at[0]+n*thick*(1-.5*t),at[1]+p*w*(both?1:1)+bend+(both?0:(1-min(1,(1-t)/tip))*width*-.6),at[2]+from+len*t,u*.1,t*len,0,abs(p)===1&&(both||p>0)?1.25:.86];
  },0,true);
}
export function arm(g,kind,{q=1,trim=gilt,tassel=cord,team=0,plain=false,hand='R'}={}){
  const b=hand+'_Hand',s=hand==='R'?-1:1,at=[s*(frame.hand+.045),A-.012,Z+.025],n=q>.6?10:6;
  const rod=(a,c,r,color,tile,r2=r)=>g.tube(b,color,[[at[0],at[1],at[2]+a,r],[at[0],at[1],at[2]+c,r2]],{tile,sides:n,seg:1});
  const ring=(z,r,w=.012,color=trim)=>rod(z-w,z+w,r,color,METAL);
// A thick horse-hair collar that lies back along the shaft.
  const hairs=(z,l=.14)=>{const n=q>.6?16:5;for(let i=0;i<n;i++){const a=i*tau/n,c=cos(a),s=sin(a),k=l*(i%2?1:.86);g.tube(b,tassel,[[at[0]+.011*c,at[1]+.011*s,at[2]+z,.008],[at[0]+.034*c,at[1]+.034*s,at[2]+z-.03,.013],[at[0]+.040*c,at[1]+.040*s,at[2]+z-k*.65,.012],[at[0]+.026*c,at[1]+.026*s,at[2]+z-k,.003]],{tile:HAIR,sides:5,seg:6,wind:.3,team})}};
  switch(kind){
    case 'modao':
      // 陌刀: both hands, two edges, as long as the man who swings it.
      rod(-.62,.46,.0165,plain?wood:0x4a1512,plain?LEATHER:LEATHER);ring(-.62,.024,.02);ring(.46,.03,.022);ring(.18,.0195,.006);ring(-.2,.0195,.006);
      g.add(new T.BoxGeometry(.036,.15,.026).translate(at[0],at[1],at[2]+.49),b,trim,METAL);
      blade(g,b,at,{from:.50,to:plain?1.42:1.62,width:plain?.05:.066,thick:.0085,both:true,tip:.2,belly:.16});
      if(!plain)hairs(.44,.16);
      break;
    case 'lance':case 'spear':{
      const long=kind==='lance';
      rod(long?-.95:-.85,long?1.55:1.25,.0135,wood,LEATHER,.012);ring(long?1.52:1.22,.02,.03);
      blade(g,b,at,{from:long?1.54:1.24,to:long?1.98:1.52,width:long?.036:.028,thick:.009,both:true,tip:.45,belly:.3});
      hairs(long?1.5:1.2,.12);break;
    }
    case 'shuo':
      // 長槊: an officer's lance with a long leaf blade.
      rod(-.8,.9,.016,0x3a1a12,LEATHER);ring(-.8,.024,.03);ring(.88,.027,.03);
      blade(g,b,at,{from:.90,to:1.62,width:.047,thick:.011,both:true,tip:.5,belly:.35});hairs(.86,.2);
      for(const z of [.2,-.1,-.4])ring(z,.019,.006);
      break;
    case 'glaive':
      // Northern broad blade for the rebel vanguard.
      rod(-.7,.6,.018,0x241d1c,LEATHER);ring(-.7,.026,.03);ring(.6,.03,.03);
      blade(g,b,at,{from:.6,to:1.48,width:.085,thick:.011,color:0xa9b0ba,tip:.34,curve:.10,belly:.35});hairs(.58,.18);
      break;
    case 'bow':{
      const L='L_Hand',x=frame.hand+.05;
      g.tube(L,0x5a2d16,[[x-.11,A,Z-.62+.07,.006],[x-.02,A,Z-.42,.012],[x+.045,A,Z-.2,.015],[x,A,Z+.03,.016],[x+.045,A,Z+.26,.015],[x-.02,A,Z+.48,.012],[x-.11,A,Z+.61,.006]],{tile:LEATHER,sides:6,seg:q>.6?22:10});
      g.tube(L,0xe9dfc8,[[x-.11,A,Z-.55,.002],[x-.11,A,Z+.61,.002]],{sides:3,seg:1});break;
    }
    case 'sabre':default:
      // 橫刀: straight, single edge, ring pommel.
      rod(-.12,.085,.0145,0x2a1412,LEATHER);ring(.09,.026,.008);
      blade(g,b,at,{from:.095,to:kind==='scimitar'?.80:.92,width:kind==='scimitar'?.026:.0205,thick:.005,tip:.12,curve:kind==='scimitar'?.11:0,belly:kind==='scimitar'?.3:0});
      g.tube(b,trim,Array.from({length:13},(_,i)=>[at[0],at[1]+.022*sin(i*tau/12),at[2]-.145+.022*cos(i*tau/12),.005]),{tile:METAL,sides:5,seg:12});
      if(!plain)g.tube(b,tassel,[[at[0],at[1],at[2]-.165,.006],[at[0],at[1]-.1,at[2]-.19,.009],[at[0],at[1]-.22,at[2]-.2,.001]],{tile:HAIR,sides:5,seg:5,wind:.5});
  }
}

// ---- named men --------------------------------------------------------
export function general(look){
  const g=forge(joints),q=1;
  const {steel=0xaab0b8,trim=gilt,robe=0x7d1a18,sash=0xb02a1e,cape=0x7d1a18,skin=0xb57f5a,beard='full',hair=0x15110f,crest=0xa81f18,bare=false,hat='wings',weapon='modao',off=null,fur=0,bulk=1}=look;
  torso(g,{under:bare?skin:robe,q});
  limbs(g,{under:robe,q,greave:steel,bracer:steel,trim,skin,bare});
  // 明光鎧: two polished mirrors, a centre rib, scales below.
  const scales=look.scales??steel;
  if(!bare){
    g.shell('C_UpperChest',scales,[[1.405,.148,.104,-.018],[1.35,.180,.128,-.008],[1.25,.176,.136,-.002]],{tile:LAMELLAR,cols:36,rowsPer:3});
    for(const s of [-1,1]){
      const x=s*.080,y=1.325;
      g.patch('C_UpperChest',look.mirror??0xd8dde2,METAL,30,7,(u,v)=>{const a=u*tau,r=.068*v;return [x+r*cos(a),y+r*sin(a),.139+.013*Math.sqrt(1-.9*v*v)-.8*(x+r*cos(a))**2,a*r,r]});
      for(const [r,w] of [[.070,.0085],[.047,.003]])g.tube('C_UpperChest',trim,Array.from({length:21},(_,i)=>{const a=i*tau/20,X=x+r*cos(a);return [X,y+r*sin(a),(r>.06?.142:.149)-.8*X*X,w]}),{tile:METAL,sides:6,seg:30});
      g.oval('C_UpperChest',trim,x,y,.146,.012,.012,.008,{tile:METAL,n:10});
      g.tube('C_UpperChest',0x35201a,[[s*.10,1.425,-.085,.015],[s*.105,1.442,0,.015],[s*.095,1.39,.107,.015]],{tile:LEATHER,sides:8,seg:8});
      g.oval('C_UpperChest',trim,s*.095,1.392,.113,.018,.014,.009,{tile:METAL,n:10});
    }
    g.tube('C_UpperChest',sash,[[0,1.415,.082,.011],[0,1.33,.142,.012],[0,1.24,.142,.012]],{tile:CLOTH,sides:8,seg:8});
    g.oval('C_UpperChest',trim,0,1.325,.152,.016,.016,.01,{tile:METAL,n:10});
  }else{
    // 李嗣業 threw off his armour to fight in the front rank. Chest, scars and one strap remain.
    g.patch('C_UpperChest',skin,SKIN,30,18,(u,v)=>{
      const a=(u-.5)*2.9,y=1.405-.17*v,x=.176*sin(a);
      const pec=.024*bump(abs(x)-.07,y-1.318,.058,.045)-.012*bump(x,y-1.31,.011,.07)-.010*bump(abs(x)-.078,y-1.268,.06,.012);
      return [x,y,-.012+(.118+.008*v)*cos(a)+pec,u*.4,v*.2,0,1-.25*bump(x,y-1.30,.012,.06)-.3*bump(abs(x)-.078,y-1.266,.055,.010)];
    });
    g.patch(['C_Chest','C_Hips'],skin,SKIN,26,16,(u,v)=>{
      const a=(u-.5)*2.6,y=1.262-.18*v,x=.160*sin(a);
      const abs6=.007*abs(sin((y-1.07)*52))*exp(-(((abs(x)-.034)/.026)**2))-.008*exp(-((x/.008)**2));
      return [x,y,-.002+.126*cos(a)+abs6,u*.4,v*.2,0,1-.22*exp(-((x/.008)**2)),v];
    });
    g.tube('C_UpperChest',0x35201a,[[.13,1.43,-.05,.02],[.11,1.435,.045,.02],[.01,1.33,.15,.02],[-.12,1.20,.10,.02],[-.16,1.13,0,.02]],{tile:LEATHER,sides:8,seg:16,flat:.5});
    g.tube('C_UpperChest',0x8c4a3a,[[-.11,1.36,.102,.003],[-.05,1.31,.138,.004],[-.02,1.285,.137,.002]],{tile:SKIN,sides:5,seg:8});
  }
  if(!bare){
    g.shell(['C_Chest','C_Hips'],scales,[[1.258,.175,.135,-.002],[1.15,.158,.129,.002],[1.04,.163,.135,0]],{tile:LAMELLAR,cols:36,rowsPer:3,blend:(a,v)=>v});
    g.oval('C_Chest',trim,0,1.145,.118,.058,.054,.026,{tile:METAL,n:18});g.oval('C_Chest',0xe6bd6a,0,1.148,.142,.022,.022,.010,{tile:METAL,n:12});
    g.tube('C_Chest',0x35201a,Array.from({length:17},(_,i)=>[.178*sin(i*tau/16),1.224,.0+.139*cos(i*tau/16),.013]),{tile:LEATHER,sides:6,seg:30});
  }
  skirt(g,{plate:scales,under:robe,q,hem:.44,robe:.34,trim});
  // A second short tier of scales, and a cloth panel between the flaps.
  for(const s of [-1,1])g.patch(['C_Hips',(s>0?'L':'R')+'_UpperLeg'],look.tier??robe,BROCADE,14,6,(u,v)=>{
    const a=s*(.22+u*2.4),f=1+.42*v;return [.180*f*sin(a)+s*.01*v,1.032-.17*v-.03*sin(u*PI)*v,.154*f*cos(a),u*.45,v*.2,.05*v,1,min(.72,v*1.1)];
  });
  g.patch(['C_Hips','C_Hips'],sash,BROCADE,8,16,(u,v)=>{const w=(u-.5)*(.11+.05*v);return [w,1.01-.6*v,.155+.05*v+.012*sin(v*7),u*.14,v*.6,.55*v*v,.9+.2*sin(u*PI)]});
  belt(g,{q,trim,y:1.03,w:.172,d:.144});
  for(const s of [-1,1]){
    const S=s>0?'L':'R';
    if(bare&&s<0){g.sleeve([S+'_Shoulder',S+'_UpperArm'],skin,[[s*.13,.062,.07,.006],[s*.19,.070,.070,.003],[s*.26,.060,.060],[s*.34,.05,.05]],A,Z,{tile:SKIN,cols:14,blend:true});continue}
    // 披膊 in three lapped tiers, swallowed at the top by a gilt beast.
    for(let k=0;k<3;k++)g.sleeve([S+'_Shoulder',S+'_UpperArm'],scales,[[s*(.125+.055*k),.082-.004*k,.102-.004*k,.022-.010*k],[s*(.175+.055*k),.093-.004*k,.108-.004*k,.016-.011*k],[s*(.215+.055*k),.095-.004*k,.110-.004*k,.006-.011*k]],A,Z,{tile:LAMELLAR,cols:18,from:-2.1,to:2.1,blend:v=>min(1,.30*k+.6*v+.12),rowsPer:2});
    for(let k=0;k<3;k++){const x=s*(.215+.055*k),r=.096-.004*k;g.tube([S+'_Shoulder',S+'_UpperArm'],trim,Array.from({length:11},(_,i)=>{const a=-2.05+4.1*i/10;return [x,A+.006-.011*k+r*cos(a),Z+(r+.015)*sin(a),.0045]}),{tile:METAL,sides:5,seg:16,blend:min(1,.30*k+.72)})}
    g.oval([S+'_Shoulder'][0],trim,s*.148,A+.082,Z+.012,.052,.034,.062,{tile:METAL,n:14,rz:-s*.3});
    g.oval(S+'_Shoulder',0xe6bd6a,s*.172,A+.092,Z+.052,.022,.020,.030,{tile:METAL,n:10});
    for(const d of [-1,1]){
      g.tube(S+'_Shoulder',trim,[[s*(.16+.018*d),A+.10,Z+.02,.011],[s*(.158+.028*d),A+.128,Z-.005,.008],[s*(.155+.03*d),A+.142,Z-.035,.001]],{tile:METAL,sides:6,seg:6})}
  }
  // Scarf, then the cape.
  g.tube('C_UpperChest',fur||sash,Array.from({length:18},(_,i)=>[(fur?.135:.10)*sin(PI+i*tau/16),1.418+.014*cos(PI+i*tau/16+.6),-.026+(fur?.11:.093)*cos(PI+i*tau/16),fur?.042:.027]),{tile:fur?HAIR:CLOTH,sides:8,seg:34});
  if(cape){
    g.patch(['C_UpperChest','C_Hips'],cape,BROCADE,22,24,(u,v)=>{
      const x=(u-.5)*2,w=.165+.16*v+.04*v*v,fold=.022*v*sin(u*23)+.012*sin(u*9+v*3)*v;
      const tear=look.torn?.05*abs(sin(u*31))*smooth(v):0;
      return [x*w,1.425-.985*v+.03*(1-x*x)*(1-v)+tear,-.115-.05*(1-x*x)*(1-v)-.15*v-.1*v*v+fold+.05*x*x*(1-v),u*.7,v*1.1,1.25*v*v,.86+.22*sin(u*23+.4),min(.5,v*.5)];
    });
    g.patch(['C_UpperChest','C_Hips'],look.lining??0x3a1210,CLOTH,14,14,(u,v)=>{
      const x=(u-.5)*2,w=.160+.155*v+.04*v*v,fold=.022*v*sin(u*23)+.012*sin(u*9+v*3)*v;
      return [x*w,1.42-.97*v+.03*(1-x*x)*(1-v),-.108-.05*(1-x*x)*(1-v)-.142*v-.1*v*v+fold+.05*x*x*(1-v),u*.7,v*1.1,1.25*v*v,.8,min(.5,v*.5)];
    });
  }
  head(g,{skin,beard,hair,q:1,brow:hair});
  if(hat==='bare'){tiedHair(g,{hair,band:sash});}
  else if(hat==='wrap'){wrap(g,{color:look.wrap??robe,team:0});}
  else helmet(g,{steel:look.helm??steel,trim,crest,wings:hat==='wings',high:look.high??.24,q:1});
  arm(g,weapon,{trim,tassel:look.tassel??crest});
  if(off)arm(g,off,{trim,tassel:look.tassel??crest,hand:'L'});
  if(look.bow){/* carried on the saddle, not the man */}
  return g.finish();
}
const smooth=v=>max(0,(v-.8)/.2);

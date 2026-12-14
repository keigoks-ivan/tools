import { sculpt, BLACK, RED, GILT, tau, mix, gold, ink } from './sculpt.js';

const {sin,cos,PI,abs}=Math;
const hide=0x514b4c,coal=0x262134,leather=0x391c21,silk=0xc21f22,brass=0xf4bc64;
const hair=[0x181522,0x302538,0x211d2b,0x494059,0x201d2b];
const white=0xfff2d7;

// Cross sections along the spine or down a limb, in the horse's bind pose.
// The last columns control local coat shading, weight on the next joint and offset.
function section(rows,t){
  const q=t*(rows.length-1),i=Math.min(rows.length-2,Math.floor(q)),f=q-i;
  const a=rows[i-1]||rows[i],b=rows[i],c=rows[i+1],d=rows[i+2]||c;
  return b.map((v,j)=>v+.5*f*(c[j]-a[j]+f*(2*a[j]-5*v+4*c[j]-d[j]+f*(3*(v-c[j])+d[j]-a[j]))));
}
function loft(g,bone,color,rows,{x=0,sides=16,spine=false,tile=0}={}){
  g.patch(bone,color,color===hide?-1:tile,sides,(rows.length-1)*3,(u,v)=>{
    const [axis,centre,w,h,tone=1,weight=0,shift=0]=section(rows,v);
    const p=sin(u*tau),q=cos(u*tau);
    const y=spine?centre+q*h:axis,z=spine?axis:centre+q*h;
    const tendon=bone[1]==='neck'?.88+.16*cos(9*q+5*v):1;
    const shade=tendon*tone*(.93+.07*cos(2*u*tau)+.035*sin(8*u*tau+4*v))*(spine?1+.29*q:1);
    return [x+shift+w*p,y,z,u,v,0,shade,Math.min(1,Math.max(0,weight))];
  });
}

function coat(g){
  loft(g,'body',hide,[
    [-1.025,1.23,.003,.01,.45],[-.997,1.24,.155,.173,.78],[-.92,1.25,.279,.276,1],
    [-.76,1.27,.347,.333,1.3],[-.58,1.28,.345,.326,1.14],[-.36,1.247,.314,.307,.75],
    [-.13,1.163,.344,.36,.69],[.09,1.156,.368,.397,.73],[.32,1.183,.36,.426,.86],
    [.51,1.226,.344,.443,1.09],[.69,1.23,.32,.385,1.16],[.86,1.24,.245,.302,.85],
    [.947,1.232,.127,.176,.86],[.968,1.225,.003,.01,.58]
  ],{spine:true,sides:32});
  loft(g,['body','neck'],hide,[
    [1.24,.633,.27,.27,.64,0],[1.39,.644,.301,.333,.95,.07],[1.565,.677,.263,.38,1.1,.46],
    [1.696,.747,.209,.35,1.21,.82],[1.85,.795,.181,.286,1.08,1],
    [2.012,.877,.151,.229,.98,1],[2.142,.955,.14,.166,1.1,1],
    [2.206,1.009,.098,.101,.91,1],[2.23,1.038,.02,.015,.6,1]
  ],{sides:24});
  for(const s of [-1,1]){
    // Curved, overlapping locks along the crest and behind the poll.
    for(let i=0;i<13;i++){
      const u=i/12,f=.6+.4*sin(i*7+s);
      const z=.343+.34*u+.288*u*u,y=1.582+.65*sin(u*1.45);
      const fall=.16+.149*f;
      g.tube('neck',hair[i%5],[[s*.021,y-.049,z,.053],[s*.04,y+.023,z-.034,.064],
        [s*.107,y-.023,z-.118,.054],[s*.15,y-.13,z-.173,.037],
        [s*(.13+.058*f),y-fall,z-.24-.084*f,.002]],0,7,10,.46);
    }
  }
  for(let i=0;i<21;i++){
    const a=i*2.4,r=.059+.047*sin(i*1.6),x=r*sin(a),z=r*cos(a),f=.5+.5*sin(i*7.31);
    const path=[[0,1.438,-.923,.035],[x*.52,1.411,-1.066+z*.4,.053],
      [x,1.26,-1.156+z,.056],[x*1.25,.91,-1.216+z,.065],
      [x*1.45,.55+f*.22,-1.276+z*1.2,.046],[x*1.8,.205+.36*f,-1.38+z*1.3,.002]];
    g.tube('tail',hair[i%5],path,0,7,14,1.1);
  }
}

function face(g){
  const b='head';
  loft(g,b,hide,[
    [2.237,1.066,.012,.01,1],[2.215,1.092,.1,.11,1.14],
    [2.159,1.115,.146,.179,1.25],[2.085,1.146,.157,.219,1],
    [2.009,1.168,.162,.234,.9],[1.915,1.198,.146,.242,.95],
    [1.851,1.257,.117,.208,.85],[1.79,1.339,.097,.148,.78],
    [1.727,1.379,.108,.139,.59],[1.672,1.414,.117,.132,.46],
    [1.614,1.433,.097,.108,.35],[1.571,1.405,.078,.074,.37],[1.554,1.396,.008,.008,.33]
  ],{sides:28});
  // The ivory blaze follows the bridge of the nose.
  g.patch(b,white,0,6,16,(u,v)=>{
    const [y,z,w]=section([[2.12,1.34,.032],[2.009,1.406,.04],[1.92,1.443,.026],
      [1.85,1.47,.021],[1.79,1.491,.016],[1.73,1.525,.026],[1.678,1.553,.003]],v);
    return [(u*2-1)*w,y,z-.009*(2*u-1)**2,u,v,0,.86+.12*sin(PI*u)];
  });
  for(const s of [-1,1]){
    loft(g,b,coal,[[2.137,1.041,.049,.059,1,0,s*.101],[2.242,1.037,.064,.066,1.25,0,s*.125],
      [2.334,1.07,.046,.044,1.63,0,s*.142],[2.437,1.11,.002,.003,1.9,0,s*.149]],{sides:12});
    g.oval(b,0x925a50,s*.137,2.287,1.099,.037,.078,.014,-s*.16,.25);
    g.oval(b,hide,s*.096,1.976,1.11,.069,.132,.131,0,-.26,0,14);
    g.oval(b,coal,s*.137,2.026,1.267,.032,.048,.069,0,.32,0,14);
    g.oval(b,0x100e16,s*.158,2.02,1.276,.024,.027,.046,0,.26,0,14);
    g.oval(b,0xa15d23,s*.179,2.017,1.292,.009,.02,.024,0,.18,GILT,10);
    g.oval(b,ink,s*.186,2.019,1.292,.004,.01,.021);
    g.oval(b,white,s*.189,2.028,1.306,.005,.007,.009);
    g.tube(b,0x211926,[[s*.162,2.046,1.218,.002],[s*.178,2.055,1.255,.011],
      [s*.177,2.042,1.296,.008],[s*.14,2.014,1.344,.002]]);
    g.oval(b,0x201925,s*.081,1.693,1.485,.032,.041,.046,0,-.52,0,12);
    g.oval(b,0x08070f,s*.099,1.691,1.495,.021,.03,.034,0,-.5,0,12);
    g.tube(b,0x100d13,[[s*.086,1.706,1.31,.002],[s*.107,1.646,1.392,.008],
      [s*.081,1.611,1.487,.007],[0,1.597,1.532,.004]]);
    // Bridle, rosette and reins.
    g.tube(b,leather,[[s*.091,2.204,.98,.023],[s*.173,2.065,1.126,.024],
      [s*.176,1.985,1.18,.026],[s*.121,1.753,1.315,.017],[s*.108,1.666,1.35,.012]]);
    g.tube(b,gold,[[s*.171,2.099,1.114,.007],[s*.201,2.008,1.167,.009],
      [s*.136,1.756,1.321,.007],[s*.121,1.68,1.349,.008]],GILT);
    for(const [y,z,w,h] of [[2.094,1.13,.171,.22],[1.746,1.32,.12,.184]]){
      for(const d of [-1,0,1])g.tube(b,d?brass:leather,Array.from({length:6},(_,i)=>{
        const t=i*PI/10;
        return [s*w*cos(t),y+.016*d+.022*sin(t),z+h*sin(t),d?.006:.017];
      }),d?GILT:0,6,10);
    }
    for(const [x,y,z,r] of [[.189,2.008,1.17,.047],[.125,1.731,1.33,.032],[.116,1.672,1.344,.028]]){
      g.oval(b,brass,s*x,y,z,.015,r,r,0,0,GILT,12);
      g.oval(b,silk,s*(x+.013),y,z,.009,r*.61,r*.61,0,0,GILT);
    }
    g.patch(['body','head'],leather,0,6,18,(u,v)=>{
      const [x,y,z]=section([[.07,1.773,.31],[.258,1.669,.56],[.306,1.551,.885],[.229,1.556,1.159],[.114,1.675,1.35]],v);
      return [s*(x+.01*sin(u*tau)),y+.014*cos(u*tau),z,u,v,0,1,v];
    });
  }
  for(let i=-2;i<=2;i++)g.tube(b,hair[i+2],[[.026*i,2.19,1.075,.04],
    [.034*i,2.234,1.194,.045],[.031*i-.025,2.16,1.293,.035],[.05*i-.049,2.059+.04*abs(i),1.359,.001]],0,7,10,.14);
  g.oval(b,brass,0,2.105,1.368,.049,.075,.018,0,-.35,GILT,12);
  g.oval(b,0xb71218,0,2.105,1.383,.029,.051,.012,0,-.35,GILT,10);
}

function limb(g,{key,front,side,x,y,z,upper,lower}){
  const k=key+'Knee',f=key+'Hoof',h=y-upper,a=h-lower;
  const slope=(bone,color,rows)=>loft(g,bone,color,rows.map(([height,d,w,l,c,t,dx=0])=>
    [height,z+d,w,l,c,t,side*dx]),{x});
  slope(['body',key],hide,front?[
    [1.585,-.18,.023,.051,.71,0,-.035],[1.486,-.109,.104,.154,1.17,.03,.005],
    [1.314,-.024,.156,.221,1.16,.16,.018],[1.162,.018,.152,.213,.92,.42,.017],
    [1.019,-.019,.132,.16,.88,.83,.008],[.918,-.045,.104,.131,.68,1],
    [.818,-.02,.082,.096,.66,1],[h+.086,0,.054,.062,.68,1],[h,.006,.061,.076,.73,1]
  ]:[
    [1.569,.008,.042,.08,.83,0],[1.486,-.022,.122,.235,1.13,.02,.008],
    [1.34,-.024,.167,.284,1.12,.12,.018],[1.199,.012,.177,.282,1.05,.32,.013],
    [1.071,.078,.158,.23,.89,.6,.016],[.953,.082,.133,.193,.87,.87,.013],
    [.841,.028,.098,.138,.76,1],[h+.076,.01,.069,.086,.65,1],[h,-.012,.069,.088,.8,1]
  ]);
  slope([key,k],coal,[[h+.074,0,.056,.069,1.7,0],[h,.001,.065,.082,1.34,.54],
    [h-.085,0,.044,.056,1.04,1],[a+.129,0,.04,.051,1.35,1],[a+.025,0,.051,.059,1.48,1]]);
  slope([k,f],0xe2cfb5,[[a+.123,0,.042,.052,.86,0],[a+.04,0,.053,.067,.92,.09],
    [a,-.014,.063,.075,.96,.46],[a-.055,.014,.053,.061,.88,.95],[a-.1,.046,.063,.069,.91,1]]);
  slope(f,0x211a23,[[a-.071,.028,.054,.057,1,0],[a-.092,.038,.072,.076,1.65,0],
    [a-.162,.068,.085,.108,1,0],[a-.172,.069,.08,.104,.52,0],[a-.174,.069,.001,.002,.39,0]]);
  for(const offset of [0,.03]){
    loft(g,k,gold,[[a+.11+offset,z,.047,.059],[a+.123+offset,z,.047,.059]],{x,tile:GILT,sides:12});
  }
}

function trappings(g){
  const b='body';
  g.oval(b,leather,0,1.524,0,.286,.108,.378,0,0,0,20);
  for(const e of [-1,1]){
    g.oval(b,leather,0,1.613,e*.326,.263,.115,.086,0,e*.32,0,18);
    g.tube(b,brass,[[-.245,1.629,e*.338,.01],[-.17,1.685,e*.361,.014],
      [0,1.722,e*.374,.017],[.17,1.685,e*.361,.014],[.245,1.629,e*.338,.01]],GILT,7,14);
  }
  for(const s of [-1,1]){
    // Two layers of silk edged in gilt cord, fitted over the ribs.
    for(const top of [false,true]){
      const border=(u,v)=>{
        const z=mix(top?-.483:-.565,top?.322:.403,u);
        const [x,y]=section([[.006,1.626],[.254,1.56],[.374,1.346],[.391,1.123],[.402,.861]],v);
        const cut=.077*cos(u*tau)+.044*abs(sin(PI*5*u));
        return [s*(x+(top?.017:0)),y+v*v*(cut+(top?.134:0)),z];
      };
      g.patch(b,white,top?RED:BLACK,30,10,(u,v)=>[...border(u,v),u,1-v,.17*v*v]);
      for(const v of [1,.944]){
        g.tube(b,v===1?brass:gold,Array.from({length:31},(_,i)=>[...border(i/30,v),v===1?.013:.006]),GILT,5,44,.09);
      }
      for(const u of [0,1])g.tube(b,gold,Array.from({length:6},(_,i)=>[...border(u,i/5),.012]),GILT,6,12,.15);
    }
    function pendant(x,y,z,size,fringe){
      g.oval(b,brass,s*x,y,z,.022,size*.66,size*.66,0,0,GILT,9);
      g.oval(b,0xa51c14,s*(x+.016),y,z,.012,size*.39,size*.39,0,0,GILT);
      const bottom=y-2.22*size;
      loft(g,b,gold,[[y-size*.42,z,.012,.012],[y-size,z,.021,size*.68],
        [y-1.36*size,z,.02,size*.74],[bottom,z,.002,.003]],{x:s*x,tile:GILT,sides:8});
      if(!fringe)return;
      g.tube(b,silk,[[s*x,bottom,z,.013],[s*(x+.02),bottom-.065,z,.033],
        [s*(x+.032),bottom-.157,z-.018,.047],[s*(x+.036),bottom-.197,z-.032,.005]],0,8,8,.53);
      g.oval(b,brass,s*(x+.019),bottom-.056,z,.035,.019,.035,0,0,GILT);
    }
    // The breast and crupper straps follow the outside of the shoulder and haunch.
    for(const front of [true,false]){
      const strap=front?[[.248,1.55,.31],[.35,1.405,.468],[.377,1.28,.66],
        [.317,1.181,.847],[.194,1.132,.955],[0,1.099,.987]]:
        [[.242,1.562,-.26],[.358,1.448,-.505],[.375,1.377,-.692],
          [.328,1.311,-.897],[.218,1.26,-1.008],[0,1.245,-1.047]];
      for(const edge of [-1,0,1])g.tube(b,edge?brass:leather,strap.map(([x,y,z])=>
        [s*x,y+.031*edge,z,edge?.008:.034]),edge?GILT:0,7,20);
      for(let j=0;j<5;j++){
        const [x,y,z]=section(strap,.315+.15*j);
        pendant(x+.015,y,z+(front?.012:-.012),j===1?.07:.054,j===1||j===3);
      }
    }
    for(let j=0;j<5;j++){
      const [x,y,z]=section([[.08,1.61,-.385],[.235,1.561,-.643],[.292,1.46,-.843],[.242,1.263,-.981]],j/4);
      g.oval(b,brass,s*x,y,z,.027,.027,.027,0,0,GILT,8);
    }
    g.tube(b,leather,[[s*.075,1.59,-.377,.022],[s*.248,1.548,-.645,.025],
      [s*.29,1.448,-.846,.025],[s*.24,1.261,-.991,.025]]);
    // Leathers and stirrup irons.
    g.tube(b,leather,[[s*.266,1.547,.106,.028],[s*.401,1.329,.134,.026],[s*.414,1.104,.095,.02]]);
    g.tube(b,brass,[[s*.425,1.111,.094,.014],[s*.449,1.066,.156,.014],
      [s*.451,.954,.159,.018],[s*.445,.943,.043,.018],[s*.442,1.067,.046,.014],[s*.425,1.111,.094,.014]],GILT,7,20);
  }
  g.oval(b,gold,0,1.08,.997,.105,.105,.025,0,0,GILT,14);
  g.oval(b,silk,0,1.08,1.02,.071,.071,.02,0,0,GILT,12);
  for(const e of [-1,1]){
    g.tube('tail',silk,[[0,1.41,-1.082,.046],[e*.1,1.468,-1.104,.054],
      [e*.142,1.391,-1.146,.039],[e*.069,1.385,-1.138,.021]],0,8,10);
    g.tube('tail',silk,[[e*.071,1.39,-1.137,.021],[e*.131,1.243,-1.202,.03],
      [e*.151,1.112,-1.241,.022],[e*.19,.938,-1.277,.004]],0,6,10,.68);
  }
  g.oval('tail',brass,0,1.419,-1.134,.055,.055,.029,0,0,GILT);
}

export function horseSkin(names,legs){
  const g=sculpt(names);
  coat(g);
  face(g);
  for(const leg of legs)limb(g,leg);
  trappings(g);
  const geo=g.finish();
  const {position,skinIndex,skinWeight}=geo.attributes;
  const root=names.indexOf('tail'),tip=names.indexOf('tip');
  for(let i=0;i<position.count;i++){
    if(skinIndex.getX(i)!==root)continue;
    const f=Math.max(0,Math.min(1,(1.18-position.getY(i))/.57));
    skinIndex.setY(i,tip);
    skinWeight.setXY(i,1-f,f);
  }
  return geo;
}

// The coat pattern stays in bind space, so flecks do not slide across moving joints.
export function horseMaterial(base){
  const material=base.clone();
  material.customProgramCacheKey=()=> 'changan-steed';
  material.onBeforeCompile=shader=>{
    base.onBeforeCompile(shader);
    shader.vertexShader='varying vec3 horsePoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n horsePoint=position;');
    shader.fragmentShader=`
      varying vec3 horsePoint;
      float spot(vec2 p){
        vec3 n=fract(p.xyx*vec3(.1031,.103,.0973));
        n+=dot(n,n.yzx+33.33);
        return fract((n.x+n.y)*n.z);
      }
      float grain(vec2 p){
        vec2 cell=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(spot(cell),spot(cell+vec2(1.,0.)),f.x),
          mix(spot(cell+vec2(0.,1.)),spot(cell+vec2(1.)),f.x),f.y);
      }
    `+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      if(tex.z<-.5){
        vec2 p=horsePoint.zy+horsePoint.x*vec2(.61,-.24);
        float dapple=grain(p*17.)*.74+grain(p*32.)*.26;
        float gloss=smoothstep(.72,1.48,horsePoint.y)*(1.-smoothstep(1.57,2.12,horsePoint.y));
        float hair=grain(vec2(p.x+p.y*.45,p.y)*vec2(78.,410.));
        diffuseColor.rgb*=.74+.32*hair+.29*grain(5.*p);
        diffuseColor.rgb+=vec3(.145,.129,.112)*gloss*smoothstep(.54,.99,dapple);
        roughnessFactor=.45+.11*hair;
      }`);
  };
  return material;
}

// 市區地面：街廓內的停車場、院落、花園與空地，路面的補丁、裂縫、人孔、胎痕、油漬與積水。
// 全部寫在地形 shader 裡，不增加 draw call；地塊分類用整數運算，JS 擺車和草叢用同一個函式。

export const PARCEL = 21;          // 街廓內側 84m 切成 4×4
export const LOT_MIN = 18;         // 路中心線到地塊邊
export const BLOCK = 120;

const mod = (a, n) => ((a % n) + n) % n;
// ix, iz：全市地塊序號（整數）。0 停車場 1 水泥院子 2 鋪磚 3 草地 4 碎石空地 5 鋪磚 6 停車場 7 貨車場
export function parcelType(ix, iz) { return mod(ix * 7 + iz * 13 + ix * iz * 3, 8); }
export function parcelIndex(v) {
  const k = Math.floor(v / BLOCK);
  const q = Math.min(3, Math.max(0, Math.floor((v - k * BLOCK - LOT_MIN) / PARCEL)));
  return k * 4 + q;
}
export function parcelOrigin(i) { return Math.floor(i / 4) * BLOCK + LOT_MIN + mod(i, 4) * PARCEL; }

export const CITY_GROUND_GLSL = /* glsl */`
  uniform sampler2D groundAtlas; uniform float groundReady;
  // 圖集 2×2：0 人行道磚、1 舊混凝土、2 裂紋柏油、3 混凝土牆。用原始座標的導數取樣，避免 fract 接縫。
  vec3 gAtlas(vec2 uv, vec2 tile) {
    vec2 st = tile*.5 + vec2(.004) + fract(uv)*.492;
    return textureGrad(groundAtlas, st, dFdx(uv)*.492, dFdy(uv)*.492).rgb;
  }
  float gh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float gn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y); }
  float gbox(vec2 p, vec2 c, vec2 h, float fw){ vec2 d=abs(p-c)-h; return 1.-smoothstep(-fw,fw,max(d.x,d.y)); }
  float gline(float d, float w){ float fw=fwidth(d)+1e-4; return (1.-smoothstep(w-fw,w+fw,d))*clamp(w*2./fw,0.,1.); }
`;

// 在原本的路面顏色算完之後執行。輸入 base、G、cityP、battlefield；輸出覆寫 base，
// 另給 gRough（粗糙度覆寫，<0 表示不動）、gWet、gFlat 供後面的區段使用。
export const CITY_GROUND_MAIN = /* glsl */`
  float gRough=-1.0, gWet=0.0, gFlat=0.0;
  if(groundReady>.5 && (battlefield<.5 || fortress)) {
    vec2 p=cityP;
    float fw=max(fwidth(p.x),fwidth(p.y));
    float near=1.0-smoothstep(.12,.9,fw);        // 細節在遠處收掉，避免閃爍
    vec2 cg=p-120.0*floor(p/120.0+.5), acg=abs(cg);
    float developedG=texture2D(cityLandUse,p/10000.0+.5).r;
    float coreG=step(abs(p.x),cityCore.x)*step(abs(p.y),cityCore.y);
    float town=max(coreG,developedG)*(1.0-smoothstep(1500.0,2300.0,length(max(abs(vTW.xz)-cityCore+740.0,0.0))));
    float isRoad=G.x*town, isWalk=(1.0-G.x)*step(.5,G.y), isLot=town*(1.0-G.x)*(1.0-step(.5,G.y));

    // ---- 街廓內側：逐塊用途 ----
    if(isLot>0.001 && coreG>.5) {
      vec2 k=floor(p/120.0);
      vec2 q=p-k*120.0-18.0;
      vec2 qi=clamp(floor(q/21.0),0.0,3.0);
      vec2 idx=k*4.0+qi;
      vec2 l=q-qi*21.0;                                // 地塊內座標 0..21
      float type=mod(idx.x*7.0+idx.y*13.0+idx.x*idx.y*3.0,8.0);
      float h=gh(idx+.37);
      float grit=gn(p*1.7), blot=gn(p*.13+h*9.0);
      vec3 lot;
      float rough=.92;
      if(type<.5 || (type>5.5&&type<6.5)) {            // 停車場
        lot=gAtlas(p/9.0,vec2(0,1))*(.82+.3*blot);
        float stall=0.0, inRow=0.0, oil=0.0;
        for(int r=0;r<2;r++){
          float z0=r==0?1.0:14.0;
          float row=step(z0,l.y)*step(l.y,z0+5.4)*step(.7,l.x)*step(l.x,20.3);
          float m=abs(mod(l.x-.7+1.3,2.6)-1.3);
          stall+=row*gline(m,.055);
          stall+=gline(abs(l.y-(r==0?z0:z0+5.4)),.055)*step(.7,l.x)*step(l.x,20.3);
          inRow+=row;
          vec2 sp=vec2(mod(l.x-.7,2.6)-1.3,l.y-z0-2.6);
          oil+=row*(1.0-smoothstep(.15,.75,length(sp*vec2(1.,.6))+gn(p*3.1)*.35-.15))*step(.35,gh(floor(vec2((p.x)/2.6,p.y/7.0))));
        }
        lot=mix(lot,vec3(.52,.52,.49),min(1.0,stall)*(.55+.3*grit));
        lot*=1.0-oil*.55;
        rough=mix(.86,.42,oil);
      } else if(type<1.5) {                            // 舊水泥地坪
        lot=gAtlas(p/8.0,vec2(1,0))*(1.75+.5*blot)*vec3(1.04,1.0,.93);
        vec2 j=abs(fract(p/6.0)-.5);
        lot*=1.0-.34*max(gline((.5-j.x)*6.0,.035),gline((.5-j.y)*6.0,.035));
        lot*=1.0-.34*smoothstep(.55,.85,gn(p*.23+3.0))*(.6+.4*grit);
      } else if(type<2.5 || (type>4.5&&type<5.5)) {    // 鋪磚廣場
        lot=gAtlas(p/(type<2.5?3.2:4.6),vec2(0,0))*(type<2.5?vec3(1.3,1.2,1.08):vec3(1.3,.98,.80))*(.86+.3*blot);
        rough=.84;
      } else if(type<3.5) {                            // 草地與步道
        vec3 turf=texture2D(map,p/6.0).rgb*mix(vec3(1.0,1.35,.62),vec3(1.7,1.45,.7),gn(p*.09));
        vec3 soil=texture2D(rubD,p/5.0).rgb*vec3(.56,.44,.32);
        float path=max(gline(abs(l.x-10.5+sin(l.y*.33+h*6.0)*1.6),.95),gline(abs(l.y-10.5),.8)*step(.5,h));
        lot=mix(turf,soil,smoothstep(.55,.75,gn(p*.31+h*4.0)+.15*grit));
        lot=mix(lot,gAtlas(p/2.4,vec2(0,0))*.92,path);
        rough=.97;
      } else if(type<4.5) {                            // 碎石與泥土空地
        vec3 dirt=texture2D(rubD,p/6.5).rgb;
        lot=dirt*mix(vec3(1.05,.86,.60),vec3(1.3,1.18,.98),smoothstep(.38,.66,gn(p*.11)));
        float rut=gline(abs(abs(l.x-10.0+sin(l.y*.21+h*5.0)*2.2)-1.05),.28);
        lot*=1.0-rut*.3;
        lot=mix(lot,texture2D(map,p/5.0).rgb*vec3(.8,.9,.5),smoothstep(.62,.78,gn(p*.19+11.0))*.85);
        rough=.96;
      } else {                                         // 貨車場
        lot=gAtlas(p/11.0,vec2(1,0))*vec3(1.08,1.06,1.02)*(.8+.4*blot);
        float bay=gline(abs(mod(l.x,5.25)-2.625),.1)*step(3.0,l.y)*step(l.y,15.0);
        float hatch=step(.5,fract((l.x+l.y)*.7))*gbox(l,vec2(10.5,18.0),vec2(9.0,1.1),fw);
        lot=mix(lot,vec3(.56,.40,.07),(bay+hatch)*(.45+.35*grit));
        lot*=1.0-.4*smoothstep(.6,.82,gn(p*vec2(.7,.21)+h*7.0));
      }
      // 地塊邊界：矮緣石、貼著它的積塵與陰影
      float e=min(min(l.x,21.0-l.x),min(l.y,21.0-l.y));
      lot*=1.0-.28*(1.0-smoothstep(.2,1.5,e))*(.6+.4*gn(p*.9));
      lot=mix(lot,vec3(.33,.32,.29)*(.8+.3*grit),gline(abs(e-.16),.16));
      // 落葉與碎屑
      float litter=step(.985-.02*(1.0-smoothstep(.3,2.0,e)),gh(floor(p*7.0)))*near;
      lot=mix(lot,mix(vec3(.30,.15,.04),vec3(.36,.30,.2),gh(floor(p*7.0)+3.0)),litter);
      base=mix(base,lot,isLot);
      gRough=mix(1.0,rough,isLot); gFlat=isLot*(type<3.5&&type>2.5?0.3:.85);
    }

    // ---- 人行道：磚面、導盲磚、樹穴、口香糖污漬 ----
    if(isWalk>0.001 && coreG>.5) {
      vec3 pave=gAtlas(p/2.4,vec2(0,0))*(.92+.22*gn(p*.17))*vec3(.98,.97,.94);
      float ax=min(acg.x,acg.y), al=max(acg.x,acg.y);
      float tact=gline(abs(ax-16.6),.15)*step(19.0,al);
      float dots=1.0-smoothstep(.022,.036,length(fract(p/.075)-.5)*.075);
      pave=mix(pave,vec3(.62,.43,.04)*(.72+.28*dots*near+.18*(1.0-near))*(.8+.3*gn(p*2.3)),tact);
      vec2 tp=vec2(ax-15.2,mod(al,9.0)-4.5);
      float pit=gbox(tp,vec2(0),vec2(.62,.62),fw)*step(24.0,al)*step(.45,gh(floor(vec2(al/9.0,ax))+floor(p/60.0)));
      vec3 grate=vec3(.07,.065,.055)*(1.0+.8*step(.55,fract(length(tp)*7.0))*near);
      pave=mix(pave,grate,pit);
      float gum=smoothstep(.93,.97,gh(floor(p*5.0)))*near;
      pave*=1.0-.45*gum;
      pave*=1.0-.3*smoothstep(.5,.85,gn(p*.6)+.3*gn(p*2.9)-.2);
      pave*=1.0-.22*gline(abs(ax-17.75),.3);           // 牆腳積污
      base=mix(base,pave,isWalk);
      gRough=mix(1.0,.86,isWalk); gFlat=isWalk;
    }

    // ---- 車道 ----
    if(isRoad>0.001) {
      bool alongZ=acg.x<14.0 && !(acg.y<14.0 && abs(cg.y)<abs(cg.x));
      float across=alongZ?cg.x:cg.y, along=alongZ?p.y:p.x;
      float inter=step(acg.x,14.0)*step(acg.y,14.0);
      // 裂紋柏油的掃描紋理提供顆粒與裂縫
      vec3 crk=gAtlas(p/10.5,vec2(0,1));
      float crkL=dot(crk,vec3(.333));
      vec3 road=base*mix(1.0,clamp(crkL/.135,.35,1.75),.62*(1.0-G.z*.7)*(1.0-G.w*.7));
      // 挖掘修補：邊緣分明的新舊柏油
      vec2 cell=vec2(floor((across+14.0)/3.5),floor((along+gh(vec2(floor((across+14.0)/3.5),1.0))*9.0)/11.0));
      vec2 cl=vec2(mod(across+14.0,3.5)-1.75,mod(along+gh(vec2(cell.x,1.0))*9.0,11.0)-5.5);
      float ph=gh(cell+floor(p/120.0)*17.0);
      vec2 half_=vec2(.7+.9*gh(cell+2.0),1.2+3.6*gh(cell+5.0));
      float patchM=gbox(cl,vec2(0),half_,fw)*step(.8,ph);
      vec3 fill=asph*mix(.45,1.4,step(.9,ph))*(.85+.3*gn(p*4.0));
      road=mix(road,mix(fill,vec3(.5),G.z*.4),patchM);
      road*=1.0-.55*gline(abs(max(abs(cl.x)-half_.x,abs(cl.y)-half_.y)),.035)*step(.8,ph);
      // 灌縫：蜿蜒的黑色瀝青線
      float wob=gn(vec2(along*.55,cell.x))*1.1+gn(vec2(along*2.3,cell.x))*.18;
      float seal=gline(abs(mod(across+wob+1.3,7.0)-3.5),.03)*step(.52,gn(vec2(along*.045,across*.11+5.0)));
      seal=max(seal,gline(abs(mod(along+gn(vec2(across*.6,3.0))*1.4,23.0)-11.0),.028)*step(.6,gn(vec2(across*.2,along*.03))));
      road*=1.0-.6*seal*(1.0-G.z);
      // 車道中央的油漬，停止線前最重
      float laneC=abs(mod(abs(across),6.8)-3.4);
      float nearX=1.0-smoothstep(20.0,48.0,alongZ?acg.y:acg.x);
      float oil=(1.0-smoothstep(.1,.75,laneC))*smoothstep(.45,.8,gn(vec2(across*1.9,along*.6))+.35*gn(p*3.7)-.2)*(.35+.65*nearX);
      road*=1.0-.48*oil*(1.0-G.z*.5);
      // 急煞與甩尾胎痕
      vec2 skCell=vec2(floor(across/13.6),floor(along/37.0));
      float skH=gh(skCell+floor(p/120.0)*7.0);
      float skL=mod(along,37.0)-18.0;
      float curve=(across-(skCell.x+.5)*13.6)+sin(skL*.11+skH*6.0)*1.8+skL*(skH-.5)*.22;
      float skid=max(gline(abs(curve-.85),.13),gline(abs(curve+.85),.13))*step(.55,skH)*(1.0-smoothstep(6.0,15.0,abs(skL)));
      road*=1.0-.5*skid*(.6+.4*gn(p*6.0));
      // 停止線與行進箭頭
      float da=alongZ?acg.y:acg.x;
      float side=alongZ?sign(across)*sign(cg.y):-sign(across)*sign(cg.x);
      float stopL=(1.0-inter)*gline(abs(da-25.0),.28)*step(.0,side)*step(abs(across),12.9);
      float au=da-32.0, av=mod(abs(across),6.8)-3.4;
      float arrow=(1.0-inter)*step(0.0,side)*step(abs(across),12.9)*max(gbox(vec2(au,av),vec2(1.2,0),vec2(1.6,.09),fw),
        (1.0-smoothstep(-fw,fw,abs(av)-(au+1.6)*.3))*step(-1.6,au)*step(au,-.1));
      float paint=(stopL+arrow)*smoothstep(.12,.55,gn(p*1.3)+.25*gn(p*7.0));
      road=mix(road,vec3(.56,.56,.52),clamp(paint,0.0,1.0)*.85);
      // 標線磨損剝落
      float chip=smoothstep(.52,.72,gn(p*2.7)*.6+gn(p*11.0)*.4)*(G.z+G.w);
      road=mix(road,asph*.9,clamp(chip*.75,0.0,1.0)*near);
      // 人孔與陰井蓋
      float mhCell=floor(along/19.0);
      float mhA=mod(along,19.0)-9.5-(gh(vec2(mhCell,across>0.0?1.0:2.0))-.5)*8.0;
      float mhX=abs(across)-(gh(vec2(mhCell,7.0))>.5?3.4:8.6);
      float md=length(vec2(mhX,mhA));
      float mh=(1.0-smoothstep(.46-fw,.46+fw,md))*step(.3,gh(vec2(mhCell,floor(across/14.0))+9.0));
      if(mh>0.0) {
        float pat=step(.5,fract(md*11.0))*.5+step(.5,fract(atan(mhA,mhX)*3.82))*.5;
        vec3 iron=vec3(.085,.072,.06)*(1.0+(pat-.4)*.7*near)*(.8+.4*gn(p*8.0));
        iron*=1.0-.6*gline(abs(md-.38),.025);
        road=mix(road,iron,mh);
      }
      road*=1.0-.45*gline(abs(md-.52),.045)*step(.3,gh(vec2(mhCell,floor(across/14.0))+9.0));
      // 積水與濕痕：靠緣石和車轍低處
      float low=gn(p*.085+17.0)*.62+gn(p*.31)*.3+gn(p*1.6)*.08+smoothstep(11.3,13.6,abs(across))*.17*(1.0-inter);
      float wet=smoothstep(.71,.75,low);
      float damp=smoothstep(.62,.75,low);
      road*=1.0-.18*damp-.24*wet;
      // 路邊塵土
      float dust=smoothstep(11.8,13.9,abs(across))*(1.0-inter)*(.4+.6*gn(p*1.9));
      road=mix(road,vec3(.17,.145,.11),dust*.55*(1.0-wet));
      base=mix(base,road,isRoad);
      float rr=mix(.83-.2*oil-.25*mh,.28,damp);
      rr=mix(rr,.07,wet);
      gRough=mix(1.0,rr,isRoad); gWet=wet*isRoad; gFlat=max(gWet,mh*isRoad);
    }
  }
`;

// 外傳城市共用的材質：圖集立面（窗、房間、火災）、柏油與街廓地面、人行道與屋頂、草地遮罩
// 全部在 shader 裡依公尺座標計算，不增加 draw call，也不增加貼圖
import { roomLight, fireTime, FIRE_ROOM, FIRE_GLOW } from './facade-look.mjs?v=2';

const NOISE = `
  float bh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float bn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+vec2(1,1)),f.x),f.y); }
  float bf(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*bn(p); p*=2.07; a*=.5; } return s; }`;
const WORLD_V = (sh, extra = '', body = '') => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vLW, vLN;${extra}`)
    .replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
 vLW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz; vLN=normalize(mat3(instanceMatrix)*normal);
#else
 vLW=(modelMatrix*vec4(transformed,1.)).xyz; vLN=normal;
#endif
${body}`);
};
const ATLAS = `uniform sampler2D groundAtlas, surfaceAtlas; uniform float groundReady, surfaceReady;
  // 地面圖集：(0,0) 人行道磚 (1,0) 舊混凝土 (0,1) 裂紋柏油；表面圖集：(1,1) 清水模
  vec3 gTile(vec2 uv, vec2 t){ return textureGrad(groundAtlas, vec2(t.x*.5,TOP(t.y))+vec2(.004)+fract(uv)*.492, dFdx(uv)*.492, dFdy(uv)*.492).rgb; }
  vec3 sTile(vec2 uv, vec2 t){ return textureGrad(surfaceAtlas, t*.5+vec2(.008)+fract(uv)*.484, dFdx(uv)*.484, dFdy(uv)*.484).rgb; }`.replace('TOP(t.y)', '.5-t.y*.5');
const ground = (A) => ({ groundAtlas: A.groundAtlas, surfaceAtlas: A.surfaceAtlas, groundReady: A.groundReady, surfaceReady: A.surfaceReady });
const list = (v) => `vec4[6](${v.map((q) => `vec4(${q.map((n) => n.toFixed(3)).join(',')})`).join(',')})`;

// 3×2 立面圖集。tiles[i]：{ n:[一塊裡幾欄,幾列], r:[窗框範圍 x0,y0,x1,y1], glass:整面玻璃, dark:比這暗才算玻璃, k:沒有窗就給 0 }
export function atlasLook(m, A, tiles, id) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, ground(A), { roomLight, fireTime });
    WORLD_V(sh, '\nattribute float burn, surface; attribute vec3 seat; varying float vBurn, vRoom; varying vec3 vSeatM;', '\nvBurn=burn; vRoom=surface; vSeatM=seat;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLW, vLN, vSeatM; varying float vBurn, vRoom; uniform float roomLight, fireTime; ${NOISE} ${ATLAS}
      const vec4 aRect[6]=${list(tiles.map((t) => t.r || [0, 0, 1, 1]))};
      const vec4 aKind[6]=${list(tiles.map((t) => [...(t.n || [1, 1]), t.glass ? 1 : 0, t.none ? -1 : t.dark || .12]))};`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 aG=vMapUv*vec2(3.,2.), aT=floor(aG), aU=aG-aT; int aI=clamp(int(aT.x+.5)+3*int(1.5-aT.y),0,5);
        vec4 rect=aRect[aI], kind=aKind[aI];
        vec2 fGrid=aU*kind.xy, wi=floor(fGrid), fu=fract(fGrid), fc=wi+floor(vec2(vRoom*911.,vRoom*377.));
        float aPx=max(fwidth(vLW.x)+fwidth(vLW.z),fwidth(vLW.y)), aLum=dot(sampledDiffuseColor.rgb,vec3(.3,.6,.1)), hz=vLW.x+vLW.z;
        vec2 inR=smoothstep(rect.xy-.01,rect.xy+.01,fu)*(1.-smoothstep(rect.zw-.01,rect.zw+.01,fu));
        float winMask=kind.w<0.?0.:kind.z>.5?1.-smoothstep(.34,.52,aLum):inR.x*inR.y*(1.-smoothstep(kind.w*.7,kind.w*1.5,aLum));
        vec2 paneUV=clamp((fu-rect.xy)/max(rect.zw-rect.xy,vec2(.01)),0.,1.), paneCell=fc;
        // 火：起火點附近的窗一格一格燒掉；被打到的樓依受損程度起火
        vec2 fd=vSeatM.xy/vec2(11.,vSeatM.y>0.?10.:6.); float seated=step(.25,abs(vSeatM.z));
        float hw=bh(fc*1.37+3.), hurt=smoothstep(.12,.5,vBurn);
        float bHere=max(seated*smoothstep(-.05,.10,1.-length(fd)-.55*hw),step(hw,hurt*.62)*hurt), blaze=max(step(.25,vSeatM.z),hurt);
        // 雨痕、地面噴濺、燻黑
        float streak=bn(vec2(hz*.9,vLW.y*.035))*bn(vec2(hz*3.1,vLW.y*.02)), grime=smoothstep(.25,.7,streak)*.22;
        float up=max(vSeatM.y,0.), plume=seated*exp(-pow(vSeatM.x/(6.5+up*.22),2.))*smoothstep(-5.,1.,vSeatM.y)*exp(-up*.045);
        float soot=clamp(max(vBurn*smoothstep(.3,.62,bf(vec2(hz,vLW.y)/9.)+vBurn*.3),plume*(.55+.75*bf(vec2(hz*.5,vLW.y*.14)))),0.,.96), bfac=soot;
        diffuseColor.rgb*=(1.-grime*(1.-winMask))*mix(1.,.10,soot);
        if(surfaceReady>.5&&winMask<.99&&aPx<.12){ float s=dot(sTile(vec2(hz,vLW.y)/3.1,vec2(1.,1.)),vec3(.33)); diffuseColor.rgb*=mix(1.,.48+s*1.5,(1.-smoothstep(.03,.12,aPx))*.55*(1.-winMask)); }
        // 玻璃後面的房間：依視線算出打到天花板、地板、側牆或後牆；遠了收成平均亮度
        vec3 rv=normalize(vLW-cameraPosition); float into=max(.08,-dot(rv,vLN));
        vec3 rd=vec3((rv.x*vLN.z-rv.z*vLN.x)/2.6,rv.y/3.1,into/(3.4+4.*bh(fc+7.1))); rd+=vec3(lessThan(abs(rd),vec3(1e-4)))*1e-3;
        vec3 rt=vec3((step(0.,rd.x)-paneUV.x)/rd.x,(step(0.,rd.y)-paneUV.y)/rd.y,1./rd.z); float rh=min(rt.x,min(rt.y,rt.z)); vec3 hit=vec3(paneUV,0.)+rd*rh;
        float room=rt.y<=rh+1e-4?(rd.y>0.?.85+1.6*step(abs(fract(hit.x*2.)-.5),.12)*step(.15,hit.z)*step(hit.z,.75):.30+.16*step(.5,fract(hit.z*4.))):rt.z<=rh+1e-4?.52+.20*step(.46,bh(floor(hit.xy*vec2(5.,3.))+fc))-.3*step(hit.y,.34)*step(.35,bh(floor(vec2(hit.x*4.,1.))+fc)):.42+.1*hit.z;
        room=mix(room*(1.-.45*clamp(hit.z,0.,1.)),.45,smoothstep(.05,.30,aPx));
        float curtain=step(.5,kind.z), shade=step(mix(.62,.9,curtain),bh(fc+4.3))*smoothstep(-.02,.02,paneUV.y-.25-.6*bh(fc+8.8));
        float litRoom=step(bh(fc*1.37+1.),mix(.30,.10,curtain))*(1.-bHere);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*.42+vec3(.012,.014,.015)*room,mix(vec3(.21,.20,.17),vec3(.09,.10,.10),curtain),shade*.75),winMask*(1.-bfac));
        ${FIRE_ROOM}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(mix(.88,.07+.10*bh(fc),winMask*(1.-shade*.4)),.96,bfac);`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=winMask*(1.-bfac)*.05;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // 立面圖的明暗當作凹凸：窗框、線腳、磚縫在斜光下有厚度
          vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px); float det=dot(px,r1);
          vec3 grad=sign(det)*(dFdx(aLum)*r1+dFdy(aLum)*r2);
          normal=normalize(abs(det)*normal-grad*.075*(1.-winMask)*(1.-smoothstep(.012,.07,aPx)));
          vec3 lean=vec3(bh(fc+2.3)-.5,bh(fc+6.1)-.5,0.)*mix(.075,.022,curtain)+vec3(sin(paneUV.x*6.283),sin(paneUV.y*6.283),0.)*.009;
          normal=normalize(normal+lean*winMask*(1.-bfac)*(1.-smoothstep(.10,.5,aPx)));
        }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        { vec3 gr=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix); float open=smoothstep(-6.,30.,vLW.y+gr.y*60.);
          material.specularColor=mix(material.specularColor,vec3(.19,.205,.22)*mix(.25,1.,open),winMask*(1.-bfac)*(1.-shade*.5)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance+=mix(vec3(1.,.66,.36),vec3(.86,.90,1.),step(.62,bh(fc+3.1)))*litRoom*winMask*(1.-bfac)*mix(room,.55,shade)*.30*roomLight*(.5+.7*bh(fc+9.7));
        ${FIRE_GLOW.replace('vSeat.z > .5', 'blaze > .3')}`);
  };
  m.customProgramCacheKey = () => 'side-atlas-' + id + '-v1';
  return m;
}

// 馬路與街廓地面。lots：高度低於這個值的大片鋪面改成一塊一塊的停車場、水泥地、磚地、碎石地
// 160 公尺街廓的標線：車道虛線、斑馬線、停止線、路緣黃線與輪跡。half＝路中到路緣，yellow＝黃線位置
const LINES = (half, yellow) => `{
          vec2 gd=abs(mod(p+80.,160.)-80.); float ac=min(gd.x,gd.y), al=max(gd.x,gd.y), run=smoothstep(${half.toFixed(1)},${(half + .3).toFixed(1)},al), old=clamp(.80-.55*smoothstep(.45,.75,mid)+.25*(bn(p*3.)-.5),.2,.95);
          float lane=${(half * .47).toFixed(2)}, track=1.-smoothstep(.2,.8,abs(abs(mod(ac,lane)-lane*.5)-1.05)); road*=1.-run*track*.16;
          float dash=step(22.,al)*rl(abs(ac-lane),.10)*rl(abs(mod(al,10.)-5.),2.1);
          float zebra=rl(abs(al-17.8),1.8)*rl(abs(mod(ac+.81,1.62)-.81),.42)*step(ac,12.), stopLine=rl(abs(al-21.),.24)*step(ac,12.);
          road=mix(road,vec3(.62,.61,.54),max(dash,max(zebra,stopLine))*run*old); road=mix(road,vec3(.60,.37,.05),rl(abs(ac-${yellow.toFixed(1)}),.11)*run*old);
        }`;
export function roadLook(m, A, { lots = -9, key = '', lines = null, shade = 1 } = {}) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, ground(A)); WORLD_V(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLW, vLN; ${NOISE} ${ATLAS}
      float rl(float d,float w){ float a=fwidth(d)+1e-4; return (1.-smoothstep(w-a,w+a,d))*clamp(w*2./a,0.,1.); }`)
      .replace('#include <map_fragment>', `
        vec2 p=vLW.xz, q=mat2(.8,.6,-.6,.8)*p; float px=max(fwidth(p.x),fwidth(p.y)), near=1.-smoothstep(.10,.8,px);
        float big=bf(p/47.), mid=bf(q/9.), wet=smoothstep(.60,.72,bf(p/23.+11.))*.8, rr=.90; float flatK=0.;
        // 兩個角度、兩種尺度交錯的柏油，裂紋只在一部分地方出現
        vec3 fine=mix(texture2D(map,p/5.3).rgb,texture2D(map,q/7.9+.31).rgb,smoothstep(.35,.65,bn(p/6.1)));
        vec3 road=fine*1.05;
        if(groundReady>.5) road=mix(road,gTile(q/8.7,vec2(0.,1.))*1.15,.25+.6*smoothstep(.44,.62,mid));
        road*=.68+.62*big;
        // 補過的瀝青
        vec2 pc=floor(p/vec2(17.,29.)), pf=fract(p/vec2(17.,29.))*vec2(17.,29.); float ps=bh(pc);
        vec2 pd=abs(pf-vec2(5.+6.*bh(pc+3.),9.+9.*bh(pc+5.)))-vec2(1.2+2.4*bh(pc+7.),1.4+5.*bh(pc+9.)); float pe=max(pd.x,pd.y)+.10*(bn(p*2.1)-.5);
        float mend=step(.52,ps)*(1.-smoothstep(-px,px,pe)); road=mix(road,vec3(.040,.042,.045)*(.7+.9*bn(p*7.)*near+.2),mend*.72); road*=1.-step(.52,ps)*rl(abs(pe),.05)*.5;
        road*=${shade.toFixed(2)}; ${lines ? LINES(...lines) : ''}
        road*=1.-.34*smoothstep(.62,.80,bn(p/3.3+40.))*smoothstep(.45,.7,bn(p/1.1));   // 油漬
        float dirt=smoothstep(.52,.75,bf(p/13.+31.)); road=mix(road,vec3(.115,.104,.086)*(.6+.8*mid),dirt*.34); wet*=1.-dirt*.5;
        #if ${lots > -5 ? 1 : 0}
        if(vLW.y<${lots.toFixed(3)}) {
          vec2 li=floor(p/21.), l=p-li*21.; float t=bh(li+.5), h=bh(li+4.7); vec3 lot; vec2 e=min(l,21.-l); float edge=min(e.x,e.y);
          if(t<.34) { lot=road*1.06; float side=h>.5?l.x:l.y, along=h>.5?l.y:l.x, row=min(side,21.-side);   // 停車格
            float stall=rl(abs(fract(along/2.6)-.5)*2.6-1.18<0.?9.:abs(abs(fract(along/2.6)-.5)*2.6-1.3),.055)*step(1.2,row)*step(row,6.2); stall=max(stall,rl(abs(row-6.2),.055));
            lot=mix(lot,vec3(.52,.52,.49),stall*(.35+.55*bn(p*3.))*step(1.,min(along,21.-along))); }
          else if(t<.62) { vec3 c=groundReady>.5?gTile(p/7.3,vec2(1.,0.)):road; lot=c*vec3(1.9,1.86,1.74)*(.62+.7*mid); vec2 j=min(fract(p/4.2),1.-fract(p/4.2))*4.2; lot*=1.-.45*rl(min(j.x,j.y),.02); lot*=.88+.24*bh(floor(p/4.2)); wet*=.6; }
          else if(t<.84) { vec3 c=groundReady>.5?gTile(p/2.6,vec2(0.,0.)):road; lot=c*mix(vec3(1.05,1.,.93),vec3(1.15,.88,.74),step(.5,h))*(.66+.7*mid); wet*=.5; }
          else { vec3 c=surfaceReady>.5?sTile(p/4.4,vec2(1.,0.)):road; lot=c*vec3(1.15,1.1,1.)*(.7+.6*mid); wet*=.4; }
          lot=mix(lot,vec3(.05,.064,.032)*(.7+.9*bn(p*5.)),smoothstep(.75,.0,edge+.9*(bn(p*1.3)-.5))*.75);   // 邊緣長出來的草與泥
          road=lot; flatK=.4;
        }
        #endif
        wet*=1.-.5*mend; road*=1.-.42*wet; rr=mix(.90,.30,wet);
        diffuseColor.rgb=road*mix(vec3(1.),diffuse,.0);`)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rr;')
      .replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', `vec3 mapN=mix(texture2D(normalMap,p/5.3).xyz,texture2D(normalMap,q/7.9+.31).xyz,smoothstep(.35,.65,bn(p/6.1)))*2.-1.;
        mapN.xy*=(1.-.85*wet)*(1.-flatK);`);
  };
  m.customProgramCacheKey = () => 'side-road-v1' + lots + key;
  return m;
}

// 沒有貼圖的構件：人行道鋪磚、路面標線的磨損、屋頂防水層、水泥水痕
export function trimLook(m, A, { town = true, steel = false } = {}) {   // steel：油漆鋼構件，水痕很淡
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, ground(A)); WORLD_V(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLW, vLN; ${NOISE} ${ATLAS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float tRough=-1.;
        {
          vec2 p=vLW.xz; float px=max(fwidth(p.x)+fwidth(p.y),fwidth(vLW.y)), lum=dot(diffuseColor.rgb,vec3(.3,.6,.1)), grey=1.-smoothstep(.10,.32,max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b)-min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b));
          if(vLN.y>.7) {
            float soil=bf(p/6.3), fine=bn(p*3.1);
            ${town ? `if(vLW.y<.145&&vLW.y>.03) { float chip=bf(p*3.7)*.55+bn(p*13.)*.3+soil*.25; diffuseColor.rgb*=mix(.97,.36,smoothstep(.50,.66,chip)*(1.-smoothstep(.05,.3,px)*.55))*(.84+.2*bn(p*1.1)); }   // 標線磨損
            else if(vLW.y<.40&&grey>.2) { vec3 c=groundReady>.5?gTile(p/2.4,vec2(0.,0.))*4.2:vec3(1.); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*c*(.52+.62*soil),grey*.9); diffuseColor.rgb*=1.-.26*smoothstep(.55,.8,bf(p*.9+9.)); tRough=.86; }
            else` : ''} if(lum>.05) { vec3 c=surfaceReady>.5?sTile(p/5.1,vec2(1.,1.)):vec3(.33); diffuseColor.rgb*=(.40+dot(c,vec3(.33))*1.3)*(.62+.66*soil)*(1.-.28*smoothstep(.58,.72,bf(p/2.7+5.))); tRough=.9-.35*smoothstep(.62,.74,bf(p/7.+20.)); }
          } else if(abs(vLN.y)<.4&&lum>.10) {
            float hz=vLW.x+vLW.z; vec3 c=surfaceReady>.5?sTile(vec2(hz,vLW.y)/3.6,vec2(1.,1.)):vec3(.33); float run=bn(vec2(hz*2.3,vLW.y*.09))*bn(vec2(hz*7.,vLW.y*.05+3.));
            diffuseColor.rgb*=mix(1.,(.46+dot(c,vec3(.33))*1.45)*(1.-.42*smoothstep(.2,.6,run)),grey*(1.-smoothstep(.05,.4,px)*.85)*${steel ? '.28' : '1.'});
            float dull=bf(vec2(hz*.55,vLW.y*.4)); diffuseColor.rgb*=mix((.66+.55*dull)*(1.-.3*smoothstep(.25,.6,run)),1.,grey); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.062,.034),(1.-grey)*smoothstep(.60,.74,dull+.35*run)*.6);   // 漆面褪色與鏽水
          }
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(tRough>=0.) roughnessFactor=tRough;');
  };
  m.customProgramCacheKey = () => 'side-trim-v2' + town + steel;
  return m;
}

// 平屋頂：防水塗膜、水泥隔熱磚、防水布三種做法，積水、補丁、邊緣的髒污。uv＝離屋角幾公尺，seat＝(寬, 深, 亂數)
export function roofLook(m, A) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, ground(A)); WORLD_V(sh, '\nattribute vec3 seat; varying vec3 vRoof;varying vec2 vRU;', '\nvRoof=seat;vRU=uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLW, vLN, vRoof; varying vec2 vRU; ${NOISE} ${ATLAS}
      float jl(vec2 q,float w,float px){ vec2 a=min(fract(q),1.-fract(q)); return (1.-smoothstep(w,w+px,min(a.x,a.y)))*(1.-smoothstep(.25,1.,px)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float rRough=.9;
        {
          vec2 p=vLW.xz, q=mat2(.8,.6,-.6,.8)*p; float px=max(fwidth(p.x),fwidth(p.y)), h=vRoof.z, big=bf(p/7.+h*31.), mid=bf(q/2.3);
          float e=min(min(vRU.x,vRoof.x-vRU.x),min(vRU.y,vRoof.y-vRU.y));
          vec3 scan=surfaceReady>.5?sTile(p/4.7,vec2(1.,1.)):vec3(.33); float s=dot(scan,vec3(.33)); vec3 c;
          if(h<.42) { c=mix(vec3(.17,.235,.20),vec3(.215,.225,.22),step(.2,h)); float seam=jl(vRU/vec2(1.9,9.),.012,px/1.9); c*=1.-.35*seam; c=mix(c,vec3(.30,.31,.29),smoothstep(.56,.70,mid)*.42); rRough=.72; }
          else if(h<.72) { c=vec3(.36,.35,.32)*(.55+s*1.35); c*=1.-.55*jl(vRU/3.,.006,px/3.); vec2 k=floor(vRU/3.); c*=.86+.26*bh(k+h*9.); }
          else { c=vec3(.42,.43,.42)*(.7+s*.9); c*=1.-.30*jl(vRU/vec2(1.2,12.),.014,px/1.2); rRough=.6; }
          c*=(.60+.72*big)*(.86+.28*mid);
          vec2 pc=floor(vRU/7.), pf=fract(vRU/7.); float patched=step(.72,bh(pc+h*17.))*step(max(abs(pf.x-.5),abs(pf.y-.5)),.16+.2*bh(pc+3.)); c=mix(c,vec3(.13,.135,.135)*(.8+.5*mid),patched*.7);
          float damp=smoothstep(.60,.70,bf(p/4.1+h*13.))*(1.-smoothstep(0.,1.,e-14.)*.4); c*=1.-.45*damp; rRough=mix(rRough,.16,damp);
          c*=1.-.45*(1.-smoothstep(.0,1.7,e+.8*(mid-.5))); c=mix(c,vec3(.075,.085,.045),(1.-smoothstep(.2,.9,e+1.3*(mid-.35)))*.55);
          diffuseColor.rgb=c*mix(vec3(1.),diffuseColor.rgb,.25);
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rRough;');
  };
  m.customProgramCacheKey = () => 'side-roof-v1';
  return m;
}
// 屋頂與陽台的空調外機：頂上風扇、側面百葉。單位方塊實例化
export function fanLook(m) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFO, vFN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFO=position+.5; vFN=normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFO, vFN;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q=vFN.y>.5?vFO.xz:vec2(abs(vFN.x)>.5?vFO.z:vFO.x,vFO.y); float px=max(fwidth(q.x),fwidth(q.y));
        if(vFN.y>.5) { float r=length(q-.5); diffuseColor.rgb*=mix(1.,.14+.5*step(.5,fract(r*22.))*(1.-smoothstep(.02,.06,px)),1.-smoothstep(.36,.36+px,r)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05),1.-smoothstep(.07,.07+px,r)); }
        else { float in1=step(.10,q.x)*step(q.x,.90)*step(.22,q.y)*step(q.y,.92); diffuseColor.rgb*=mix(1.,mix(.42,.35+.55*smoothstep(.25,.6,fract(q.y*17.)),1.-smoothstep(.02,.07,px)),in1); }
        diffuseColor.rgb*=.8+.25*vFO.y; }`);
  };
  m.customProgramCacheKey = () => 'side-fan-v1';
  return m;
}
// 只有草坪長草：整張先擋住，再把草坪的矩形挖開，壓在上面的建物補回去
export function lawnMask(lawns, blocks, rect, size = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true }), k = size / rect.w;
  g.fillStyle = '#f00'; g.fillRect(0, 0, size, size);
  for (const [list, col] of [[lawns, '#000'], [blocks, '#f00']]) { g.fillStyle = col; for (const [x, z, w, d] of list) g.fillRect((x - w / 2 - rect.x0) * k, (rect.z0 + rect.d - z - d / 2) * k, w * k, d * k); }
  return g.getImageData(0, 0, size, size);
}

// 草地遮罩：把鋪面、水面、低矮構件的水平面畫進去（R），草皮不長在上面
export function paveMask(buckets, rect, size = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, size, size); g.fillStyle = g.strokeStyle = '#f00'; g.lineWidth = 1.2;
  const U = (x) => (x - rect.x0) / rect.w * size, V = (z) => (rect.z0 + rect.d - z) / rect.d * size;
  for (const { p, n, i, high } of buckets) for (let k = 0; k < i.length; k += 6) {   // 每個四邊形六個索引
    const a = i[k] * 3; if (n[a + 1] < .5) continue;
    const q = [i[k], i[k + 1], i[k + 2], i[k + 5]]; if (high !== undefined && p[a + 1] > high) continue;
    g.beginPath(); q.forEach((v, j) => g[j ? 'lineTo' : 'moveTo'](U(p[v * 3]), V(p[v * 3 + 2]))); g.closePath(); g.fill(); g.stroke();
  }
  return g.getImageData(0, 0, size, size);
}

// 河水：深色、映天光，波紋由三層雜訊推動。clock＝{value:秒}
export function riverLook(m, clock) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.riverClock = clock; WORLD_V(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLW, vLN; uniform float riverClock; ${NOISE}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec2 p=vLW.xz; float t=riverClock, px=length(fwidth(p)), slick=smoothstep(.42,.66,bf(p/61.+t*.012));
        diffuseColor.rgb*=.80+.42*bf(p/37.+7.); roughnessFactor=mix(.23,.10,slick);`)
      .replace('#include <normal_fragment_maps>', `
        float n1=bn(p*.17+vec2(t*.12,0.)), n2=bn(p*.36+vec2(0.,-t*.18)), n3=bn(p*1.07+vec2(t*.28,t*.11)), fine=1.-smoothstep(.16,1.1,px);
        vec2 g=vec2(.020,.040)*cos(p.x*1.1+p.y*1.7+11.*n1+t*.8)+vec2(.026,-.028)*cos(p.x*2.1-p.y*1.3+9.*n2-t*1.1)+vec2(.045,.028)*cos(p.x*4.6+p.y*6.2+13.*n3+t*1.6)*fine;
        g*=(.25+.75*(1.-smoothstep(.5,2.9,px)))*(1.-.6*slick);
        normal=normalize(mat3(viewMatrix)*vec3(-g.x,1.,-g.y));`);
  };
  m.customProgramCacheKey = () => 'side-river-v1';
  return m;
}

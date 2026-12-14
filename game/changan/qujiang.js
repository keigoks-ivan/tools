import * as T from 'three';
import { instances, paint, random } from './environment.js';

// 史料分層見行記。苑外曲岸的相對方位取研究中的一說，局部水口、岸上設施及任務均為創作。
export const site={
  id:'qujiang',name:'曲江池',title:'不肯靠岸的船',subtitle:'曲浦 · 風過細柳',reward:'雙結蒲舟',
  intro:'沈硯在柳下看見一隻蒲草編的小船，船上歪歪斜斜繡著「阿蘅」。遠處的蒲叢裡又繫了一截同色的線。水流明明往那頭去，小船卻一次又一次被拉回原處。',
  history:'在長安東南，曲江的水岸究竟有多長？金白蓮以舊地形、鑽探記錄與文獻互證，推想曲江池在芙蓉園西北，東西長，南北窄，水岸迂迴。這裡依此說，從苑外一段曲浦向北望，亭館依丘而起。池址與園界另有異說。\n望亭柱上端，承檐的斗栱和赭、綠設色借鑑早於天寶的懿德太子墓壁畫。畫中原是宮闕，這裡只借構件與色意。\n細柳與蒲草見杜甫〈哀江頭〉，飛鳥、游魚與樓榭倒影見歐陽詹〈曲江池記〉。兩篇都晚於天寶元年（742），只借景物。岸線尺度、亭館形制、布棚與蒲舟故事皆屬推想。',
  sources:[
    ['金白蓮〈唐長安城的芙蓉園與曲江池〉（日文，含鑽探資料與岸線推定）','https://www.jstage.jst.go.jp/article/jgarden/2018/32/2018_32_1/_article/-char/ja'],
    ['〈論曲江池的興衰〉，另見池址與引水的考證','https://xnfz.nwu.edu.cn/file/up_document/2019/08/2WYNjkXTmxTqh6RR.pdf'],
    ['陝西歷史博物館〈唐闕樓圖〉（之二），懿德太子墓出土壁畫','https://www.sxhm.com/collections/detail/9972.html'],
    ['歐陽詹〈曲江池記〉，後出唐人所記景物','https://zh.wikisource.org/zh-hant/曲江池記'],
    ['杜甫〈哀江頭〉，借景所據的後出唐詩','https://zh.wikisource.org/zh-hant/哀江頭']
  ],
  spawn:{x:-8.28,z:8.15,yaw:-.219,pitch:.104},bounds:[-23,24,-5,17],
  opening:[1.02,1.826,2.683,6.7,.662,-8.87,57],
  sky:{fog:0xf4e2c4,density:.0062,angle:[-27,23,-53],power:4.18,ambient:1.702,
    hemisphere:0xc0dfff,earth:0xc2b996,sun:0xffe6b2,sky:0xfff8f4},
  build,
  points:[
    {x:-10,z:2.25,y:.68,title:'柳根拾舟',hint:'沿柳影走到水邊，找紅線繫的小船',radius:2.55,
      shot:[-10.433,1.12,2.618,-9.955,.139,.899,37],
      text:'一根細線纏在柳根上。船底壓了張舊絹，字是用針走出來的。\n「阿兄，這回換你在東彎接。阿蘅」\n沈硯挑起那根線。帆腳已經散了，再放回水裡，船還得打轉。',
      button:'鬆開柳根上的線',sound:'hushCloth',result:'帆腳留著一金一朱兩截絲。回頭望去，布棚裡的木案上也垂著同樣的兩色絲線。'},
    {x:-1.8,z:8.124,y:1.05,title:'棚下結帆',hint:'在淺色布棚下，照舊針腳穿兩道線',radius:2.43,
      shot:[-2.143,1.827,8.41,-1.741,1.156,7.18,41],
      text:'絹樣上的舊線繞成兩個耳。小的在左，大的在右。沿著殘留的針眼，把兩道絲穿回帆腳。',play:sew,
      result:'一長一短兩隻耳，輕輕一抽就收緊。沈硯小時候也有這樣一雙鞋帶，都是父親蹲著替他繫的。往東，木樁旁有一片緩水。'},
    {x:8.65,z:1.82,y:.62,title:'曲浦借風',hint:'到兩根木樁前，借風送船過三道水口',radius:2.32,
      shot:[8.176,1.036,2.371,8.65,.231,.501,42],
      text:'蒲叢間恰好留了三道水口。風從側面來，收一邊帆腳，船頭就會偏過去。',play:sail,
      result:'小船擦過末一片蒲葉。東彎的紅線忽地繃直了。那頭還有一條船，船首朝著你來的方向。'},
    {x:18,z:.89,y:.735,title:'蒲間收舟',hint:'順著水岸往東，找到兩隻挨著的船',radius:2.54,
      shot:[17.739,1.037,1.79,18,.221,-.157,45],
      text:'另一隻船底也有幾個字。\n「阿蘅，這回換我去接你。」\n一個在西邊等船，一個在東邊等人。他們都比對方早出門了一刻。',
      button:'把兩條船的繩耳扣在一起',sound:'chime',result:'兩隻小船並著浮起來，再也沒分開。沈硯想，下次父親又說「不用來」，他就早一刻出門。'}
  ]
};
const {sin,cos,PI,max,min,abs,hypot}=Math;
const tau=2*PI;
const limit=(x,a,b)=>max(a,min(b,x));
const bank=x=>1.15+1.35*sin(x*.265)+.9*sin(x*.47+.326);
const walkHeight=(x,z)=>.212+.086*min(1,max(0,(z-bank(x))*.22))+.033*sin(.603*x+.214*z)*cos(z*.61);
const gold=0xe1a75b,cedar=0xac6743,umber=0x673e2a,lacquer=0xad3522;

function sew(el,r,api){
  const holes=[[54,49],[112,33],[163,92],[214,33],[272,49],[251,109],[75,109]];
  const route=[2,1,0,6,2,5,4,3,2];
  const names=['左外','左上','帆心','右上','右外','右下','左下'];
  let pos=0;
  el.innerHTML='<div style="position:relative;width:min(100%,360px);margin:10px auto;aspect-ratio:326/154;background:repeating-linear-gradient(3deg,#b7945a18 0 1px,transparent 2px 4px),#0a1b22;border:1px solid #95713f"><svg viewBox="0 0 326 154" style="width:100%;height:100%"><path d="M13 135 Q69 148 162 136 T313 132 M13 12 L313 12" stroke="#89704f" fill="none"/><g stroke-linejoin="round" stroke-width="4" fill="none"></g></svg></div><p aria-live="polite"></p>';
  const frame=el.firstElementChild,ink=frame.querySelector('g'),msg=el.lastElementChild;
  const pegs=holes.map(([x,y],i)=>{
    const b=document.createElement('button');
    b.type='button';b.setAttribute('aria-label','穿線至'+names[i]);b.textContent='·';
    b.style.cssText='position:absolute;width:13%;min-width:0;min-height:0;height:27.5%;padding:0;display:grid;place-content:center;transform:translate(-50%,-50%);border-radius:100%;font-size:20px;left:'+x/3.26+'%;top:'+y/1.54+'%';
    b.onclick=()=>{
      if(!api.alive())return;
      if(route[pos]!==i){
        msg.textContent='線還鬆著，沿虛線穿回「'+names[route[pos]]+'」。';api.sound('cloth');return;
      }
      api.sound(pos===4||pos===8?'chime':'paper',(x-163)/300);
      if(++pos===route.length)api.finish();else render();
    };
    frame.append(b);return b;
  });
  function render(){
    ink.innerHTML=route.slice(1).map((k,i)=>{
      const a=holes[route[i]],b=holes[k];
      return '<path d="M'+a.join(' ')+' L'+b.join(' ')+'" stroke="'+(i<4?'#efaf5e':'#ec7254')+'" '+(i+1>=pos?'stroke-dasharray="3 7" opacity=".53"':'')+'/>';
    }).join('');
    pegs.forEach((b,i)=>{
      const next=route[pos]===i;
      b.style.background=next?'#f2d59a':'#142931';b.style.color=next?'#432f15':'#e6c186';
      b.textContent=next?'穿':route.slice(0,pos).includes(i)?'●':'○';
    });
    msg.textContent=(pos<5?'金線・左耳':'朱線・右耳')+'　'+pos+' / 9　點亮起的針眼「'+names[route[pos]]+'」。';
  }
  render();
}

// Rudder angle, inertia and crosswind act in local time. Missing a gap
// returns the boat to its lee, preserving all completed passages.
function sail(el,r,api){
  el.innerHTML='<canvas width="668" height="348" style="display:block;width:min(100%,390px);margin:8px auto;border:1px solid #9a7950" aria-label="由下往上，把船頭移至金色水口"></canvas><div style="display:flex;gap:7px;justify-content:center"><button type="button" style="flex:1;touch-action:manipulation">‹ 收左帆</button><button type="button" style="flex:1;touch-action:manipulation">收右帆 ›</button></div><p aria-live="polite"></p>';
  const c=el.querySelector('canvas').getContext('2d'),message=el.lastElementChild;
  const targets=[80,256,151];
  let x=167,aim=x,v=0,step=0,travel=0,last=0,over=false,run=false;
  const advise=(prefix='')=>{
    message.textContent=prefix+'水口 '+(step+1)+' / 3　'+(targets[step]<x?'向左':'向右')+'連點收帆，讓船穿過兩盞金光。';
  };
  advise();
  [...el.querySelectorAll('button')].forEach((b,i)=>{
    b.onclick=()=>{
      if(over||!api.alive())return;
      aim=limit(aim+(i?1:-1)*30,24,310);run=true;
      api.sound('hushCloth',i?.4:-.4);
    };
  });
  const shade=c.createLinearGradient(0,0,0,174);
  shade.addColorStop(0,'#15353b');shade.addColorStop(1,'#0b222b');
  function frame(now){
    if(!api.alive()||over)return;
    const dt=min(.054,(now-last)/1000);last=now;
    const wave=now*.001;
    let goal=targets[step];
    if(run){
      v+=((aim-x)*35-9.6*v+182*sin(wave*2.4+step)+73*sin(wave))*dt;
      x=limit(x+v*dt,18,316);travel+=dt*.249;
      if(travel>=1){
        if(abs(goal-x)<36){
          api.sound('chime');step++;
          if(step===3){over=true;api.finish();return;}
          goal=targets[step];run=false;aim=x;advise('過了。');
        }else{
          api.sound('drop');advise('蒲葉攔住了船。');
        }
        travel=0;
      }
    }
    c.setTransform(2,0,0,2,0,0);c.fillStyle=shade;c.fillRect(0,0,334,174);
    for(let j=0;j<89;j++){
      c.fillStyle=j%4?'#aad9d231':'#b7e6e457';
      c.fillRect(166+160*sin(j*7.3+wave*.15),((j*37+wave*12)%174),13+9*sin(j*41),.83);
    }
    const y=24+travel*106;
    for(let j=0;j<334;j+=5){
      if(abs(j-goal)<48)continue;
      c.fillStyle=j%3?'#748754':'#40583b';c.beginPath();c.ellipse(j,y+5*sin(j),11,4,j*.31+.13*cos(wave+j),0,tau);c.fill();
    }
    c.fillStyle='#efd28227';c.fillRect(goal-46,y-8,92,16);
    c.fillStyle='#ffd285';
    for(const k of [-45,45]){
      c.beginPath();c.arc(goal+k,y,4,0,tau);c.fill();
    }
    c.strokeStyle='#fbd88a88';c.setLineDash([3,4]);
    c.beginPath();c.moveTo(x,136);c.lineTo(aim,y);c.stroke();c.setLineDash([]);
    c.save();c.translate(x,135);c.rotate(limit(v*.002,-.45,.45));
    c.beginPath();c.moveTo(0,-19);c.quadraticCurveTo(16,3,7,18);
    c.lineTo(-7,18);c.quadraticCurveTo(-16,3,0,-19);c.fillStyle='#edce8c';c.fill();
    c.fillStyle='#b53323';c.fillRect(-9,-3,18,9);c.restore();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Mirror the real geometry in a second camera, clipping at the lake plane.
// Draw at reduced resolution and break up the image with small wind waves.
function pool(s){
  s.skiff={value:new T.Vector3()};
  const target=new T.WebGLRenderTarget(s.small?384:768,s.small?256:512,{depthBuffer:true});
  const virtual=new T.PerspectiveCamera(),project=new T.Matrix4();
  const look=new T.Vector3(),plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4();
  const mat=new T.ShaderMaterial({
    uniforms:{reflection:{value:target.texture},matrix:{value:project},clock:s.wind,
      horizon:{value:s.scene.fog.color},sun:{value:new T.Vector3(...site.sky.angle).normalize()},
      sediment:{value:s.mats.dust.map},skiff:s.skiff},
    vertexShader:`
      uniform mat4 matrix;
      varying vec3 wp;
      varying vec4 uvw;
      void main(){
        vec4 pos=modelMatrix*vec4(position,1.);
        wp=pos.xyz;
        uvw=matrix*pos;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
    fragmentShader:`
      varying vec3 wp;
      varying vec4 uvw;
      uniform sampler2D reflection;
      uniform float clock;
      uniform vec3 horizon,sun;
      uniform sampler2D sediment;
      uniform vec3 skiff;
      // Fine wind riffles move across the longer swells. A second pair of
      // waves propagates radially from the moving reed boat.
      vec2 slopes(vec2 p,float t,float d){
        vec2 flow=.23*vec2(sin(p.y*1.811-.71*t),sin(p.x*.742+t));
        vec2 m=p+flow;
        float filterNear=1.-smoothstep(4.,24.,d);
        float tide=sin(1.26*m.x+5.14*m.y+t)+.65*cos(3.218*p.x-7.49*m.y-.668*t);
        float riffle=cos(7.52*m.x+16.151*p.y+2.41*t)+.5*sin(26.99*m.y-4.713*m.x+t);
        float wind=.36+.332*filterNear+.139*sin(p.x*1.78+p.y*.486-.417*t);
        vec2 n=vec2(.38*sin(5.39*m.x-2.56*m.y-1.88*t)+.338*riffle,tide+.583*riffle)*wind;
        vec2 q=(p-skiff.xy)*vec2(.773,1.26);
        float r=length(q);
        if(r<.881&&skiff.z>.5){
          float waves=sin(37.*r-4.81*t)*smoothstep(.074,.18,r)*(1.-smoothstep(.18,.881,r));
          n+=q*(1.21*waves/max(.01,r));
        }
        return n;
      }
      void main(){
        vec2 p=wp.xz;
        float d=distance(wp,cameraPosition);
        float t=clock*1.23;
        float edge=1.15+1.35*sin(p.x*.265)+.9*sin(p.x*.47+.326)-p.y;
        float shallows=1.-smoothstep(.06,2.24,edge);
        vec2 grad=slopes(p,t,d);
        vec2 uv=.5+.5*uvw.xy/uvw.w;
        vec2 shift=grad*vec2(.0083,.0128)/(1.+.025*d);
        float inset=smoothstep(.001,.031,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
        vec3 mirror=texture2D(reflection,clamp(uv+shift*inset,.001,.999)).rgb;
        vec3 n=normalize(vec3(grad.x*.081,1.,grad.y*.074));
        vec3 v=normalize(cameraPosition-wp);
        float fresnel=pow(1.-clamp(dot(v,n),0.,1.),3.);
        float sunAngle=clamp(dot(reflect(-v,n),sun),0.,1.);
        float fleck=pow(sunAngle,567.)+.103*pow(sunAngle,55.);
        vec3 grit=texture2D(sediment,.66*p+.019*grad).rgb;
        vec3 bed=mix(vec3(.019,.116,.127),vec3(.025,.084,.061)+grit*vec3(.211,.163,.126),shallows);
        bed*=.858+.067*grad.y+.133*shallows*grad.x+.142*sin(.718*p.x+.516*p.y);
        vec3 color=mix(bed,mirror*vec3(.74,.856,.876),.209+.683*fresnel);
        vec2 keel=(p-skiff.xy)*vec2(3.781,7.34);
        color*=1.-.64*skiff.z*(1.-smoothstep(.22,1.47,length(keel)));
        color+=vec3(1.,.694,.287)*(4.77*fleck+.041*smoothstep(1.219,1.72,grad.y));
        color+=vec3(.066,.081,.063)*(1.-smoothstep(.01,.069,abs(edge-.12+.034*grad.y)));
        gl_FragColor=vec4(mix(color,horizon,.67*smoothstep(41.,109.,d)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const water=s.item(new T.PlaneGeometry(196,81).rotateX(-PI/2),mat,0,0,-36);
  water.receiveShadow=water.castShadow=false;
  mat.addEventListener('dispose',()=>target.dispose());
  water.onBeforeRender=(renderer,scene,cam)=>{
    if(cam===virtual||cam.position.y<.001)return;
    virtual.position.copy(cam.position);virtual.position.y*=-1;
    cam.getWorldDirection(look);look.y*=-1;
    virtual.up.set(0,1,0).applyQuaternion(cam.quaternion);virtual.up.y*=-1;
    virtual.lookAt(look.add(virtual.position));virtual.updateMatrixWorld();
    virtual.projectionMatrix.copy(cam.projectionMatrix);virtual.far=cam.far;virtual.near=cam.near;
    project.multiplyMatrices(virtual.projectionMatrix,virtual.matrixWorldInverse);
    plane.normal.set(0,1,0);plane.constant=.003;
    plane.applyMatrix4(virtual.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    const m=virtual.projectionMatrix.elements;
    q.set((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
    clip.multiplyScalar(2/clip.dot(q));
    m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w;
    virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
    const saved=renderer.getRenderTarget(),update=renderer.shadowMap.autoUpdate;
    water.visible=false;renderer.shadowMap.autoUpdate=false;
    try{
      renderer.setRenderTarget(target);renderer.render(scene,virtual);
    }finally{
      renderer.setRenderTarget(saved);renderer.shadowMap.autoUpdate=update;water.visible=true;
    }
  };
}


// A winding sediment bank. The northern promontory under the largest hall rises
// gradually from the water. Hill and shoreline planting sample the same surface.
const bend=x=>-31.4+4.79*sin(x*.178-1.44)+2.26*cos(x*.35-.226)+1.34*sin(x*.56);
const hillside=(x,r)=>min(.197*r,.58)+min(1,max(0,r/9))*
  (.61+2.861*Math.exp(-(((x-2)/12.4)**2))+.37*cos(x*.22)+.344*sin(.414*x+.41*r));
const trail=(x,z)=>min(abs(z-bank(x)-2.69-.56*sin(x*.37)),abs(z-8.194-.49*cos(x*.42)),abs(x+8.27),abs(x-8.67));

function prospect(s){
  s.sky.renderOrder=-3;s.sky.scale.y=.653;s.sky.position.y=53;s.sky.rotation.y=.479;
  // Long loess shoulders behind the northern bank. The vertex gradient
  // blends the foot of each ridge into the warm air at water level.
  for(let j=0;j<2;j++){
    const g=new T.PlaneGeometry(1,1,296,4),p=g.attributes.position,colors=[];
    const tint=new T.Color(),foot=new T.Color(0xe2c6a9),peak=new T.Color(j?0x638296:0x58758a);
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)*PI*1.32,u=p.getY(i)+.5;
      const r=(j?149:108);
      const h=(j?36:22)+(j?5.11:3.86)*cos(a*6.8+j*3.4)+2.16*sin(a*13.815-j)+1.34*cos(28*a)+.77*cos(51*a+u*.639)+.58*sin(a*116)+.31*cos(a*197);
      p.setXYZ(i,sin(a)*r,h*u,-cos(a)*r);
      tint.copy(foot).lerp(peak,.218+.711*u).multiplyScalar(.912+.023*cos(a*83+2.4*u));
      colors.push(tint.r,tint.g,tint.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    s.item(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,depthWrite:false}),0,0,0).renderOrder=-1-j;
  }
}

function banks(s,rng){
  const {mats}=s;
  s.height=walkHeight;
  s.canWalk=(x,z)=>z>bank(x)+.15;
  const dirt=mats.dust.clone();
  dirt.color.setHex(0xfff4db);dirt.bumpScale=.012;
  dirt.vertexColors=true;
  dirt.map=dirt.bumpMap=dirt.map.clone();dirt.map.repeat.set(19,7);
  // Retain the sand microrelief under the sward without turning foliage ochre.
  dirt.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 soil=texture2D(map,vMapUv).rgb;
      vec3 grass=vec3(.62,.64,.49)*(.232+soil.r);
      float meadow=smoothstep(.07,.421,vColor.g-vColor.r+.27*(soil.r-soil.b));
      diffuseColor.rgb*=mix(soil*vec3(.90,1.13,1.42),grass,meadow);`);
  };
  const ground=new T.PlaneGeometry(113,43,231,79).rotateX(-PI/2);
  const p=ground.attributes.position,rgb=[],tint=new T.Color(),ochre=new T.Color(0xdacab8);
  const green=new T.Color(0x719e4b);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),d=p.getZ(i)+19.83,z=d+bank(x);
    const cover=limit((trail(x,z)-.266)*1.076+.351*rng()+.116*sin(x+z),0,1);
    let y=walkHeight(x,z)-max(0,.5-d)*.57;
    if(z>17)y+=(z-17)*(.211+.093*sin(x*.344)+.074*cos(z*.462));
    p.setXYZ(i,x,y+.016*rng()-.009,z);
    tint.copy(ochre).lerp(green,cover);
    if(d<.75)tint.set(d<.25?0x6b6548:0x928759);
    tint.multiplyScalar(.794+.266*rng()+.102*cos(x*.616-z*.39));
    rgb.push(tint.r,tint.g,tint.b);
  }
  ground.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  ground.computeVertexNormals();
  s.item(ground,dirt,0,0,0).castShadow=false;
  const stones=[],grit=[];
  const stoneColors=[0xd8c4a4,0xbdb3a3,0xcdb189,0xb7b3a9,0x9d9f8f];
  for(let i=0;i<1010;i++){
    const x=rng()*61-31,z=bank(x)+rng()*.743-.462;
    const r=.071+rng()**3*.341;
    const stone=[x,.061-rng()*.079,z,r*1.317,r*.756,r,stoneColors[i%5],rng()*6,rng()*.52,rng()*.48];
    if([-10,8.65,18].every(k=>abs(x-k)>.961))stones.push(stone);
  }
  for(let i=0;i<1160;i++){
    const x=rng()*53-26,z=bank(x)+.31+rng()**2*11;
    const r=.023+rng()**4*.062;
    grit.push([x,walkHeight(x,z)-.012,z,r,.016+r*.11,r*.58,stoneColors[i%5],rng()*tau]);
  }
  const g=new T.PlaneGeometry(138,49,146,21).rotateX(-PI/2),pos=g.attributes.position,palette=[];
  const behind=new T.Color(0x3f6d39);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),r=22.27-pos.getZ(i);
    pos.setXYZ(i,x,hillside(x,r)+.169*rng(),bend(x)-r);
    tint.set(r<1.5?0x98794b:0x829340).lerp(behind,limit(.127*r,0,1)).multiplyScalar(.61+.51*rng());
    palette.push(tint.r,tint.g,tint.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(palette,3));g.computeVertexNormals();
  const grassy=mats.plaster.clone();grassy.vertexColors=true;
  s.item(g,grassy,0,0,0).castShadow=false;
  for(let i=0;i<512;i++){
    const x=rng()*104-52,r=rng()*2.42-.78,k=.16+rng()**3*.86;
    stones.push([x,hillside(x,r)-.13,bend(x)-r,k*1.722,k*.783,k,stoneColors[i%5],rng()*tau,rng()*.47,rng()*.38]);
  }
  // Continue the water round each bend on a sloping bank, so the ends of
  // the lake recede behind the trees instead of closing in a straight wall.
  for(const side of [-1,1]){
    const flank=new T.PlaneGeometry(19,65,9,72).rotateX(-PI/2);
    const xyz=flank.attributes.position,colors=[];
    for(let i=0;i<xyz.count;i++){
      const z=xyz.getZ(i)-17,r=xyz.getX(i)+8.396;
      const x=side*(37.1+r+1.452*sin(.218*z+side)+1.334*sin(.51*z));
      const y=min(4,r*.397)*(.847+.303*cos(z*.427))+.156*rng();
      xyz.setXYZ(i,x,y,z);
      tint.set(0x587244).multiplyScalar(.672+.386*rng());colors.push(tint.r,tint.g,tint.b);
    }
    if(side<0){
      const index=flank.index.array;
      for(let i=0;i<index.length;i+=3)[index[i],index[i+1]]=[index[i+1],index[i]];
    }
    flank.setAttribute('color',new T.Float32BufferAttribute(colors,3));flank.computeVertexNormals();
    s.item(flank,grassy,0,0,0).castShadow=false;
    for(let i=0;i<182;i++){
      const z=-37+rng()*39,k=.26+rng()*.756;
      const x=side*(37.232+1.452*sin(.218*z+side)+1.334*sin(.51*z)+rng()*1.93);
      stones.push([x,.241,z,k*.87,k*.638,k*1.131,stoneColors[i%5],i]);
    }
  }
  const worn=new T.IcosahedronGeometry(1),points=worn.attributes.position;
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),z=points.getZ(i);
    points.setY(i,points.getY(i)+.131*sin(7*x+z)-.085*cos(x+9*z));
  }
  const material=mats.stone.clone();material.bumpScale=.013;
  instances(s.root,worn,material,stones,false);
  instances(s.root,new T.OctahedronGeometry(1),material,grit,false);
}

// 北岸高處只畫亭館。以台基、朱柱、柱頭斗栱和伸出的檐口形成陰影，未套用宮闕的等級。
// One mesh carries all tile courses. The UVs follow the rows of tiles to the hip.
function halls(s){
  const {box,rod,mats}=s,positions=[],indices=[],uv=[];
  const map=paint(256,256,c=>{
    for(let i=0;i<8;i++){
      const x=32*i,g=c.createLinearGradient(x,0,x+32,0);
      for(const [n,t] of [[0,'#424853'],[.15,'#b3bcc0'],[.37,'#767c83'],[.45,'#353841'],
        [.52,'#6d7881'],[.86,'#92999d'],[1,'#606775']])g.addColorStop(n,t);
      c.fillStyle=g;c.fillRect(x,0,32,256);
      for(let j=0;j<8;j++){
        const y=j*32;
        c.fillStyle='#2026339c';c.fillRect(x,y,32,2);
        c.fillStyle='#ffffff37';c.fillRect(x,y-2,32,2);
      }
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
  const beam=0xc74427,seal=0x3b7870,ink=0x393035,cap=0x374455;
  const roof=(x,z,w,d,y,rise)=>{
    for(const end of [0,1])for(const side of [-1,1]){
      const l=end?d:w,run=end?w:d;
      const nx=end?8:16,ny=6;
      const edge=[];
      for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
        const u=j/ny,a=i/nx-.5,r=side*(run*.5-d*.5*u),v=(l-d*u)*a;
        const h=rise*u**1.42+.263*(1-u)*(2*a)**6;
        const p=[x+(end?r:v),y+h,z+(end?v:r)];
        const n=positions.length/3,stride=nx+1;
        positions.push(...p);uv.push(v*.625,u*d*.31);
        if(i&&j)indices.push(n-stride-1,n-stride,n-1,n-1,n-stride,n);
        if(!j){
          if(i)rod(edge[i-1],p,.12,cap,s.plain);
          edge.push(p);
        }
        if(!end&&j&&(i===0||i===nx)){
          rod(edge[i],p,.13,cap,s.plain);edge[i]=p;
        }
      }
    }
    box(x,y+rise+.107,z,w-d+.371,.321,.38,cap,s.plain);
  };
  function hall(x,z,y,width,depth,height,count){
    const large=count===5,d=depth*.5,w=width*.5,start=y-.26,top=y+height,unit=width/count;
    box(x,start-2.12,z,width+2.24,4.52,depth+2.63,0xba9874,mats.plaster);
    box(x,start+.12,z,width+2.69,.261,depth+2.954,0xe4d6bb,mats.plaster);
    box(x,y+height*.46,z-.49,width-.76,height*.92,depth-1.48,0x2d1a17,s.plain);
    for(let i=0;i<count;i++){
      const dx=x-w+unit*(i+.5);
      box(dx,y+height*.436,z+d-1.02,unit-.401,height*.83,.211,i%2===1?0xba764c:0x471e1c,s.plain);
      for(let j=-3;j<=3;j++)box(dx+j*unit*.11,y+height*.436,z+d-.873,.081,height*.83,.083,0x9c442b,s.plain);
      for(const h of [.18,.69])box(dx,y+height*h,z+d-.881,unit-.24,.139,.113,ink,s.plain);
      if(i!==Math.floor(count/2)){
        for(let j=0;j<4;j++)box(dx+(j-1.5)*unit*.22,y+.47,z+d+.86,.086,.91,.088,beam,s.plain);
        for(const h of [.22,.85])box(dx,y+h,z+d+.86,unit+.014,.067,.134,beam,s.plain);
      }
    }
    for(const side of [-1,1]){
      const front=z+side*d;
      for(let i=0;i<=count;i++){
        const col=x-w+unit*i;
        rod([col,y,front],[col,top-.617,front],large?.237:.186,beam,s.plain);
        box(col,y+.129,front,.694,.263,.681,0xdcc59d,mats.plaster);
        box(col,top-1.16,front,.636,.392,.633,0x972f22,s.plain);
        for(let j=0;j<2;j++){
          const u=front+side*(.36+j*.485),v=top-.883+.309*j;
          box(col,v,front+side*.485,.356,.261,1.81+j*.74,seal,s.plain);
          box(col,v+.072,u,1.037+j*.911,.177,.32,beam,s.plain);
          for(const k of [-1,1])box(col+k*(.421+j*.424),v+.204,u,.297,.167,.326,0xc17c4a,s.plain);
        }
      }
      box(x,top-1.222,front,width+.19,.295,.396,beam,s.plain);
      box(x,top-.517,front+side*1.109,width+1.03,.223,.527,seal,s.plain);
      box(x,top-.229,front+side*1.616,width+3.53,.332,.918,ink,s.plain);
      box(x,top-.247,front+side*2.067,width+3.523,.136,.081,beam,s.plain);
    }
    for(let j=0;j<18;j++)box(x,y-.132-j*.173,z+d+1.612+j*.267,unit+.35,.205,.477,0xdac7a5,mats.plaster);
    roof(x,z,width+4.851,depth+4.85,top,large?3.68:2.523);
  }
  hall(3,-49,5.34,19.61,8.71,5.014,5);
  hall(24.63,-39,2.43,9.28,4.76,3.78,3);
  hall(-23.54,-47,3.19,11.74,5.4,4.33,3);
  const tiles=new T.BufferGeometry();
  tiles.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  tiles.setAttribute('uv',new T.Float32BufferAttribute(uv,2));tiles.setIndex(indices);tiles.computeVertexNormals();
  s.item(tiles,new T.MeshLambertMaterial({map,side:T.DoubleSide,color:0x8498b0}),0,0,0).castShadow=false;
  for(const z of [-61,24]){
    box(0,2.24,z,132,3.66,.66,0xe7c69a,mats.plaster);
    box(0,4.144,z,132,.237,.97,0x46545c,mats.tile);
    for(let j=-15;j<=15;j++)box(j*4.26,2.21,z,.42,4.03,.774,0xac865e,mats.plaster);
  }
}


function willowGrove(s,rng){
  const trunks=[],fronds=[],sprays=[],forest=[];
  const spray=paint(512,512,c=>{
    // The spaces between terminal shoots keep the canopy translucent against sky.
    function sprig(x,y,a,l,n){
      const u=x+l*cos(a),v=y+l*sin(a);
      c.strokeStyle='#664c34';c.lineWidth=.67+n*.95;
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
      if(n){
        for(const k of [-1,0,1])sprig(u,v,a+k*(.45+rng()*.68),l*(.473+rng()*.283),n-1);
      }else{
        for(let k=0;k<16;k++){
          const i=rng(),u=x+l*cos(a)*i+rng()*25-12,v=y+l*sin(a)*i+rng()*25-12;
          c.fillStyle=['#e9deb3','#afbd78','#fff3ba','#869557','#bdc47e'][k%5];
          c.beginPath();c.ellipse(u,v,2.43+rng()*2,5+rng()*8,a+rng()*1.9-.94,0,tau);c.fill();
        }
      }
    }
    for(let i=0;i<6;i++)sprig(256,266,i*tau/6,45+36*rng(),3);
  });
  const willow=paint(256,768,c=>{
    for(let i=0;i<6;i++){
      const x=24+rng()*207,h=386+rng()*342,theta=rng()*6;
      c.beginPath();c.moveTo(x,0);
      for(let j=0;j<h;j+=3)c.lineTo(x+9*sin(j*.016+theta),j);
      c.strokeStyle='#8f7e47';c.lineWidth=1.27;c.stroke();
      for(let j=0;j<h;j+=9+rng()*9){
        const d=rng()<.5?-1:1;
        c.fillStyle=['#c4c566','#91b45e','#ead656','#bed57f'][Math.floor(rng()*4)];
        c.beginPath();c.ellipse(x+9*sin(j*.016+theta)+d*5,j+13,1.62+rng(),14+rng()*9,-d*(.17+rng()*.42),0,tau);c.fill();
      }
    }
  });
  const barkMap=paint(384,512,c=>{
    c.fillStyle='#927e64';c.fillRect(0,0,384,512);
    c.lineCap='round';
    for(let i=0;i<3500;i++){
      const x=rng()*384,y=rng()*608-86,k=1+3*rng(),b=12+rng()*66;
      const mid=x+3*sin(.105*x+.046*y);
      c.strokeStyle=['#56412e9c','#c3a3818e','#392b24b2','#84644296','#40302061'][i%5];
      c.lineWidth=k;
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(mid,y+b*.412,x+3.4*sin(y*.11),y+b);c.stroke();
    }
  });
  const bark=new T.MeshStandardMaterial({map:barkMap,bumpMap:barkMap,bumpScale:.017,roughness:.968});
  const branch=(x,y,z,a,b,c,r)=>{
    const dx=a-x,dy=b-y,dz=c-z;
    trunks.push([(x+a)/2,(y+b)/2,(z+c)/2,r,hypot(dx,dy,dz)+.054,r,0xe1dcd3,Math.atan2(dx,dz),Math.atan2(hypot(dx,dz),dy)]);
  };
  const grove=[[-17.7,3.4,7.32],[-11.09,2.63,6.9],[-4.61,.483,6.48],[6.313,5.831,7.72],
    [13.1,2.738,5.6],[20.2,.891,7.34],[-18.17,11.4,8.32],[3.63,13.16,7.82],[17.7,12.39,8.25]];
  const boles=[],leafDrift=[];
  const cylinder=new T.CylinderGeometry(.206,.361,1,21,14,true),p=cylinder.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=p.getY(i)+.5,a=Math.atan2(p.getX(i),p.getZ(i));
    const r=1+.053*cos(a*5+3*u)+.061*sin(8*a+u*3)+(.52+.49*sin(7*a))*Math.exp(-u*13);
    p.setXYZ(i,p.getX(i)*r-.147*sin(tau*u),u,p.getZ(i)*r+.098*sin(8*u));
  }
  cylinder.computeVertexNormals();
  for(const [x,z,h] of grove){
    const y=walkHeight(x,z);
    s.solid(x,z,.69,.79,6,'tree');
    boles.push([x,y-.11,z,1,h*.565,1,0xf6eddb,x]);
    for(let j=0;j<8;j++){
      const a=tau*j/8+z;
      const x0=x+(.438+.137*cos(a*5))*sin(a),z0=z+(.456+.087*cos(a*3))*cos(a);
      branch(x,y+.3,z,x0,y+.056,z0,.143);
      branch(x0,y+.056,z0,x+.89*sin(a+.14),y-.117,z+.89*cos(a+.14),.079);
      const d=h*(.174+rng()*.203),u=x+d*sin(a),v=y+h*(.618+rng()*.239),w=z+d*cos(a);
      const rise=y+h*(.40+rng()*.118);
      const q=x+.6*sin(a+.21),r=z+.6*cos(a+.21),b0=rise+.54;
      branch(x+.065*cos(x),rise,z+.076*sin(x),q,b0,r,.174);
      branch(q,b0,r,u,v,w,.117);
      for(let k=0;k<4;k++){
        const b=a+rng()*2-1,e=.79+rng()*.96,l=u+e*sin(b),m=v+.32+rng()*1.02,n=w+e*cos(b);
        branch(u,v,w,l,m,n,.056);
        const tint=[0x8b9741,0x788f49,0x819041,0x96ac4f][k];
        for(let j=0;j<4;j++)sprays.push([l+rng()-.5,m+.19*rng(),n+rng()-.5,2.43,2.131,1,tint,a+j*1.605,rng()*1.87-1,rng()]);
        const length=min(2.41+rng()*2.21,m-1.74);
        for(let j=0;j<2;j++)fronds.push([l,m-length*.476,n,.97+rng()*.71,length,1,0xd6d475,a+1.57*j,.11*sin(a),.132*cos(a)]);
      }
    }
    for(let k=0;k<93;k++){
      const a=rng()*tau,d=rng()**.76*3.01,dx=x+d*cos(a),dz=z+d*sin(a);
      const floating=dz<bank(dx)-.04;
      const t=.043+rng()*.062;
      leafDrift.push([dx,floating?.006:walkHeight(dx,dz)+.009,dz,.008+rng()*.019,1,t,
        [0xd49e3f,0xbb9144,0xdab862,0xabb449][k%4],a+rng(),.056]);
    }
  }
  const canopy=new T.MeshLambertMaterial({map:spray,alphaTest:.459,side:T.DoubleSide,emissive:0x101403});
  const leaves=new T.MeshLambertMaterial({map:willow,alphaTest:.306,side:T.DoubleSide,emissive:0x1a1905});
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.wind=s.wind;
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed=position; transformed.x+=pow(1.-uv.y,2.)*.198*sin(wind*1.47+instanceMatrix[3].x*.83+.5*instanceMatrix[3].z+(1.-uv.y)*3.4);');
  };
  instances(s.root,cylinder,bark,boles);
  instances(s.root,new T.CylinderGeometry(.57,1,1,8,1,true),bark,trunks);
  instances(s.root,new T.CircleGeometry(.58,10).rotateX(-PI/2),s.plain,leafDrift,false);
  instances(s.root,new T.PlaneGeometry(),canopy,sprays,!s.small);
  instances(s.root,new T.PlaneGeometry(1,1,1,3),leaves,fronds,false);
  const palette=[0x59743f,0x64853a,0x91a248,0xb28c35,0x485f46,0x6a813c];
  function shrub(x,y,z,w,h,tint){
    for(let j=0;j<3;j++)forest.push([x,y+.453*h,z,w,h,1,tint,j*1.095,rng()*.533-.29,rng()-.5]);
  }
  for(let i=0;i<(s.small?211:316);i++){
    const x=rng()*133-66,r=5+rng()*39,z=i%2?18.6+rng()*14:bend(x)-r;
    if(z<0&&r<24&&[[-23.54,7.8],[3,12.6],[24.63,6.3]].some(([k,w])=>abs(x-k)<w))continue;
    const h=3.61+rng()**1.3*10.121,y=z<0?hillside(x,r)-.373:0;
    const tint=palette[i%6];
    for(let j=0;j<(s.small?3:4);j++)shrub(x+sin(j*2.47)*h*.14,y+h*(.16+rng()*.19),z+cos(j*2.47)*h*.14,
      h*(.61+rng()*.32),h*.683,tint);
    s.rod([x,y-.31,z],[x,y+h*.624,z],.139,0xc2a96c,bark);
  }
  for(let i=0;i<253;i++){
    const x=rng()*93-46,r=1.41+rng()*5.52;
    if(abs(x-3)<2.26||abs(x-24.63)<1.71||abs(x+23.54)<2.31)continue;
    shrub(x,hillside(x,r)-.53,bend(x)-r,1.46+rng()*4.68,.36+rng()**3*2.71,palette[i%6]);
  }
  for(const side of [-1,1])for(let i=0;i<63;i++){
    const x=(41+rng()*9)*side,z=18-rng()*59,h=3.2+rng()*6.97,tint=palette[i%6];
    s.rod([x,0,z],[x,h*.81,z],.176,0xc3ae96,bark);
    shrub(x-4.47*side,.62,z,5.78,3.79,tint);
    shrub(x,.94,z,h*1.08,h,tint);
  }
  instances(s.root,new T.PlaneGeometry(),canopy,forest,false);
}

// Tapered blades and seed heads, cut from one original atlas. The lower
// end of each patch stays planted while the tops move with the willows.
function verge(s,rng){
  const patches=[];
  const map=paint(384,256,c=>{
    for(let k=0;k<164;k++){
      const x=76+rng()*232,dx=rng()*119-59,h=83+rng()**1.36*151;
      const g=c.createLinearGradient(x,256,x,256-h);
      g.addColorStop(0,'#76804d');g.addColorStop(.36,'#b3ba72');
      g.addColorStop(1,k%4?'#c8d78e':'#fbdb85');
      c.fillStyle=g;c.beginPath();c.moveTo(x,256);
      c.quadraticCurveTo(x+5,256-.64*h,x+dx,256-h);
      c.quadraticCurveTo(x+8,256-.62*h,x+3.6,256);c.fill();
      if(k%22===0){
        c.fillStyle='#efcd83';
        c.beginPath();c.ellipse(x+dx,256-h,2.45,8.1,dx*.011,0,tau);c.fill();
      }
    }
  });
  function patch(x,y,z,w,h,n){
    const tint=[0xb7be74,0xcac740,0xa7be5a,0xe8bc72,0x9aa957][n%5];
    for(let j=0;j<2;j++)patches.push([x,y+h*.377,z,w,h,1,tint,n+j*1.406,rng()*.264]);
  }
  // Break the path edge into tufts of individual blades with dark bases,
  // coarser foliage being reserved for the inaccessible far shore.
  const blades=[],tri=[],colors=[];
  const count=s.small?5:9;
  for(let j=0;j<count;j++){
    const a=j*2.407,r=.203*Math.sqrt(j/count),x=sin(a)*r,z=cos(a)*r;
    const w=.022+rng()*.018,h=.63+rng()*.369;
    tri.push(x-w*cos(a),0,z+w*sin(a),x+w*cos(a),0,z-w*sin(a),x+.121*sin(a),h,z+.151*cos(a));
    colors.push(.36,.37,.22,.37,.38,.26,1,.976,.763);
  }
  const tuft=new T.BufferGeometry();
  tuft.setAttribute('position',new T.Float32BufferAttribute(tri,3));
  tuft.setAttribute('color',new T.Float32BufferAttribute(colors,3));tuft.computeVertexNormals();
  for(let i=0;i<(s.small?3120:5480);i++){
    const x=rng()*58-29,z=bank(x)+.617+16*rng();
    const cover=trail(x,z);
    if(cover<.58||abs(x+1.8)<1.6&&abs(z-7.18)<1.088||
      z<bank(x)+1.58&&[-10,8.65,18].some(u=>abs(u-x)<1.36))continue;
    const h=min(.393,.082+cover*.172)*(.62+rng()*.646),r=h*1.976;
    blades.push([x,walkHeight(x,z)-.021,z,r,h,r,[0xa6b65f,0x979e3e,0xa8b863,0xd7b75b,0x8aa859][i%5],rng()*tau]);
  }
  const turf=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,emissive:0x0a0f02});
  turf.onBeforeCompile=shader=>{
    shader.uniforms.wind=s.wind;
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed=position; transformed.x+=position.y*.079*sin(2.71*wind+dot(instanceMatrix[3].xz,vec2(1.113,.66)));');
  };
  instances(s.root,tuft,turf,blades,false);
  for(let i=0;i<530;i++){
    const x=rng()*69-34,r=.145+3*rng();
    patch(x,hillside(x,r)-.163,bend(x)-r,1.89+rng()*.884,.642+rng()**1.824*1.116,i);
  }
  const meadow=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.427,emissive:0x101007});
  meadow.onBeforeCompile=shader=>{
    shader.uniforms.wind=s.wind;
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed=position; transformed.x+=uv.y*.058*sin(2.71*wind+dot(instanceMatrix[3].xz,vec2(1.113,.66)));');
  };
  instances(s.root,new T.PlaneGeometry(),meadow,patches,false);
}

function wetland(s,rng){
  const grass=[],cattails=[],stems=[],pads=[],petals=[],seeds=[];
  const blade=new T.PlaneGeometry(1,1,1,s.small?2:3),pa=blade.attributes.position;
  for(let i=0;i<pa.count;i++){
    const u=pa.getY(i)+.5;
    pa.setXYZ(i,pa.getX(i)*(1-u**2),u,u*u*.376);
  }
  blade.computeVertexNormals();
  for(let i=0;i<560;i++){
    const x=rng()*58-29,d=i<285?rng()*1.29-.88:.93+rng()*14;
    if(d>1&&(abs(d-3)<1.63||abs(bank(x)+d-8.75)<1.412||abs(x+8)<1.712||abs(x-8.92)<1.62))continue;
    if(d<1.58&&[-10,8.65,18].some(u=>abs(u-x)<1.29))continue;
    const z=bank(x)+d,y=d<.6?-.108:walkHeight(x,z)-.038,h=d<.6?.36+.8*rng():.115+.378*rng();
    for(let k=0;k<19;k++){
      const a=k*2.4,l=h*(.59+rng()*.67);
      const clump=[x+.159*sin(a),y,z+.151*cos(a),.024+rng()*.044,l,l,
        [0x789340,0x99aa4b,0x83923f,0xb8b54b,0x526c32][k%5],a,.63*rng()];
      if(!s.small||k%3)grass.push(clump);
    }
    if(d<.6){
      stems.push([x,y+h*.5,z,.01,h,.01,0x6c7e33]);
      cattails.push([x,y+h,z,.024,.209,.024,0x99552c]);
    }else if(i%3===0){
      for(let j=0;j<5;j++){
        const xx=x+rng()*.41,zz=z+.35*rng(),height=h*(1.04+.43*rng());
        stems.push([xx,y+height*.5,zz,.005,height,.005,0x587431]);
        seeds.push([xx,y+height,zz,.026,.018,.024,i%2?0xfad18d:0xefe8d5]);
      }
    }
  }
  const lily=new T.CircleGeometry(1,36,.108,6.07).rotateX(-PI/2),lp=lily.attributes.position;
  for(let i=1;i<lp.count;i++)lp.setY(i,.113+.031*sin(i*2.368)+.054*cos(i*.83));
  lily.computeVertexNormals();
  const veins=paint(256,256,c=>{
    c.fillStyle='#ccd680';c.fillRect(0,0,256,256);
    c.strokeStyle='#627d43';c.lineWidth=.822;
    for(let i=0;i<55;i++){
      const a=i*tau/55;
      c.beginPath();c.moveTo(128,128);c.quadraticCurveTo(128+61*sin(a+.09),128+61*cos(a+.09),128+131*sin(a),128+131*cos(a));c.stroke();
    }
  });
  for(let i=0;i<45;i++){
    const x=rng()*57-28,z=bank(x)-1.36-rng()**2*7;
    if(x>6&&x<20&&z> -3||abs(x+16.28)<3.65&&z>-2.79)continue;
    for(let j=0;j<15;j++){
      const xx=x+rng()*2.32-1.16,zz=z+rng()*1.73-.92;
      const h=.018+rng()**4*.53,d=.102+rng()*.21;
      pads.push([xx,h,zz,d,d,d,i%4?0x74a87d:0xbaba72,rng()*6,.19*sin(j),.113*cos(j)]);
      if(h>.04)stems.push([xx,h*.46,zz,.008,h*1.13,.008,0x637c37]);
    }
    if(i%2===0){
      const h=.274+rng()*.429;
      stems.push([x,h*.5,z,.01,h,.01,0x527338]);
      seeds.push([x,h+.034,z,.052,.042,.052,0xefaa31]);
      for(let j=0;j<21;j++){
        const a=tau*j/8+j*.051,r=.032+.00426*j;
        petals.push([x+sin(a)*r,h+.076-.0026*j,z+cos(a)*r,.047,.109,.017,j<10?0xfff0dc:0xffbbc7,a,.422+j*.048]);
      }
    }
  }
  const lambert=new T.MeshLambertMaterial({side:T.DoubleSide,emissive:0x0e1103});
  // Keep moving foliage anchored without extra per-frame JS work.
  const vein=[],color=new T.Color();
  for(let i=0;i<pa.count;i++){
    color.set(0x5c6936).lerp(new T.Color(0xffefbd),pa.getY(i)**.66);
    vein.push(color.r,color.g,color.b);
  }
  blade.setAttribute('color',new T.Float32BufferAttribute(vein,3));
  const reeds=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,emissive:0x101105});
  reeds.onBeforeCompile=shader=>{
    shader.uniforms.wind=s.wind;
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      'vec3 transformed=position; transformed.z+=uv.y*uv.y*.076*sin(wind*2.134+instanceMatrix[3].x*1.43+instanceMatrix[3].z);');
  };
  instances(s.root,blade,reeds,grass,false);
  instances(s.root,new T.CylinderGeometry(1,1,1,5,1,true),lambert,stems,false);
  instances(s.root,new T.CylinderGeometry(.97,1,1,6),lambert,cattails,false);
  instances(s.root,lily,new T.MeshLambertMaterial({map:veins,side:T.DoubleSide,emissive:0x09120a}),pads,false);
  // Curved, slightly cupped tepals with a pink tip. Reuse one surface for
  // every bloom and vary the opening angle from the centre outwards.
  const petal=new T.PlaneGeometry(1,2,3,5),pos=petal.attributes.position,colors=[];
  for(let i=0;i<pos.count;i++){
    const u=pos.getY(i)*.5+.5,v=pos.getX(i)*2;
    pos.setXYZ(i,v*(.057+.972*sin(PI*u)**.649),2*u-1,.736*v*v+1.07*u*u);
    const tint=new T.Color(0xffedbf).lerp(new T.Color(0xff91a3),u**2);
    colors.push(tint.r,tint.g,tint.b);
  }
  petal.setAttribute('color',new T.Float32BufferAttribute(colors,3));petal.computeVertexNormals();
  instances(s.root,petal,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,emissive:0x32130f}),petals,false);
  instances(s.root,new T.IcosahedronGeometry(1),s.plain,seeds,false);
}

function birds(s){
  const {group,oval,rod,plain,ticks}=s;
  const feather=new T.MeshLambertMaterial({side:T.DoubleSide,color:0xece8d8});
  function wing(side,end){
    const g=new T.PlaneGeometry(1,1,13,4);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)+.5,v=p.getY(i)+.5;
      const breadth=end?.33*(1-u**2)*(.85+.14*cos(u*39)):.284+.044*u;
      p.setXYZ(i,(v-.48)*breadth-(end?.18*u*u:0),.056*sin(PI*u)+.047*sin(PI*v),side*u*(end?.54:.37));
    }
    g.computeVertexNormals();return g;
  }
  const pairs=[[-1,wing(-1,false),wing(-1,true)],[1,wing(1,false),wing(1,true)]];
  for(let i=0;i<5;i++){
    const bird=group(0,3,-17);
    bird.scale.setScalar(.76+i*.053);
    oval(0,0,0,.269,.091,.103,0xece9dd,plain,bird);
    oval(.188,.019,0,.112,.073,.067,0xece9dd,plain,bird);
    rod([.139,.036,0],[.209,.142,0],.036,0xe6e4db,plain,bird);
    rod([.202,.142,0],[.302,.136,0],.032,0xeff0e5,plain,bird);
    oval(.317,.143,0,.077,.048,.047,0xfaedcc,plain,bird);
    rod([.381,.14,0],[.492,.123,0],.014,0xab732b,plain,bird);
    for(const [sign,inner,outer] of pairs){
      rod([-.174,-.029,sign*.021],[-.463,-.062,sign*.025],.007,0x362f28,plain,bird);
      const shoulder=group(.027,.012,sign*.022,bird);
      const joint=group(0,0,.37*sign,shoulder);
      s.item(inner,feather,0,0,0,shoulder);s.item(outer,feather,0,0,0,joint);
      ticks.push(t=>{
        const wave=t*(4.69+i*.163)+i;
        const fold=.39+.61*(.5+.5*sin(t*1.23+i));
        shoulder.rotation.x=-sign*(.213+.52*sin(wave)*fold);
        joint.rotation.x=sign*(.29+.48*sin(wave-1.14)*fold);
      });
    }
    ticks.push(t=>{
      const a=t*.157+i*.077;
      bird.position.set(30*sin(a),3.65+i*.573+.751*sin(t*.517+i),-19+(8.8+.756*i)*cos(a));
      bird.rotation.y=Math.atan2((8.8+.756*i)*sin(a),30*cos(a));bird.rotation.x=.189*cos(a);
    });
  }
  const ring=new T.RingGeometry(.981,1,33).rotateX(-PI/2);
  const waterline=new T.MeshBasicMaterial({color:0xffefc6,transparent:true,opacity:.257,depthWrite:false});
  for(let i=0;i<5;i++){
    const duck=group(0,0,-6);
    duck.scale.setScalar(.93-.075*i);
    oval(0,.065,0,.258,.124,.141,0x7c6144,plain,duck);
    for(let j=0;j<2;j++)oval(-.056,.113,j?.091:-.091,.191,.074,.057,j===i%2?0x816244:0x93715d,plain,duck);
    oval(.137,.147,0,.085,.111,.084,0xdcc491,plain,duck);
    oval(.174,.224,0,.093,.084,.085,i%2?0x73553a:0x174e4b,plain,duck);
    oval(.274,.202,0,.075,.021,.041,0xd89b3c,plain,duck);
    for(const d of [-1,1])oval(.203,.241,.076*d,.011,.011,.009,0x160f0d,plain,duck);
    const ripples=[];
    for(let j=0;j<3;j++)ripples.push(s.item(ring,waterline,0,.004,0,duck));
    ticks.push(t=>{
      const a=t*.118+i*.227;
      duck.position.set(-5.37+5.4*sin(a)-.636*i,.017+.007*sin(3*t+i),-6.1+1.41*cos(a)-i*.377);
      duck.rotation.y=Math.atan2(1.41*sin(a),5.4*cos(a));
      ripples.forEach((ring,j)=>{
        const k=(t*.41+j/3)%1;
        ring.scale.set(.29+k*.43,1,.19+k*.33);ring.position.x=-.071-k*.37;
      });
    });
  }
}

function shelter(s){
  const {box,rod,mats,plain,group,metal}=s;
  const table=group(-1.8,walkHeight(-1.8,7.18),7.18);
  const board=(x,y,z,w,h,d,c=cedar,ry=0)=>box(x,y,z,w,h,d,c,mats.wood,ry,0,0,table);
  const beam=(a,b,r,c)=>rod(a,b,r,c,mats.wood,table);
  for(const sign of [-1,1]){
    for(const side of [-1,1]){
      board(sign*.726,.348,side*.295,.068,.69,.072,umber);
      board(sign*.726,.128,side*.295,.087,.091,.091);
      const x=sign*2.109,z=side*1.411;
      beam([x,-.04,z],[x,2.554,z],.082,umber);
      s.solid(x-1.8,z+7.18,.16,.16,2.7);
      for(let k=0;k<5;k++)beam([x,2.361+k*.021,z],[x,2.377+k*.021,z],.084,0xdeb774);
      beam([x,1.768,z],[sign*1.481,2.45,z],.054,cedar);
    }
    board(sign*.726,.23,0,.043,.062,.6);
    board(0,.552,.31*sign,1.46,.164,.047,0x965236);
    beam([2.291,2.498,1.411*sign],[-2.291,2.498,1.411*sign],.074,umber);
    beam([2.11*sign,2.442,-1.62],[2.11*sign,2.442,1.62],.063,cedar);
    beam([2.11*sign,2.394,0],[2.11*sign,3.138,0],.053,cedar);
  }
  beam([2.376,3.122,0],[-2.376,3.122,0],.069,cedar);
  board(0,.674,0,1.733,.096,.761);
  s.solid(-1.8,7.18,1.714,.743,1.05);
  const textile=mats.cloth.clone();textile.side=T.DoubleSide;
  textile.color.setHex(0xfad9a4);textile.emissive.setHex(0x362310);
  const g=new T.PlaneGeometry(4.94,3.9,56,32).rotateX(-PI/2);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    // Keep the cloth above the ridge and crossbars, then gather it into the hem.
    const drop=T.MathUtils.smoothstep(abs(z),1.49,1.95);
    const roof=3.28-.608*min(1,abs(z)/1.44)-.043*cos(x*.74)+.018*cos(11*x)*abs(z);
    p.setY(i,roof+drop*(2.062+.061*cos(11*x)-.156*cos(x*.74)-roof));
  }
  g.computeVertexNormals();s.item(g,textile,0,0,0,table);
  const linen=textile.clone();linen.color.setHex(0x8b3232);
  for(const sign of [-1,1]){
    const edge=new T.PlaneGeometry(4.94,.112,56,1),a=edge.attributes.position;
    for(let i=0;i<a.count;i++){
      const x=a.getX(i);
      a.setY(i,a.getY(i)+2.062+.061*cos(11*x)-.156*cos(x*.74));
    }
    s.item(edge,linen,0,0,sign*1.949,table);
  }
  const wound=paint(256,256,c=>{
    c.fillStyle='#c2ab8b';c.fillRect(0,0,256,256);
    for(let j=0;j<58;j++){
      c.strokeStyle=j%2?'#fff9ed':'#80664d';
      c.lineWidth=1.23;c.beginPath();c.moveTo(0,j*4.44);
      c.quadraticCurveTo(125,5*sin(j*.87)+j*4.44,256,j*4.44);c.stroke();
    }
  });
  const spool=new T.MeshStandardMaterial({map:wound,bumpMap:wound,bumpScale:.0016,roughness:.596});
  for(const k of [-1,1]){
    for(let i=0;i<2;i++){
      const x=k*(.565+i*.126);
      rod([x,.727,-.173],[x,.858,-.173],.048,k===1?0xe94327:0xf2b652,spool,table);
      for(const h of [.726,.854])rod([x,h,-.173],[x,h+.012,-.173],.061,0xffca7b,mats.wood,table);
      rod([x,.861,-.173],[x,.876,-.173],.015,0xce8c49,plain,table);
    }
  }
  for(let i=0;i<13;i++){
    const x=-.756+.017*i;
    beam([x,.734,.115],[x+.027,.739,.314],.007,0xe1c48c);
  }
  for(const z of [.143,.272])rod([-.761,.739,z],[-.526,.748,z],.005,lacquer,plain,table);
  const pattern=paint(640,448,c=>{
    c.fillStyle='#f6d397';c.fillRect(0,0,640,448);
    for(let j=0;j<448;j+=3){
      c.fillStyle=j%2?'#6e31161c':'#ffedd437';c.fillRect(0,j,640,1);c.fillRect(j*1.5,0,1,448);
    }
    c.strokeStyle='#91372d';c.lineWidth=3;
    for(const d of [11,22,48,58])c.strokeRect(d,d,640-d*2,448-2*d);
    for(let i=0;i<24;i++){
      for(const y of [35,413]){
        c.beginPath();c.arc(44+24*i,y,i%2?5:7,0,tau);c.stroke();
      }
      for(const side of [-1,1]){
        const x=side<0?35:605;
        c.beginPath();c.ellipse(x,69+i*13,7,2,side*(i%2?.74:-.74),0,tau);c.fillStyle='#8e492e';c.fill();
      }
    }
    for(const k of [-1,1]){
      const x=320+138*k;
      c.strokeStyle=k===1?'#962d1f':'#ae722a';c.lineWidth=6;
      c.beginPath();c.moveTo(320,223);
      c.bezierCurveTo(x,58,x+124*k,136,x,262);
      c.bezierCurveTo(x-34*k,321,x-84*k,306,320,223);c.stroke();
      c.beginPath();c.moveTo(x-14*k,276);c.quadraticCurveTo(x,403,320+245*k,342);c.stroke();
    }
  });
  const swatch=new T.MeshStandardMaterial({map:pattern,bumpMap:mats.cloth.bumpMap,bumpScale:.002,roughness:.694});
  s.item(new T.PlaneGeometry(.837,.565).rotateX(-PI/2),swatch,0,.725,0,table);
  for(const k of [-1,1])for(let j=0;j<12;j++){
    const a=j/12,b=a+1/12;
    const tip=u=>[(.561-.174*u+.025*sin(u*9))*k,.728+.046*(1-u)**3,-.125+.242*u];
    rod(tip(a),tip(b),.0023,k===1?lacquer:gold,plain,table);
  }
  beam([.484,.738,.087],[.752,.748,.237],.01,0xb4844d);
  rod([.749,.747,.236],[.817,.75,.269],.009,0xb1a692,metal,table);
  return table.position.y+.712;
}

function vessels(s){
  const {group,rod,box,oval,mats,plain,loop}=s;
  const grain=paint(256,256,c=>{
    c.fillStyle='#dfbb86';c.fillRect(0,0,256,256);
    c.translate(256,0);c.rotate(PI/2);
    for(let j=0;j<56;j++){
      const y=j*5;
      c.strokeStyle=j%3?'#673e2161':'#fff0c654';c.lineWidth=1.768;
      c.beginPath();c.moveTo(0,y);c.quadraticCurveTo(148,y+sin(j*.47)*13,256,y);c.stroke();
    }
  });
  const woodgrain=new T.MeshStandardMaterial({map:grain,bumpMap:grain,bumpScale:.0046,roughness:.868});
  const wood=(a,b,r,c,g)=>rod(a,b,r,c,woodgrain,g);
  const stake=(x,z,top)=>{
    wood([x,-.194,z],[x,top,z],.081,0x846047);
    for(let j=0;j<5;j++)loop(x,top-.16+.023*j,z,.084,.013,j%2?0xba8b4f:0xe2b571);
    oval(x,top+.003,z,.081,.007,.081,0xb78856,woodgrain);
    const topKnot=[x-.02,top-.137,z+.085],mid=[x-.061,top-.197,z+.084];
    rod(topKnot,mid,.013,0xb18248,plain);
    rod(mid,[x-.052,top-.264,z+.09],.011,0xd9a35c,plain);
    for(let j=-2;j<=2;j++)rod([x-.052,top-.262,z+.09],[x-.046+j*.009,top-.326+.01*cos(j*5),z+.108],
      .0032,0xd0ab71,plain);
    wood([x,-.08,z],[x,.058,z],.082,0x532a17);
  };
  for(const [x,z,h] of [[8.102,.481,.687],[9.23,.63,.845],[18.68,.002,.686]])stake(x,z,h);
  // The tied punt is a full hull of transverse ribs and longitudinal strakes.
  const punt=group(-16.28,.205,-.93);
  punt.rotation.y=.554;
  for(let i=0;i<=16;i++){
    const x=(i-8)*.317,span=.835-.697*(x/2.536)**4,y=.105+.214*(x/2.536)**4;
    box(x,y-.195,0,.318,.061,span*1.62,0xb58a60,mats.wood,0,0,0,punt);
    for(const side of [-1,1]){
      wood([x,y-.201,side*span*.781],[x,y+.239,side*span],.035,umber,punt);
      if(!i)continue;
      const before=x-.317,w=.835-.697*(before/2.536)**4,prev=.105+.214*(before/2.536)**4;
      for(let k=0;k<6;k++){
        const a=.781+k*.045,b=k*.082-.176;
        wood([x,y+b,side*span*a],[before,prev+b,side*w*a],.052,k===5?0xb08455:0x825131,punt);
      }
    }
  }
  for(const x of [-1.56,-.624,.862,1.621])box(x,.231,0,.317,.05,1.49-.25*abs(x/1.61),0xb58d6c,mats.wood,0,0,0,punt);
  wood([-1.78,.278,-.453],[1.844,.276,.489],.038,0xae895f,punt);
  const strand=paint(96,256,c=>{
    c.fillStyle='#ffe9b7';c.fillRect(0,0,96,256);
    for(let i=0;i<62;i++){
      c.fillStyle=i%3?'#ac672458':'#7b572f85';
      c.fillRect(i*1.57,0,1.11,256);
    }
    c.fillStyle='#71421772';c.fillRect(0,8,96,8);c.fillRect(0,250,96,3);
  });
  const reed=new T.MeshStandardMaterial({map:strand,bumpMap:strand,bumpScale:.0019,roughness:.744});
  function grassBoat(x,y,z,second){
    const g=group(x,y,z),mast=group(0,0,0,g);
    for(let j=-4;j<=4;j++)for(let k=-5;k<5;k++){
      const tip=i=>[i*.048,.034+.091*(i/5)**4+.032*(j/4)**2,.026*j*(1-.833*(i/5)**4)];
      rod(tip(k),tip(k+1),.0156,j%2?0xe3a951:0xffde8b,reed,g);
    }
    for(const k of [-1,1]){
      for(let j=0;j<3;j++){
        const x=k*(.103+j*.0121),c=j===1||second?gold:lacquer;
        for(let i=-4;i<4;i++){
          const tip=u=>[x,.056+.026*(u/4)**2+.009*cos(PI*(j+u)),.026*u];
          rod(tip(i),tip(i+1),.0063,c,plain,g);
        }
        for(const z of [-.106,.106])rod([x,.075,z],[x,.033,z],.0063,c,plain,g);
      }
      for(const i of [0,1]){
        const x=k*(.212+i*.007);
        rod([x,.074,-.058],[x,.119,-.058],.006,i?gold:lacquer,plain,g);
        rod([x,.113,-.058],[x,.113,.058],.006,i?gold:lacquer,plain,g);
        rod([x,.119,.058],[x,.074,.058],.006,i?gold:lacquer,plain,g);
      }
    }
    wood([0,.06,0],[0,.397,0],.008,0x9c6a34,mast);
    for(const h of [.115,.341])wood([-.139,h,0],[.139,h,0],.006,0xb7823a,mast);
    const cloth=new T.PlaneGeometry(.25,.217,16,8),p=cloth.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i);
      p.setZ(i,.043*cos(x*12.4)*(.79+.21*cos(y*26))+.004*sin(x*83+y*13));
    }
    cloth.computeVertexNormals();
    // Stitches follow the weave on the curved cloth, without a separate floating label.
    const name=paint(432,384,c=>{
      const dye=second?'#ffd092':'#9a2f24';
      c.fillStyle=second?'#ae3626':'#ffe5b7';c.fillRect(0,0,432,384);
      for(let i=0;i<432;i+=3){
        c.fillStyle=i%2?'#7736111e':'#fff3cd21';c.fillRect(0,i,432,1);c.fillRect(i,0,1,384);
      }
      c.fillStyle=dye;c.font='119px JourneyInk,Clerk,"Kaiti TC",serif';c.textAlign='center';
      c.fillText(second?'阿兄':'阿蘅',216,226);
      c.strokeStyle=dye;c.lineWidth=3;c.strokeRect(13,16,406,352);
      c.setLineDash([10,5]);c.strokeRect(23,26,386,332);c.setLineDash([]);
      for(const y of [79,303]){
        for(let i=0;i<7;i++){
          const x=93+i*41;
          c.beginPath();c.ellipse(x,y,16,4,i<3?.47:i>3?-.47:0,0,tau);c.fill();
        }
      }
    });
    name.anisotropy=4;
    const linen=new T.MeshStandardMaterial({map:name,bumpMap:mats.cloth.bumpMap,bumpScale:.0017,
      side:T.DoubleSide,emissive:second?0x270807:0x291e0e,roughness:.877});
    s.item(cloth,linen,0,.229,0,mast);
    for(const k of [-1,1]){
      loop(k*.024,.385,.007,.026,.005,k===1?lacquer:gold,'z',mast);
      rod([0,.382,.008],[k*.045,.355,.022],.005,k===1?lacquer:gold,plain,mast);
    }
    return {g,mast};
  }
  const Y=shelter(s),first=grassBoat(-10,0,1.2,false),other=grassBoat(18.278,.016,-.092,true);
  const thread=group(0,0,0);
  for(let j=0;j<3;j++)loop(-10.851,.404+j*.033,2.481,.398,.014,lacquer,'y',thread);
  rod([-10.562,.363,2.254],[-10.36,.114,1.857],.009,lacquer,plain,thread);
  rod([-10.36,.114,1.857],[-10.227,.113,.915],.009,lacquer,plain,thread);
  rod([18.66,.518,.022],[18.49,.12,-.092],.009,lacquer,plain);
  rod([18.49,.12,-.092],[18.413,.021,-.116],.008,lacquer,plain);
  let before=-1,start=0;
  s.ticks.push((t,r,p)=>{
    const step=r.pending&&r.step<3?r.step-1:r.step;
    if(before!==step){start=before===2?t:t-7;before=step;}
    if(step===3&&(p.x>14.6||t-start>=5.25&&!r.pending))start=t-6;
    const u=r.pending&&step===3?.032*limit((t-start)/1.6,0,1):limit((t-start)/5.25,0,1);
    const drift=-.029+.005*sin(t*2.731);
    punt.position.y=.205+.034*sin(t*.794);punt.rotation.x=.032*sin(t*1.021);
    thread.visible=step===0&&!r.pending;
    const {g,mast}=first;
    mast.rotation.z=step<2&&r.step!==2?-.53:0;
    if(step===0)g.position.set(-10,drift,.892);
    if(step===1)g.position.set(-1.8,Y,7.18);
    if(step===2)g.position.set(8.65,drift,.406);
    if(step>=3)g.position.set(8.65+9.096*u,drift,.406-u*.562-2.483*sin(u*PI));
    g.rotation.set(step===1?0:.054*sin(2.87*t),step===1?.12:.086*sin(t*1.07),step===1?0:.048*sin(1.96*t));
    other.g.position.y=-.028+.005*cos(t*2.1);
    other.g.rotation.y=-.229+.119*sin(t);
    other.g.position.x=step>3?18.222:18.298;
    s.skiff.value.set(g.position.x,g.position.z,step===1?0:1);
  });
}

function build(s){
  const rng=random(742304);
  prospect(s);banks(s,rng);pool(s);halls(s);
  willowGrove(s,random(14791));verge(s,random(746));wetland(s,random(74252));birds(s);vessels(s);
}

import * as T from 'three';
import { instances, paint } from '../changan/environment.js';

const {cos,sin,PI}=Math;
const tau=2*PI;

// Alternating lotus palmettes and strings of pearls, woven into the light
// and dark parts of the cloth. Repeated panels also wrap around the lamps.
export function brocade(c,w,h,label='',indigo=false){
  const g=c.createLinearGradient(0,0,w,0);
  const dye=indigo?['#101123','#344279','#292040','#12162c']:['#681319','#de4025','#ae1c1b','#771517'];
  dye.forEach((t,i)=>g.addColorStop(i/3,t));
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.lineWidth=w*.012;c.strokeStyle=c.fillStyle='#ffce79';
  const border=w*.0625;
  c.strokeRect(border,border,w-2*border,h-2*border);
  c.lineWidth=w*.004;
  c.strokeRect(border*1.48,border*1.48,w-2.96*border,h-2.96*border);
  function flower(y,r,n){
    c.save();c.translate(w/2,y);c.scale(r,r);c.lineWidth=.034;
    for(let i=0;i<n;i++){
      c.rotate(tau/n);
      c.beginPath();c.moveTo(0,-.18);c.bezierCurveTo(-.56,-.55,-.09,-.8,0,-1);
      c.bezierCurveTo(.09,-.8,.56,-.55,0,-.18);c.stroke();
      c.beginPath();c.arc(0,-.54,.071,0,tau);c.fill();
    }
    c.beginPath();c.arc(0,0,.19,0,tau);c.fill();c.restore();
  }
  for(const x of [.032,.968]){
    for(let y=border;y<h;y+=w*.061){
      c.beginPath();c.arc(w*x,y,w*.009,0,tau);c.fill();
    }
  }
  flower(h*.15,w*.165,6);flower(h*.835,w*.19,6);
  if(label){
    c.fillStyle='#fff2bf';c.font='bold '+w*.715+'px Brush, "Kaiti TC", serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(label,w*.5,h*.49);
  }else flower(h*.48,w*.375,9);
  for(let y=0;y<h;y+=3){
    c.fillStyle='rgba(60,9,6,.13)';c.fillRect(0,y,w,1);
  }
}

function gildedLantern(){
  const map=paint(256,256,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [y,k] of [[0,'#7f1409'],[.18,'#ff7128'],[.48,'#fff9a3'],[.76,'#ff992a'],[1,'#a12607']])g.addColorStop(y,k);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<8;i++){
      c.fillStyle='#6e2111a8';c.fillRect(32*i,0,3,h);
      c.fillStyle='#ffe2a2';c.fillRect(32*i+3,0,1,h);
      for(const y of [36,220]){
        c.save();c.translate(32*i+17,y);c.rotate(PI/4);c.fillRect(-6,-6,12,12);c.restore();
      }
    }
    for(const y of [8,18,53,202,237,247]){
      c.fillStyle='#792514cc';c.fillRect(0,y,w,4);
      c.fillStyle='#ffd66a';c.fillRect(0,y-2,w,2);
    }
    for(let y=4;y<h;y+=5){c.fillStyle='#801d0c33';c.fillRect(0,y,w,1)}
  });
  return new T.MeshBasicMaterial({map,color:new T.Color(3.8,2.1,1.24)});
}

// Screen-facing light and flame planes share a draw across the whole district.
function glowBatch(s,items,fire){
  if(!items.length)return;
  const mat=new T.ShaderMaterial({
    uniforms:{time:s.wind},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 p;varying vec3 tint;varying float seed,fade;
      void main(){
        vec4 origin=instanceMatrix[3];
        vec4 centre=modelViewMatrix*origin;
        float r=instanceMatrix[0].x;
        seed=origin.x*23.+origin.z*7.;
        p=uv*2.-1.;
        tint=instanceColor;
        fade=smoothstep(.4,2.,-centre.z)*(1.-smoothstep(45.,132.,-centre.z));
        centre.xy+=position.xy*vec2(r,instanceMatrix[1].y);
        gl_Position=projectionMatrix*centre;
      }`,
    fragmentShader:`uniform float time;
      varying vec2 p;varying vec3 tint;varying float seed,fade;
      void main(){
        float t=seed+time*5.;
        float r=dot(p,p);
        float f=.88+.09*sin(t)+.05*sin(t*2.34);
        ${fire?`
          float u=p.y*.5+.5;
          float a=p.x+.25*u*sin(10.*u-t*2.)+.13*u*sin(23.*u-t*3.)+.12*u;
          float tongue=1.-smoothstep(.0,.82,abs(a)+u*.66+.093*sin(t+u*13.+p.x*10.));
          float d=tongue*(1.-smoothstep(.5,.98,u))*smoothstep(.0,.12,u);
          gl_FragColor=vec4(vec3(1.,.23+.87*d,.03+.47*d),d*2.7*f*fade);
        `:`
          float halo=exp(-6.*r)*.18+exp(-34.*r)*.37+exp(-224.*r)*.6;
          gl_FragColor=vec4(tint,halo*f*fade);
        `}
      }`
  });
  instances(s.root,new T.PlaneGeometry(),mat,items,false,false);
}

export function lanterns(s,id){
  const bulbs=[],halos=[],fires=[],banners=[];
  // A top-down light map lets street lanterns throw warm, overlapping pools
  // across the sloping ground without a point light for every lantern.
  const field=paint(s.small?512:1024,s.small?512:1024,(c,w)=>{
    c.translate(w/2,w/2);c.scale(w/216,-w/216);
    c.globalCompositeOperation='lighter';
  });
  field.colorSpace=T.NoColorSpace;
  s.scene.userData.lamplight=field;
  function spill(x,z,r,strength){
    const c=field.image.getContext('2d');
    const g=c.createRadialGradient(x,z,.04,x,z,r);
    g.addColorStop(0,'rgba(255,255,255,'+strength+')');
    g.addColorStop(.37,'rgba(255,255,255,'+strength*.56+')');
    g.addColorStop(1,'rgba(255,255,255,0)');
    c.fillStyle=g;c.fillRect(x-r,z-r,2*r,2*r);
  }
  const {rod,box,metal,plain}=s;
  const ink=0x401e25,trim=0xd09448;
  function glow(x,y,z,size,c=0xff922e){
    halos.push([x,y,z,size,size,1,c]);
  }
  function lamp(x,y,z,r,c=0xffffff,tassel=true){
    if(y<7&&r>.2)spill(x,z,2.1+6.3*r,.64/Math.max(1,y*.53));
    bulbs.push([x,y,z,r,r*2.46,r,c]);
    for(const sign of [-1,1]){
      const h=y+sign*r*1.25;
      rod([x,h-.075*r,z],[x,h+.075*r,z],r*.8,ink,metal);
      rod([x,h-.022*r,z],[x,h+.022*r,z],r*.81,trim,s.light);
    }
    if(tassel){
      rod([x,y-r*1.29,z],[x,y-r*1.76,z],r*.053,trim);
      rod([x,y-r*1.74,z],[x,y-r*2.58,z],r*.126,0xf14119,plain);
    }
    glow(x,y,z,r*13.4,c===0xff9390?0xff5422:0xff9e37);
  }
  function pole(x,y,z,h,r=.085){
    rod([x,y-.07,z],[x,y+h,z],r,ink);
    box(x,y+.093,z,r*4.1,.21,r*4.1,0x59413a,plain);
    for(const v of [.19,.34,h-.38,h-.07])rod([x,y+v,z],[x,y+v+.073,z],r*1.48,trim,metal);
  }
  function standard(x,y,z,h,sign=1,color=0xffffff){
    pole(x,y,z,h,.094);
    const w=h*.217;
    const u=x+w*sign*.54;
    box(u,y+h-.35,z,w*1.27,.087,.12,trim,metal);
    box(x,y+h+.19,z,.28,.28,.28,trim,s.light,0,0,.785);
    banners.push([u,y+h-.35-w*1.22,z,w,w*2.44,1,color]);
  }
  function beacon(x,y,z,h,r){
    pole(x,y,z,h,r*.33);
    for(const sign of [-1,1]){
      rod([x,y+.09,z+sign*r*.72],[x,y+h*.52,z],.087,ink);
      rod([x+r*sign*.72,y+.09,z],[x,y+h*.52,z],.087,ink);
    }
    rod([x,y+h-r*.67,z],[x,y+h,z],r,ink,metal);
    rod([x,y+h-r*.19,z],[x,y+h,z],r*1.08,trim,metal);
    for(let j=0;j<8;j++){
      const a=j*PI*.25;
      rod([x+r*.7*cos(a),y+h-r*.5,z+r*.7*sin(a)],[x+r*1.06*cos(a),y+h+.37*r,z+r*1.06*sin(a)],r*.089,trim,metal);
    }
    fires.push([x,y+h+1.72*r,z,3.24*r,3.55*r,1,0xffac49]);
    glow(x,y+h+.69*r,z,r*19,0xff751b);
    if(y<3)spill(x,z,7*r+h,.94);
  }
  function avenue(z,y,span,n,r,offset=0){
    let last;
    for(let i=0;i<=n;i++){
      const u=2*i/n-1,x=span*u+offset,h=y+u*u*span*.186;
      if(last)rod(last,[x,h,z],.019,ink);
      last=[x,h,z];
      if(i>0&&i<n){
        rod(last,[x,h-r,z],.018,trim);
        lamp(x,h-2.22*r,z,r*(i%2?.84:1.16),i%2?0xff9390:0xfffcd3);
      }
    }
  }
  function finish(){
    if(bulbs.length){
      const profile=[[.62,-.52],[.96,-.36],[1,0],[.96,.36],[.62,.52]];
      const g=new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),8);
      instances(s.root,g,gildedLantern(),bulbs,false,false);
    }
    if(banners.length){
      const blue=id==='hanyuan'||id==='siege';
      const map=paint(192,448,(c,w,h)=>brocade(c,w,h,'',blue));
      const silk=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:blue?0x897abe:0x803f23,side:T.DoubleSide});
      silk.onBeforeCompile=shader=>{
        shader.uniforms.clock=s.wind;
        shader.vertexShader='uniform float clock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          float tail=1.-uv.y;
          float k=clock*3.+instanceMatrix[3].x*.73+tail*6.+uv.x*2.;
          transformed.z+=tail*(.28*sin(k)+.13*cos(k*1.8));
          transformed.x+=tail*(.17+.087*cos(k));
          transformed.y+=tail*(.02+.02*sin(k));`);
        shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          float near=smoothstep(2.6,5.2,vViewPosition.z);
          if(near<fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;`);
      };
      instances(s.root,new T.PlaneGeometry(1,1,5,10),silk,banners,false,true);
    }
    glowBatch(s,halos,false);glowBatch(s,fires,true);
  }
  return {lamp,pole,standard,beacon,avenue,glow,finish};
}

import * as T from 'three';
import { instances, random } from '../changan/environment.js';

const {PI,sin,cos}=Math,sides=[-1,1];

// A second courtyard is visible through the pass. Leave the battle floor
// empty between the three objectives and carry the avenue through the arch.
export function innerCourt(s,gate,far,scale){
  const {box,mats,rod}=s;
  for(let i=0;i<13;i++){
    const z=gate-11-i*1.23;
    box(0,.116*i,z,9.3,.29,1.28,0xbaa590,mats.stone);
    for(const sign of sides)box(sign*4.89,.116*i+.12,z,.51,.46,1.28,0x927964,mats.stone);
  }
  box(0,.71,far+7,31,1.48,23,0x967859,mats.stone);
  for(const d of sides){
    for(let i=0;i<5;i++){
      const x=d*7.2,z=gate-10-3.4*i;
      box(x,2.51,z,.36,5.04,.36,0x9b3726);
      box(x,.33,z,.68,.66,.68,0x907459,mats.stone);
      rod([x,4.57,z],[x-d*1.14,4.57,z],.066,0x6e391e);
      box(x-d,4,z,.56,.93,.56,0xf99c3a,s.light);
      for(const y of [3.52,4.47])box(x-d,y,z,.67,.1,.67,0x48271a);
    }
    box(d*7.2,5.06,gate-17,1.29,.43,17,0x693628);
    const front=gate+3.46*scale;
    for(const k of [3.38,7.35]){
      const x=k*d*scale;
      box(x,3.55,front,.54,7.1,.51,0x8f3021);
      for(const y of [.34,6.87])box(x,y,front,.78,.46,.8,0xaa854c,s.metal);
    }
    for(const i of [-1,1]){
      const x=d*5.38*scale+i*1.68;
      box(x,6.18,front,.051,2.48,.051,0x653822);
      box(x,4.79,front,.71,1.32,.71,0xffb849,s.light);
      for(const y of [4.1,5.49])box(x,y,front,.92,.14,.92,0x5f3320);
      for(const k of sides)box(x+k*.34,4.79,front+.36,.045,1.32,.04,0x864425);
    }
    const centre=d*5.38*scale;
    box(centre,7.32,front,4.6*scale,.39,.77,0x812d1b);
    // Inset panels beneath the lintel. Keep the passage itself open.
    for(const y of [1.47,6.92,7.59])box(centre,y,front+.11,4.31*scale,.081,.62,0xbe9159,s.metal);
    for(const sign of sides){
      const x=centre+sign*3.21;
      box(x,4.16,front-.48,2.12,4.84,.24,0x522c29);
      for(let j=-3;j<=3;j++)box(x+j*.29,4.18,front-.31,.092,4.71,.13,0x9c4226);
      for(const y of [1.82,2.35,5.86,6.45])box(x,y,front-.26,2.19,.14,.22,0xac492a);
    }
    for(let k=-4;k<=4;k++){
      const x=centre+k*1.08;
      box(x,7.32,front+.394,.19,.19,.043,0xe2b873,s.metal,0,0,PI/4);
    }
    for(let j=-2;j<=2;j++){
      const x=centre+j*1.91;
      box(x,.67,front-.11,1.88,1.34,.87,0xa28a73,mats.stone);
      box(x,1.31,front-.07,1.905,.16,.98,0xc6af8e,mats.stone);
    }
  }
}


// Local river coordinates run along the current, then across the channel.
// Trace the near walls, bridge and landing lights without rendering a second scene.
export function river(s,fen){
  const water=new T.ShaderMaterial({
    uniforms:{time:s.wind,grain:{value:s.mats.dust.map},clouds:{value:fen?s.mats.twilight:s.mats.sky}},
    vertexShader:`varying vec3 p;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float time;
      uniform sampler2D grain,clouds;
      varying vec3 p;
      float scatter(vec2 xy){
        vec2 f=fract(xy);
        f=f*f*(3.-2.*f);
        vec2 cell=floor(xy);
        vec4 seeds=dot(cell,vec2(73.,229.))+vec4(0.,73.,229.,302.);
        vec4 val=fract(sin(mod(seeds,2137.))*1983.37);
        return mix(mix(val.x,val.y,f.x),mix(val.z,val.w,f.x),f.y)-.5;
      }
      float swell(vec2 q){
        vec2 drift=vec2(.086,.014)*time;
        float a=texture2D(grain,q*vec2(.074,.31)-drift).r;
        float b=texture2D(grain,q*vec2(.22,.51)+drift*.72).g;
        return (a+b)*.56;
      }
      void main(){
        vec2 q=${fen?'vec2(p.z,p.x-74.)':'p.xz'};
        float width=${fen?'16.':'27.'};
        float rip=swell(q);
        float flow=sin(.87*q.x+.47*q.y+time*.71)+.47*cos(q.x*2.65-.9*q.y-time*.63);
        float chop=scatter(q*vec2(2.9,9.7)+vec2(.81*time,-time));
        float shortWave=sin(q.y*15.+q.x*1.72+flow*3.+time*2.11+5.*rip+4.*chop);
        float crest=cos(q.y*7.8+q.x*.41+flow*2.11-time*1.47+3.*rip);
        vec3 slope=vec3(.035*flow+.27*(swell(q+vec2(.12,0.))-rip),1.,
          .023*crest+.034*shortWave+.136*chop+.44*(swell(q+vec2(0.,.08))-rip));
        vec3 ray=normalize(p-cameraPosition);
        vec3 ref=reflect(ray,normalize(${fen?'slope.zyx':'slope'}));
        vec2 dir=${fen?'ref.zx':'ref.xz'};
        float wall=(width-sign(dir.y)*q.y)/max(.001,abs(dir.y));
        float bank=q.x+dir.x*wall;
        float height=wall*ref.y;
        vec2 skyUV=vec2(.39+.31*dir.x,${fen?'.222+.41*ref.y':'.201+.67*ref.y'});
        vec3 sky=texture2D(clouds,skyUV,1.).rgb*vec3(.67,.8,.91);
        float grove=1.85+1.42*sin(bank*.24)+.6*cos(bank*1.48);
        float roof=1.-smoothstep(-1.2,2.,height-grove);
        vec3 land=vec3(.052,.067,.066)*(.68+.45*rip);
        ${fen?`
          float tower=abs(mod(bank+45.,46.)-23.);
          roof=max(roof,(1.-smoothstep(5.,7.,tower))*(1.-smoothstep(9.,14.,height)));
          land+=vec3(.12,.042,.018)*(1.-smoothstep(5.,7.,tower));
        `:`
          float hull=27.-abs(q.y);
          float shadow=1.-smoothstep(1.6,3.9,abs(hull-5.));
          float offset=min(abs(abs(q.x)-28.),min(abs(abs(q.x)-49.),abs(abs(q.x)-73.)));
          shadow*=1.-smoothstep(6.,9.,offset);
          float bridge=1.-smoothstep(8.,12.,abs(q.x)+rip);
          float lamp=exp(-1.8*abs(abs(q.x)-9.-1.2*rip))*exp(-.64*abs(mod(q.y+3.8+rip*5.,8.)-4.));
        `}
        float edge=smoothstep(width-4.,width,abs(q.y)+rip);
        float angle=pow(1.-clamp(-ray.y,0.,1.),3.);
        vec3 bed=mix(vec3(.016,.085,.091),vec3(.114,.099,.054),edge);
        vec3 c=mix(bed,mix(sky*.66,land,roof),.16+.6*angle);
        c*=.89+.093*crest+.084*shortWave+.12*rip;
        ${fen?'c*=vec3(1.18,.97,.85);':`
          c=mix(c,sky*vec3(.83,.87,.9),(.14+.42*angle)*(1.-roof));
          c*=1.-.69*max(bridge,shadow);
          c+=vec3(1.48,.61,.18)*lamp*(.51+2.*rip);
        `}
        float fire=pow(max(dot(ref,normalize(${fen?'vec3(.97,.27,.18)':'vec3(53.,28.,-29.)'})),0.),224.);
        c+=vec3(1.36,.81,.39)*fire*smoothstep(.44,2.3,crest+shortWave+rip+2.*chop);
        c=mix(c,${fen?'vec3(.51,.29,.19)':'vec3(.56,.52,.43)'},smoothstep(45.,165.,length(p-cameraPosition)));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const plane=new T.PlaneGeometry(fen?33:460,fen?460:55).rotateX(-PI/2);
  s.item(plane,water,fen?74:0,fen?-1:-1.42,0).castShadow=false;

  const rng=random(314),stones=[],rushes=[];
  for(const side of sides)for(let i=-165;i<180;i+=.65+rng()){
    if(!fen&&Math.abs(i)<10)continue;
    const fringe=fen?1.3+.84*sin(i*.29):.37+.21*sin(i*.78);
    const u=fringe*rng(),x=fen?74+(16-u)*side:i,z=fen?i:(27-u)*side;
    const y=fen?-1:-1.42;
    stones.push([x,y-.23,z,.48+rng()*.71,.32+rng()*.77,.55+rng()*.67,
      rng()<.4?0x695849:0x927e69,rng()*6,.32*rng(),.48*rng()]);
    if(rng()>(fen?.58:.28))continue;
    for(let j=0;j<18;j++){
      const h=.74+1.56*rng();
      rushes.push([x+rng()-.5,y-.32+h*.5,z+rng()-.5,.045,h,.044,
        j%3?0x868247:0xb4934d,rng()*6,.52*rng(),rng()-.5]);
    }
  }
  const rock=new T.IcosahedronGeometry(1);
  rock.attributes.normal.copy(rock.attributes.position);
  instances(s.root,rock,s.mats.plaster,stones,false);
  const blade=new T.BufferGeometry();
  blade.setAttribute('position',new T.Float32BufferAttribute([-1,-.5,0,1,-.5,0,.6,.5,.4],3));
  blade.computeVertexNormals();
  instances(s.root,blade,new T.MeshLambertMaterial({side:T.DoubleSide}),rushes,false);
}

// A continuous far bank and layered mountain ridges behind the river towers.
export function fenValley(s){
  const {box,mats,root}=s,rng=random(510);
  box(161,-.92,0,143,1.84,465,0x9a7850,mats.plaster);
  box(90,-.86,0,1.3,1.94,462,0xb6a28e,mats.stone);
  for(const d of sides)for(let j=0;j<3;j++){
    const g=new T.PlaneGeometry(530,1,184,8),p=g.attributes.position;
    const colors=[],tone=new T.Color();
    for(let i=0;i<p.count;i++){
      const z=p.getX(i),v=p.getY(i)+.5,t=z*.047+j*2.7+d;
      const h=(d<0?12:8)+j*9+sin(t)*4+4*sin(2.3*t)+1.57*sin(7.35*t)+rng()*2;
      p.setXYZ(i,d*((d<0?82:111)+25*j+v*18+rng()*3),h*v-2,z);
      tone.set(j===0?0x4c4540:j===1?0x635155:0x846464).multiplyScalar(.52+v*.42+rng()*.24);
      colors.push(tone.r,tone.g,tone.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    const m=mats.stone.clone();m.vertexColors=true;m.side=T.DoubleSide;
    m.map=m.bumpMap=mats.stone.map.clone();m.map.repeat.set(39,3);m.color.setHex(0xf3efdb);
    s.item(g,m,0,0,0).castShadow=false;
  }
  const pines=[];
  for(let i=0;i<490;i++){
    const x=i%3?102+rng()*17:-78-rng()*9,z=rng()*412-203,r=1.1+2.1*rng();
    for(let k=0;k<3;k++)pines.push([x,r*(.95+.56*k),z,r*(1-k*.2),r*2,r*(1-k*.2),
      k===0?0x30352b:k===1?0x44452f:0x575435,rng()*PI]);
  }
  instances(root,new T.ConeGeometry(1,1,7,1,true),new T.MeshLambertMaterial(),pines,false);
  for(let i=-4;i<=4;i++){
    const z=i*46+1;
    box(98,1.53,z,5.6,3.06,33,0xb79a70,mats.plaster);
    for(const sign of sides)box(98+sign*1.72,3.49,z,3.91,.34,34,0x685953,mats.tile,0,0,-sign*.31);
    for(let k=-4;k<=4;k++)box(95.07,1.58,z+k*3.64,.3,3.2,.28,0x914a31);
  }
}

// Hull sections narrow at both ends. Deck planks, rails and the bamboo
// shelter follow the same stations, keeping their silhouettes continuous.
export function freight(s,lantern){
  const {box,rod,mats,root}=s,hulls=[],covers=[];
  const beam=u=>1.89-.41*u**2-1.13*u**6;
  const rise=u=>-.23+.25*u**2+.58*u**6;
  const hull=new T.PlaneGeometry(2,1,20,6);
  const {position:p,uv}=hull.attributes;
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=p.getY(i)+.5,a=v*PI;
    p.setXYZ(i,u*8,rise(u)-1.75*sin(a),beam(u)*cos(a));
    uv.setXY(i,u*4,v*2);
  }
  hull.computeVertexNormals();
  const boards=mats.wood.clone();boards.side=T.DoubleSide;
  const mat=mats.cloth.clone();mat.side=T.DoubleSide;
  const cover=new T.CylinderGeometry(1.54,1.54,5.6,16,1,true,-PI/2,PI).rotateZ(PI/2).rotateX(-PI/2);
  for(const side of sides)for(const n of [28,49,73]){
    const x=side*n,z=22;
    hulls.push([x,0,z,1,1,1,0x996346]);
    covers.push([x-.92,.41,z,1,1,1,n===49?0x416578:0xc8985e]);
    for(let k=-10;k<10;k++){
      const a=k/10,b=a+.1,v=(a+b)*.5;
      const y=rise(v),tilt=Math.atan2(rise(b)-rise(a),.8);
      box(x+8*v,y,z,.825,.105,beam(v)*1.96,0xa9754f,mats.wood,0,0,tilt);
      for(const d of sides){
        const A=[x+8*a,rise(a)+.13,z+beam(a)*d],B=[x+8*b,rise(b)+.13,z+beam(b)*d];
        rod(A,B,.088,0x8d4d2b);
        if(k%2===0)box(A[0],A[1],A[2],.14,.64,.14,0x62351e);
      }
    }
    for(const d of sides){
      box(x+7.96*d,.33,z,.21,.86,.86,0x58362a);
      box(x-.92,.09,z+d*1.49,5.72,.64,.13,0x673519);
      for(const y of [.43,.57])box(x-.92,y,z+d*1.56,5.84,.098,.113,0x934f2b);
    }
    for(let k=-3;k<=3;k++){
      const u=x-.92+k*.93;
      for(let j=-5;j<5;j++){
        const at=i=>[u,.41+1.58*cos(i*PI/10),z+1.58*sin(i*PI/10)];
        rod(at(j),at(j+1),.044,0x623f27);
      }
    }
    for(let j=0;j<5;j++){
      const u=x+2.57+(j%2)*1.2,v=z+(j<2?-.58:.55),h=j===4?.92:.18;
      box(u,h,v,1.16,.74,1.08,j%2?0xb17942:0xbf9854,mats.cloth);
      for(const d of sides)box(u+.36*d,h,v,.068,.754,1.105,0x563421);
    }
    const h=n===49?8.7:7.4;
    rod([x+1.98,-.18,z],[x+1.98,h,z],.104,0x663c28);
    rod([x-6,.04,z],[x+1.98,h-.37,z],.029,0x936b41);
    rod([x+1.98,h-.37,z],[x+7,.32,z],.029,0x936b41);
    rod([x-.52,h-1,z],[x+4.38,h-1,z],.08,0x6a452c);
    for(let k=0;k<3;k++)rod([x-.25,h-1.17-.12*k,z],[x+4.11,h-1.17-.12*k,z],.093,0xcab088,mats.cloth);
    for(let k=-2;k<=2;k++)box(x+1.98+k*.97,h-1.21,z,.058,.65,.27,0x664526);
    lantern(x-5,z,-.07);
    for(const d of sides){
      const u=x+d*6.24;
      box(u,.11,26.88,.36,.93,.33,0x623924);
      rod([u,.49,26.91],[x+d*7.61,.49,z],.044,0xb5976d);
    }
  }
  instances(root,hull,boards,hulls);
  instances(root,cover,mat,covers);
}

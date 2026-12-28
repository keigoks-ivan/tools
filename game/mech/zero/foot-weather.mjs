// 同一個城市從雨夜走到天亮。沿用場景燈、環境圖和粒子霧，切回機甲時還原。
import * as THREE from 'three';

const blueHour = [
  // 天光、直射光色與強度、反射、地平線、霧密度、漫射天光、降雨
  [.19, 0xb4ceff, .72, .57, 0x4a5d74, .0054, 0x94b8e4, 1],
  [.34, 0xcddcff, 1.13, .86, 0x5c6b7e, .0042, 0xa4c6e5, .48],
  [.58, 0xffce9b, 2.03, .81, 0x857870, .0024, 0xacc7df, 0],
  [.85, 0xffcb8c, 2.83, .76, 0x8c7c70, .0029, 0xb8c9dd, 0],
  [.78, 0xffd69d, 2.45, .69, 0x8a7d76, .0022, 0xa8bfdc, 0],
];
const tide = [
  [.085, 0x9db9ff, .5, .42, 0x1c2836, .0062, 0x6f8fc4, .7],
  [.74, 0xffc88d, 2.08, .74, 0x6b747c, .0028, 0xbad4e4, 0],
  [.92, 0xffd7a7, 2.61, .78, 0x757d86, .0020, 0xc6d7e5, 0],
];

// 每平方公尺兩條雨絲，只有走入下一個格子才更新該列屋頂。每幀在 GPU 算下降與地面濺水。
function showers(scene, solid) {
  const width=30, count=width*width, geometry=new THREE.BufferGeometry();
  const coords=new THREE.BufferAttribute(new Float32Array(count*4*3),3).setUsage(THREE.DynamicDrawUsage);
  const seed=new THREE.BufferAttribute(new Float32Array(count*4*2),2);
  for(let i=0;i<count*4;i+=2) {
    const offset=Math.random();
    seed.setXY(i,offset,0);seed.setXY(i+1,offset,1);
  }
  geometry.setAttribute('position',coords);geometry.setAttribute('drop',seed);
  const uniforms={time:{value:0},amount:{value:0}};
  const mat=new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      attribute vec2 drop;
      uniform float time, amount;
      varying float light;
      void main(){
        float s=drop.x, f=fract(time*(1.22+.58*s)+s*7.3);
        float height=10.0*(1.0-f), t=drop.y;
        vec3 p=position;
        p.y+=height+t*(.16+.24*s);
        p.x+=.049*(p.y-position.y);
        float distanceXZ=length(p.xz-cameraPosition.xz);
        light=(.026+.083*s)*amount*(1.-smoothstep(8.,14.,distanceXZ))*smoothstep(.4,2.,distanceXZ);
        if(height<.47){
          float k=1.-height/.47;
          p.y=position.y+.012+.085*sin(3.14*k)*t;
          p.xz+=vec2(cos(31.*s),sin(31.*s))*(.036+t*.094)*k;
          light*=1.9*(1.-k);
        }
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying float light;
      void main(){gl_FragColor=vec4(.58,.79,1.,light);}`,
  });
  const lines=new THREE.LineSegments(geometry,mat);
  lines.name='kobe-street-rain';lines.frustumCulled=false;lines.userData.noAO=true;
  scene.add(lines);
  let cx=NaN,cz=NaN;
  return {
    lines,
    tick(dt,eye,amount,quality) {
      lines.visible=amount>.01;
      if(!lines.visible)return;
      uniforms.time.value+=dt;uniforms.amount.value=amount;
      geometry.setDrawRange(0,count*(quality ? 4 : 2));
      const x=Math.floor(eye.x),z=Math.floor(eye.z);
      if(x===cx && z===cz)return;
      const half=width/2;
      for(let a=x-half;a<x+half;a++)for(let b=z-half;b<z+half;b++){
        if(a>=cx-half && a<cx+half && b>=cz-half && b<cz+half)continue;
        const cell=((a%width+width)%width)*width+(b%width+width)%width;
        for(let i=cell*2;i<count*4;i+=count*2){
          const px=a+seed.getX(i),pz=b+seed.getX(i+1);
          let y=solid.floorAt(px,pz,80);
          for(const s of solid.shelters||[])if(px>s.x0&&px<s.x1&&pz>s.z0&&pz<s.z1&&s.y>y)y=s.y;   // 只擋雨、不擋人的屋頂
          coords.setXYZ(i,px,y,pz);coords.setXYZ(i+1,px,y,pz);
        }
      }
      coords.needsUpdate=true;cx=x;cz=z;
    }
  };
}

export function footWeather({world,scene,fx,solid,campaign}) {
  const {sun,hemi,skyDome}=world,sky=skyDome.material.uniforms;
  const base={day:sun.color.clone(),power:sun.intensity,fill:hemi.color.clone(),ambient:scene.environmentIntensity,
    fog:scene.fog.color.clone(),density:scene.fog.density,gain:sky.gain.value,horizon:sky.fogCol.value.clone(),halo:sky.sunFog.value.clone()};
  const day=new THREE.Color(),fill=new THREE.Color(),fog=new THREE.Color(),halo=new THREE.Color();
  let chapter,profile,rain,amount=0;
  function tick(dt,n,eye,quality){
    const enter=chapter===undefined;
    if(n!==chapter){
      chapter=n;profile=(campaign?tide:blueHour)[n-1];
      day.set(profile[1]);fog.set(profile[4]);fill.set(profile[6]);
      halo.copy(fog).lerp(day,campaign?.56:.28);
    }
    const k=enter?1:1-Math.exp(-dt*.54);
    scene.fog.color.lerp(fog,k);
    scene.fog.density+=(profile[5]-scene.fog.density)*k;
    sky.fogCol.value.copy(scene.fog.color);sky.sunFog.value.lerp(halo,k);
    sky.gain.value+=(base.gain*profile[0]-sky.gain.value)*k;
    sun.color.lerp(day,k);sun.intensity+=(profile[2]-sun.intensity)*k;
    hemi.color.lerp(fill,k);scene.environmentIntensity+=(profile[3]-scene.environmentIntensity)*k;
    fx.setFog(scene.fog.color,scene.fog.density);
    amount+=(profile[7]-amount)*k;
    if(amount>.01 && !rain)rain=showers(scene,solid);
    rain?.tick(dt,eye,amount,quality);
  }
  function hide(){
    if(chapter===undefined)return;
    if(rain)rain.lines.visible=false;
    sky.gain.value=base.gain;sky.fogCol.value.copy(base.horizon);sky.sunFog.value.copy(base.halo);
    sun.color.copy(base.day);sun.intensity=base.power;hemi.color.copy(base.fill);
    scene.environmentIntensity=base.ambient;scene.fog.color.copy(base.fog);scene.fog.density=base.density;
    fx.setFog(base.fog,base.density);
    chapter=undefined;amount=0;
  }
  return {tick,hide};
}

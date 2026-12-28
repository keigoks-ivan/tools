import * as T from 'three';

// A cape that hangs from the shoulders and is pulled along: points joined by lengths of thread.
const cols=8,rows=11,count=cols*rows,step=1/90;
const cloths=new Map();
function cloth(color,trim){
  const k=color+'-'+trim;if(cloths.has(k))return cloths.get(k);
  const c=document.createElement('canvas');c.width=256;c.height=384;const g=c.getContext('2d'),css=n=>'#'+new T.Color(n).getHexString();
  g.fillStyle=css(color);g.fillRect(0,0,256,384);
  const dark=new T.Color(color).multiplyScalar(.72),light=new T.Color(color).lerp(new T.Color(0xffffff),.10);
  // woven roundels, one shade apart from the ground
  for(let y=0;y<7;y++)for(let x=0;x<5;x++){const cx=x*58+(y%2?29:0)+8,cy=y*58+14;g.strokeStyle='#'+light.getHexString();g.lineWidth=2;g.beginPath();g.arc(cx,cy,19,0,7);g.stroke();g.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4;g.moveTo(cx,cy);g.lineTo(cx+Math.cos(a)*13,cy+Math.sin(a)*13)}g.stroke();g.strokeStyle='#'+dark.getHexString();g.beginPath();g.arc(cx,cy,23,0,7);g.stroke()}
  const fall=g.createLinearGradient(0,0,0,384);fall.addColorStop(0,'rgba(0,0,0,.30)');fall.addColorStop(.35,'rgba(0,0,0,0)');g.fillStyle=fall;g.fillRect(0,0,256,384);
  // a gold hem with a running wave
  g.strokeStyle=css(trim);g.lineWidth=5;g.strokeRect(9,-20,238,395);g.lineWidth=2;g.strokeRect(19,-20,218,384);
  g.lineWidth=3;g.beginPath();for(let x=24;x<232;x+=2)g.lineTo(x,346+Math.sin(x*.16)*7);g.stroke();
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;cloths.set(k,t);return t;
}
const P=new T.Vector3(),Q=new T.Vector3(),M=new T.Matrix4();

export function createCape({chest,hips,half,top,back,length,color,trim=0xc89236}){
  const geometry=new T.BufferGeometry(),pos=new Float32Array(count*3),uv=new Float32Array(count*2),index=[];
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const i=r*cols+c;uv[i*2]=c/(cols-1);uv[i*2+1]=1-r/(rows-1);if(r<rows-1&&c<cols-1)index.push(i,i+cols,i+1,i+1,i+cols,i+cols+1)}
  geometry.setAttribute('position',new T.BufferAttribute(pos,3));geometry.setAttribute('normal',new T.BufferAttribute(new Float32Array(count*3),3));geometry.setAttribute('uv',new T.BufferAttribute(uv,2));geometry.setIndex(index);
  const material=new T.MeshStandardMaterial({map:cloth(color,trim),roughness:.82,side:T.DoubleSide,envMapIntensity:.8});
  const mesh=new T.Mesh(geometry,material);mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;
  // The top edge, in the chest bone's own space, curving round the neck to the front of the shoulders.
  const hang=Array.from({length:cols},(_,c)=>{const u=c/(cols-1)*2-1;return new T.Vector3(u*half,top+.015*(1-u*u),back*(1-.62*u*u))});
  const now=new Float32Array(count*3),was=new Float32Array(count*3),flare=r=>1+.62*(r/(rows-1));
  let left=0,ready=false,clock=Math.random()*9,scale=1;
  const lay=()=>{for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){P.copy(hang[c]);P.x*=flare(r);P.z-=.02+r*.012;P.y-=r/(rows-1)*length;P.applyMatrix4(M);now.set([P.x,P.y,P.z],(r*cols+c)*3)}was.set(now)};
  const link=(i,j,l)=>{const a=i*3,b=j*3,x=now[b]-now[a],y=now[b+1]-now[a+1],z=now[b+2]-now[a+2],d=Math.hypot(x,y,z)||1e-6,k=(d-l)/d,fi=i<cols?0:j<cols?1:.5,fj=1-fi;if(i<cols&&j<cols)return;
    now[a]+=x*k*fi;now[a+1]+=y*k*fi;now[a+2]+=z*k*fi;now[b]-=x*k*fj;now[b+1]-=y*k*fj;now[b+2]-=z*k*fj};
  const front=new T.Vector3(),side=new T.Vector3(),core=new T.Vector3(),seat=new T.Vector3();
  return {mesh,
    // M carries the chest's bind space into the world; legs is how far the body reaches below.
    update(dt,bindChest,ground,reset){
      chest.updateWorldMatrix(true,false);M.multiplyMatrices(chest.matrixWorld,bindChest);scale=M.getMaxScaleOnAxis();
      P.copy(hang[cols>>1]).applyMatrix4(M);
      if(reset||!ready||Math.hypot(P.x-now[(cols>>1)*3],P.z-now[(cols>>1)*3+2])>1.6){lay();ready=true;left=0}
      chest.getWorldPosition(core);hips.getWorldPosition(seat);hips.updateWorldMatrix(true,false);front.set(0,0,1).transformDirection(chest.matrixWorld);
      // The bind pose faces +z whatever the bones think, so ask the bind matrix.
      front.set(0,0,1).transformDirection(M);side.set(1,0,0).transformDirection(M);
      left=Math.min(left+dt,.07);const L=length/(rows-1)*scale,W=2*half/(cols-1)*scale;
      const p0=new Float32Array(cols*3);for(let c=0;c<cols;c++){P.copy(hang[c]).applyMatrix4(M);p0.set([P.x,P.y,P.z],c*3)}
      while(left>=step){left-=step;clock+=step;
        const gust=.5+.5*Math.sin(clock*1.3)+.35*Math.sin(clock*3.1),wx=(1.1+gust)*.55,wz=-.35;
        for(let i=cols;i<count;i++){const a=i*3,r=(i/cols|0)/(rows-1),c=i%cols,f=Math.sin(clock*5+c*.9+r*4)*.8*r;
          const vx=(now[a]-was[a])*.982,vy=(now[a+1]-was[a+1])*.982,vz=(now[a+2]-was[a+2])*.982;
          was[a]=now[a];was[a+1]=now[a+1];was[a+2]=now[a+2];
          now[a]+=vx+(wx*r-front.x*f)*step*step;now[a+1]+=vy-8.6*step*step;now[a+2]+=vz+(wz*r-front.z*f)*step*step}
        now.set(p0);
        for(let k=0;k<3;k++){
          for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const i=r*cols+c;if(r<rows-1)link(i,i+cols,L);if(c<cols-1)link(i,i+1,W*flare(r));if(r<rows-2)link(i,i+cols*2,L*2)}
          // Stay behind the man: an upright oval from neck to boots.
          for(let i=cols;i<count;i++){const a=i*3,t=Math.min(1,Math.max(0,(core.y-now[a+1])/Math.max(.2,core.y-seat.y))),cx=core.x+(seat.x-core.x)*t,cz=core.z+(seat.z-core.z)*t,x=now[a]-cx,z=now[a+2]-cz;
            const f=x*front.x+z*front.z,s=x*side.x+z*side.z,low=now[a+1]<seat.y?1.2:1,rf=.185*scale*low,rs=.25*scale*low,d=(f/rf)**2+(s/rs)**2;
            if(d<1&&d>1e-6){const k2=1/Math.sqrt(d),nf=f>0?-Math.abs(f*k2)*.2:f*k2,ns=s*k2,df=nf-f,ds=ns-s;now[a]+=front.x*df+side.x*ds;now[a+2]+=front.z*df+side.z*ds}
            // Keep the cloth draped below its own shoulder during acceleration.
            const ceiling=p0[i%cols*3+1]-.48*L*(i/cols|0);
            if(now[a+1]>ceiling)was[a+1]=now[a+1]=ceiling;
            if(now[a+1]<ground+.03){now[a+1]=ground+.03;was[a]+=(now[a]-was[a])*.5;was[a+2]+=(now[a+2]-was[a+2])*.5}}
        }
      }
      pos.set(now);geometry.attributes.position.needsUpdate=true;geometry.computeVertexNormals();
    },
    dispose(){mesh.removeFromParent();geometry.dispose();material.dispose()}};
}

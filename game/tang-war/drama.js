import * as T from 'three';
import { createGeneral } from './generals.js';
import { arts } from './arts.js';
import { cast } from './cast.js';
import { sculpted } from './sculpt.js';
import { createPoser, shoes } from './poses.js';

// A scene in the middle of a battle: people walk, look at each other and speak, and the camera
// decides what we see. The war stands still meanwhile. scenes.js says who does what.
const {sin,cos,PI,min,max,hypot,atan2,abs,random}=Math,$=id=>document.getElementById(id);
const ease=k=>k*k*(3-2*k),mix=(a,b,k)=>a+(b-a)*k;
const bend=(a,b)=>atan2(sin(b-a),cos(b-a));

export function createDrama({stage,rig,horseMat,camera,audio,fx,say,mood,rocks,open}){
  let script=null,shots=[],at=-1,t=0,len=0,done=null,black=0,blackTo=0,dolls=new Map(),units=[],id=1,speaker='',talkT=0,shot=null,lens=null,later=[],shakeK=0,clock=0,ending=false,marks={},stones=[];
  const lamp=new T.PointLight(0xffdcb4,0,9,1.4);stage.add(lamp);
  const still=(who)=>arts[who]?.idle||(cast[who].style==='spear'?'qiangIdle':cast[who].look.weapon==='shuo'?'qiangIdle':cast[who].look.weapon==='modao'?'azureIdle':'idle');
  const moves=(who)=>arts[who]?.run||(cast[who].look.weapon==='modao'?'azureRun':'run');
  const A=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler();
  const d={
    get t(){return t},fires:[],fx,audio,camera,marks,
    // Bring somebody on. yaw 0 looks south, PI looks north to the enemy.
    put(who,x,z,yaw=PI,{clip,y=0,like,...more}={}){
      let o=dolls.get(who);if(!o){const body=createGeneral(stage,rig,like||who,horseMat);o={who,body,poser:createPoser(rig,body.root,body.model),pose:'stand',wrung:[],x,z,yaw,y,flash:0,go:null,clip:null,look:null,head:0,nod:0,mounted:false,fresh:true};dolls.set(who,o)}
      Object.assign(o,{x,z,yaw,y,go:null,look:null,fresh:true,hide:false,armed:false,turn:undefined,pose:'stand',...more});d.play(who,clip);return o;
    },
    at:who=>dolls.get(who),
    off(...list){for(const w of list){const o=dolls.get(w);if(o){o.prop?.removeFromParent();o.body.dispose();dolls.delete(w)}}},
    play(who,clip,{loop=!clip,rate=1,from=0,fade=.22,hold}={}){const o=dolls.get(who);o.clip=clip?{clip,loop,rate,from,fade,hold,key:'d'+(++id)}:null},
    pose(who,name='stand'){dolls.get(who).pose=name},
    // The shoes, in somebody's hands.
    hold(who,color){const o=dolls.get(who);if(o.prop)o.prop.removeFromParent();o.prop=color===undefined?null:shoes(color);if(o.prop)stage.add(o.prop)},
    walk(who,x,z,speed=4.4,then){const o=dolls.get(who);o.go={x,z,speed,then}},
    face(who,to,fast){const o=dolls.get(who),p=typeof to==='string'?dolls.get(to):null;o.turn=p?atan2(p.x-o.x,p.z-o.z):to;if(fast){o.yaw=o.turn;o.fresh=true}},
    // Only the head and shoulders turn.
    look(who,to){dolls.get(who).look=to},
    // A body of soldiers. v: how they move.
    men(n,{x=0,z=0,cols=min(4,n),dx=1.3,dz=1.6,side=0,kind='spear',yaw=side?0:PI,state='stand',v=[0,0],y=0,jitter=.22,gait}={}){
      const L=[];for(let i=0;i<n;i++){const seed=((id*7919)%997)/97,k=Array.isArray(kind)?kind[i%kind.length]:kind,X=x+((i%cols)-(cols-1)/2)*dx+sin(seed*9)*jitter,Z=z+Math.floor(i/cols)*dz*(yaw>1?1:-1)+cos(seed*5)*jitter;
        L.push({id:id++,side,kind:k,k:{dur:1},state,x:X,z:Z,y:typeof y==='function'?y(X,Z):y,yaw:yaw+sin(seed*3)*.06,size:.97+seed*.006,seed,t:seed,flash:0,fade:1,vx:v[0],vz:v[1],gait:gait||hypot(...v)||4})}
      units.push(...L);return L;
    },
    clear(list){units=list?units.filter(u=>!list.includes(u)):[]},
    after(s,run){later.push({t:t+s,run})},
    // A boulder off the rim. hot: a cart of burning straw.
    drop(x,z,size=1,hot=false){const g=rocks();if(!g)return;const m=new T.InstancedMesh(g.shapes[stones.length%g.shapes.length],g.loose,1);m.setMatrixAt(0,new T.Matrix4());m.frustumCulled=false;m.castShadow=true;m.scale.setScalar(size);stage.add(m);stones.push({m,x0:19,y0:27+random()*6,z0:z-2+random()*4,x,z,size,hot,t:0,spin:3+random()*4})},
    shake(v){shakeK=max(shakeK,v)},black(v,now){blackTo=v;if(now)black=v},
    sky:(to,fast)=>mood(to,fast),doors:(v,now)=>open(v,now),
    // Ways to look at people. side: how far round from his face, in radians.
    near(who,side=.5,dist=1.7,h=1.55,fov=34,{up,off=.24,push=.12}={}){const o=dolls.get(who),a=o.yaw+side,T_=sculpted[who]?.tall||1.12;up??=1.50*T_;const x=o.x+sin(a)*dist,z=o.z+cos(a)*dist,lx=o.x+cos(a)*off,lz=o.z-sin(a)*off,f=(1-push);
      return {a:[x,o.y+h,z,lx,o.y+up,lz,fov],b:[o.x+sin(a)*dist*f,o.y+h,o.z+cos(a)*dist*f,lx,o.y+up,lz,fov]}},
    pair(a,b,side=1,dist=3.2,h=1.55,fov=36,{up=1.28,drift=.35}={}){const p=dolls.get(a),o=dolls.get(b),mx=(p.x+o.x)/2,mz=(p.z+o.z)/2,r=atan2(o.x-p.x,o.z-p.z)+PI/2*side,c=cos(r),s=sin(r);
      return {a:[mx+s*dist+c*drift,h,mz+c*dist-s*drift,mx,up,mz,fov],b:[mx+s*dist*.92-c*drift,h,mz+c*dist*.92+s*drift,mx,up,mz,fov]}},
    over(a,b,{dist=1.5,side=.55,h=1.72,fov=36,up=1.36}={}){const p=dolls.get(a),o=dolls.get(b),r=atan2(p.x-o.x,p.z-o.z),x=p.x+sin(r)*dist+cos(r)*side,z=p.z+cos(r)*dist-sin(r)*side;return {a:[x,h,z,o.x,up,o.z,fov],b:[x-sin(r)*.16,h,z-cos(r)*.16,o.x,up,o.z,fov]}}
  };
  function cut(i){
    at=i;t=0;later=[];shot=shots[i];if(!shot)return end();
    blackTo=shot.out||shot.hold?1:0;d.fires=[];shot.enter?.(d);
    const c=typeof shot.cam==='function'?shot.cam(d):shot.cam;lens=c?(Array.isArray(c)?{a:c[0],b:c[1]||c[0]}:c):lens;
    if(shot.fade)black=1;
    const art=$('drart');if(shot.art){if(!shot.continueArt||shots[i-1]?.art!==shot.art||!art.classList.contains('on')){art.style.backgroundImage=`url(art/${shot.art}.webp), url(art/four.webp)`;art.className='';void art.offsetWidth;art.className='on '+(shot.pan||'')}}else art.className='';
    $('drtitle').className=shot.title?'on':'';if(shot.title){$('drbig').textContent=shot.title[0];$('drsmall').textContent=shot.title[1]}
    const L=shot.line;speaker=L?.[0]||'';const said=L?say(...L,shot.wait||0):(say(''),0);talkT=said;len=max(shot.time||0,L?said+(shot.wait||0)+(shot.rest??.45):0,1);
    shot.sound?.(d);
  }
  function end(){if(ending||!script)return;ending=true;black=1;audio.hush();say('');$('drart').className='';$('drtitle').className='';
    const f=done,s=script;s.leave?.(d);for(const o of dolls.values()){o.prop?.removeFromParent();o.body.dispose()}dolls.clear();lamp.intensity=0;for(const r of stones)stage.remove(r.m);stones=[];units=[];script=null;document.body.classList.remove('drama');$('drblack').style.opacity=0;f?.()}
  return {
    d,get on(){return !!script},get fires(){return [...d.fires,...stones.filter(r=>r.hot).map(r=>({x:r.m.position.x,y:r.m.position.y-.2,z:r.m.position.z,r:r.size*1.1}))]},get field(){return {units,time:clock,scene:true}},
    get who(){return lens?{x:lens.b[3],z:lens.b[5]}:{x:0,z:0}},
    play(s,finish){script=s;done=finish;ending=false;shots=s.shots;units=[];marks={};d.marks=marks;black=1;document.body.classList.add('drama');s.set?.(d);cut(0)},
    next(){if(!script||t<.25)return;cut(at+1)},skip(){end()},
    get shot(){return at},jump(i){cut(i)},
    update(dt){
      if(!script)return;t+=dt;clock+=dt;
      for(const l of later.filter(l=>l.t<=t)){later.splice(later.indexOf(l),1);l.run(d)}
      shot.step?.(d,t,dt);
      for(const r of stones){r.t+=dt;const k=min(1,r.t/1.15),roll=max(0,r.t-1.15);r.m.position.set(mix(r.x0,r.x,k)-min(1.6,roll*2.4),mix(r.y0,r.size*.4,k*k)+1.1*abs(sin(min(PI,roll*5)))*(roll<.63?1:0),mix(r.z0,r.z,k));if(roll<.7){r.m.rotation.x+=dt*r.spin;r.m.rotation.z+=dt*r.spin*.7}
        if(r.hot&&roll<3){const p=r.m.position;for(let i=0;i<2;i++)fx.ember(p.x,p.y+.5,p.z);fx.flash(p.x+random()-.5,p.y+.4,p.z,2.2*r.size,[1,.45,.12],.2);if(random()<.4)fx.smoke(p.x,p.y,p.z)}
        if(k===1&&!r.hit){r.hit=true;fx.quake(r.x,r.z,3.2*r.size,{heavy:true});fx.dust(r.x,r.z,24,{speed:6,size:1,grow:4,up:4});if(r.hot)fx.pillar(r.x,r.z,{r:2,tall:7,life:.8,color:[1,.42,.1]});d.shake(.7);
          for(const u of units)if(!u.y&&u.state==='run'&&hypot(u.x-r.x,u.z-r.z)<2.6*r.size){u.state='down';u.t=0;u.vx=u.vz=0}}}
      for(const u of units){u.t+=dt;u.x+=u.vx*dt;u.z+=u.vz*dt}
      for(const o of dolls.values()){
        let action='act';
        if(o.go){const x=o.go.x-o.x,z=o.go.z-o.z,r=hypot(x,z),s=o.go.speed*dt;if(r<=s){o.x=o.go.x;o.z=o.go.z;const f=o.go.then;o.go=null;f?.(d)}else{o.x+=x/r*s;o.z+=z/r*s;o.turn=atan2(x,z);action='run'}}
        if(o.turn!==undefined){o.yaw+=bend(o.yaw,o.turn)*min(1,dt*(o.go?12:6))}
        const b=o.body;for(const [B,k] of o.wrung)B.quaternion.copy(k);o.wrung.length=0;
        if(o.clip&&!o.go)b.play(o.clip.clip,{loop:o.clip.loop,rate:o.clip.hold!==undefined&&t>0&&o.clip.seen>o.clip.hold?0.0001:o.clip.rate,from:o.clip.from,fade:o.clip.fade,key:o.clip.key}),o.clip.seen=(o.clip.seen||0)+dt;
        else if(action==='run'&&!o.mounted)b.travel(o.go.speed,moves(o.who),!!o.armed);
        else if(action==='run')b.play('idle',{loop:true,fade:.15});
        else{action='idle';b.play(still(o.who),{loop:true,fade:.25})}
        o.beat=clock+o.who.length;b.show(!o.hide);b.wield(!!o.armed||!!o.clip);b.update(o.clip||o.go||o.armed&&!o.posed||o.mounted?Object.assign(Object.create(o),{pose:''}):o,dt,{action,yaw:o.yaw,height:o.y,mounted:o.mounted,reset:o.fresh});o.fresh=false;
        // He who speaks moves his head with the words; he who listens looks at him.
        const busy=o.who===speaker&&t<talkT+(shot.wait||0)&&t>(shot.wait||0);o.nod+=((busy?1:0)-o.nod)*min(1,dt*7);
        const to=typeof o.look==='string'?dolls.get(o.look):o.look,aim=to?max(-.85,min(.85,bend(o.yaw,atan2(to.x-o.x,to.z-o.z)))):0,lift=to?.y!==undefined&&typeof o.look!=='string'?-max(-.3,min(.75,atan2(to.y-1.6,hypot(to.x-o.x,to.z-o.z)))):o.tilt||0;
        o.head+=(aim-o.head)*min(1,dt*5);o.up=(o.up||0)+(lift-(o.up||0))*min(1,dt*4);
        const n=o.nod,w=clock+o.who.length*1.7,x=o.up+n*(.045*sin(w*6.1)+.035*sin(w*9.7+1))+.012*sin(w*1.1),y=o.head+n*.05*sin(w*3.3)+.02*sin(w*.7),z=n*.035*sin(w*4.3+2);
        for(const [bone,k] of [['C_Neck',.45],['C_Head',.55],['C_UpperChest',.18]]){const B=rig.bone(b.model,bone);if(!B)continue;o.wrung.push([B,B.quaternion.clone()]);B.parent.getWorldQuaternion(q);A.set(0,1,0).applyQuaternion(b.root.getWorldQuaternion(new T.Quaternion()));
          const right=new T.Vector3(1,0,0).applyQuaternion(b.root.getWorldQuaternion(new T.Quaternion())),inv=q.clone().invert();
          B.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(A.applyQuaternion(inv).normalize(),y*k)).premultiply(new T.Quaternion().setFromAxisAngle(right.applyQuaternion(inv).normalize(),x*k)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),z*k))}
      }
      for(const o of dolls.values())if(o.prop){const L=rig.bone(o.body.model,'L_Hand').getWorldPosition(new T.Vector3()),R=rig.bone(o.body.model,'R_Hand').getWorldPosition(A);o.prop.position.copy(L).lerp(R,.5).add(new T.Vector3(sin(o.yaw)*.07,.035,cos(o.yaw)*.07));o.prop.rotation.set(-.25,o.yaw+PI,0)}
      if(lens){const k=ease(min(1,t/max(len,shot.glide||0))),c=lens.a.map((v,i)=>mix(v,lens.b[i]??v,k)),w=clock,h=.006*(shot.hand??1);shakeK=max(0,shakeK-dt*1.1);const s=h+shakeK*shakeK*.16;
        camera.position.set(c[0]+s*(sin(w*1.3)+.5*sin(w*2.9+1)+shakeK*3*sin(w*47)),c[1]+s*(sin(w*1.7+2)+.5*sin(w*3.3)+shakeK*3*sin(w*53+1)),c[2]+s*sin(w*1.1+4));
        if(shot.follow){const o=dolls.get(shot.follow);A.set(o.x,o.y+c[4],o.z)}else A.set(c[3],c[4],c[5]);camera.lookAt(A);const reach=hypot(A.x-camera.position.x,A.z-camera.position.z);lamp.position.copy(camera.position).add(new T.Vector3(cos(camera.rotation.y)*-.9,.7,sin(camera.rotation.y)*.9));lamp.intensity=shot.lamp??max(0,min(1,(6-reach)/3))*5;if(camera.fov!==c[6]){camera.fov=c[6]||40;camera.updateProjectionMatrix()}}
      black+=(blackTo>black?1:-1)*min(abs(blackTo-black),dt*(shot.dark||2.6));if(shot.out&&t<len-.5)black=min(black,max(0,1-t*2.6)*(shot.fade?1:0));$('drblack').style.opacity=black;
      if(t>=len)cut(at+1);
    }
  };
}

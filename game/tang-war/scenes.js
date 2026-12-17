import { rim } from './gorge.js';

// The scenes. Every shot: cam (or art, a painting), line [who, words, face], what the people do.
// Faces: 0 calm, 1 smile, 2 worried, 3 shouting, 4 tears. Words must match voice/*.json to be heard.
const {sin,cos,PI,random}=Math;
const fallen=(d,n,x,z,side=0,r=9)=>{for(const u of d.men(n,{x,z,side,cols:5,dx:r/3,dz:r/3,jitter:1.6,kind:['spear','blade','guard']})){u.state='down';u.t=2;u.yaw=random()*6.3;u.dead=false}};
const blaze=(d,list)=>{d.fires=list.map(([x,z,r=2])=>({x,z,r:r*.62}));for(const [x,z,r=2] of list){if(random()<.35)d.fx.ember(x+(random()-.5)*r*1.6,.5+random()*2,z);if(random()<.10)d.fx.smoke(x+(random()-.5)*r,1.8+random(),z)}};

export const scenes={
  // 照月 walks into an army that is already marching.
  meet:{music:'map',shots:[
    {title:['潼關','西元 756 年，六月'],time:6,fade:true,glide:7,cam:[[-11,1.6,60,1,3.4,112,40],[-8,6.2,66,1,2.6,104,40]],
      enter(d){d.men(64,{x:-.8,z:84,cols:4,dx:1.5,dz:1.7,kind:['spear','spear','guard','blade'],state:'run',v:[0,-2.5],gait:2.9});d.men(6,{x:-5,z:80,cols:2,dx:2.4,dz:3.6,kind:'rider',state:'run',v:[0,-2.5],gait:4});
        d.put('yue',4.6,108);d.walk('yue',4.6,76,5.2)},sound(d){d.audio.play('horn',{gain:.5,rate:.9});d.audio.play('drum',{gain:.5,delay:1.2})}},
    {line:['yue','請問，有沒有看到我弟弟？他叫阿七！',2],cam:[[2.7,1.25,69.5,4.4,1.45,84,32],[3.1,1.4,71.5,4.5,1.5,78,32]],enter(d){d.put('yue',4.6,88);d.walk('yue',4.6,74.6,4.2)}},
    {line:['chuan','這裡是軍隊。你不能進來。',0],enter(d){d.put('yue',4.6,74.6,PI,{pose:'worry'});d.put('chuan',4.9,70.4,0,{pose:'halt'});d.walk('chuan',4.7,72.6,2.4,()=>d.face('chuan','yue'));d.look('yue','chuan')},cam:d=>d.pair('yue','chuan',1,3.7,1.5,36)},
    {line:['yue','他的鞋子破了。我只要把鞋給他，就走。',2],enter(d){d.pose('yue','give');d.hold('yue',0x2b2430);d.pose('chuan','stand')},cam:d=>d.over('chuan','yue')},
    {line:['chuan','阿七？……他在最前面。',2],rest:.9,enter(d){d.look('chuan','yue');d.after(1.2,()=>d.look('chuan',{x:40,z:64}))},cam:d=>d.near('chuan',.5)},
    {line:['chuan','跟緊我，別走散。',0],rest:1.3,cam:[[5.4,2,81,2.5,1.5,50,42],[5.2,2.3,79.6,2,1.5,50,42]],enter(d){d.hold('yue');d.put('chuan',4.5,72.2,PI,{armed:true});d.put('yue',5.6,74.8);d.after(.5,()=>{d.walk('chuan',2.2,46,5.4);d.after(.5,()=>d.walk('yue',3.4,48,5.4))})},out:true}
  ]},
  // The shoes are the whole reason she came.
  shoes:{music:'map',shots:[
    {line:['qi','姊？你怎麼來了！',1],wait:1.1,fade:true,enter(d){fallen(d,9,-3,-13,1);d.men(8,{x:-5,z:4,cols:4,dx:2.2,kind:['spear','guard']});d.put('qi',1.4,-7.4,0,{pose:'hips'});d.put('yue',-1.4,2.5);d.walk('yue',1.1,-5.9,4.8,()=>{d.face('yue','qi');d.pose('yue','worry');d.pose('qi','reach')});d.look('qi','yue')},cam:[[-2.2,1.5,-9.6,.9,1.35,-4.6,38],[-1.8,1.5,-9,1.2,1.35,-6,38]]},
    {line:['yue','鞋子。你的破了。',4],rest:.8,enter(d){d.pose('yue','give');d.hold('yue',0x2b2430)},cam:d=>d.near('yue',-.42,1.75,1.6,36,{up:1.36})},
    {line:['qi','剛剛好！舊的，你先幫我拿著。',1],wait:.9,rest:1.3,art:'story/tie',sound(d){d.audio.play('jade',{gain:.4})}},
    {line:['chuan','阿七，帶你姊姊到後面去。',0],cam:d=>d.near('chuan',.4,1.7),enter(d){d.hold('yue',0x6b5138);d.put('chuan',3.8,-4.2,-2.4);d.look('chuan','qi');d.face('qi','chuan',true);d.face('yue','chuan',true)}},
    {line:['qi','不要。我跟隊長一起走。',0],enter(d){d.pose('qi','fist')},cam:d=>d.near('qi',-.35)},
    {line:['yue','那我也一起。',1],rest:.7,cam:d=>d.near('yue',.45)},
    {time:2.6,out:true,sound(d){d.audio.play('horn',{gain:.6})},enter(d){for(const [w,x,z] of [['chuan',0,-8],['qi',2.2,-6.8],['yue',-2,-6.4]]){d.put(w,x,z,PI,{armed:true});d.walk(w,x*1.4,-44,6)}d.men(18,{x:0,z:0,cols:6,dx:2.6,kind:['spear','guard','blade'],state:'run',v:[0,-5],gait:5})},cam:[[-3.2,.7,-11.5,.6,1.5,-3,44],[-3.6,1.2,-12.5,.4,1.6,-22,44]]}
  ]},
  // 靈寶. The wall they walked beside was never empty.
  trap:{music:'night',leave(d){d.sky('smoke',true)},shots:[
    {line:['chuan','山上全部都是人……',2],wait:.9,rest:.5,fade:true,enter(d){for(const [w,x,z] of [['chuan',0,-8],['qi',1.9,-6.4],['yue',-1.9,-6.2]])d.put(w,x,z);d.men(20,{x:-1,z:-1,cols:5,dx:2.1,kind:['spear','guard','blade']});
      d.after(.4,()=>{d.look('chuan',{x:24,y:26,z:-30});d.look('qi',{x:24,y:26,z:-30});d.look('yue',{x:24,y:26,z:-30})})},cam:d=>d.near('chuan',-.5,1.8,1.3)},
    {time:3.4,glide:2.6,sound(d){d.audio.duck(.15,3,1);d.audio.play('wood',{gain:.4,delay:1.6});d.audio.play('rise',{gain:.5,rate:.7,delay:.6})},enter(d){d.marks.up=[];for(let z=-46;z<16;z+=.95){const r=rim(z);const [u]=d.men(1,{x:r.x+.9+.5*sin(z*3),z,y:r.y-.95,side:1,kind:['spear','blade','archer','guard'][Math.floor(Math.abs(z*7))%4],yaw:-PI/2});d.marks.up.push(u)}},cam:[[-9,1.5,4,4,3,-14,44],[-9,1.5,4,21,31,-18,34]]},
    {line:['cui','放。',0],wait:1.1,rest:1.1,art:'story/order',pan:'fast'},
    {time:2,art:'story/trap',pan:'down',enter(d){d.sky('smoke')},sound(d){d.audio.play('stone',{gain:1,rate:.6});d.audio.play('boom',{gain:.9,rate:.7,delay:.2});d.audio.play('charge',{gain:.8})}},
    {time:3.1,cam:[[-7,1.1,6,8,13,-12,52],[-7.6,1.3,7.4,2,3,-12,52]],sound(d){for(let i=0;i<5;i++)d.audio.play(i%2?'boom':'stone',{gain:.9,rate:.6+random()*.4,delay:.6+i*.45})},
      enter(d){d.off('cui','chuan','qi','yue');d.clear();d.men(26,{x:-1,z:-2,cols:6,dx:2.4,dz:2.4,kind:['spear','guard','blade'],state:'run',v:[0,4.6],yaw:0,gait:5});
        for(let i=0;i<11;i++)d.after(i*.2,()=>d.drop(-11+random()*20,-26+random()*24,.8+random()*1.1,i%3===1))},
      step(d){blaze(d,[[-8,-20,3],[3,-24,4],[9,-16,3],[-2,-30,5]])}},
    {line:['wang','中計了！快退！快退！',3],enter(d){d.put('wang',-3,-6,0,{pose:'signal'})},step(d){blaze(d,[[-7,-14,3],[0,-16,3],[-3,-18,4]])},cam:d=>d.near('wang',.4,1.8,1.5,38),sound(d){d.audio.play('roar',{gain:.5})}},
    {line:['yue','阿七，過來！',3],rest:.6,enter(d){d.put('yue',1,-4,0,{pose:'reach'});d.look('yue',{x:4,z:-1})},step(d){blaze(d,[[4,-14,3],[-1,-15,3]])},cam:d=>d.near('yue',.5)},
    {time:2,out:true,enter(d){for(const [w,x,z] of [['chuan',.2,-12],['qi',2.2,-10],['yue',1.4,-8.4]]){d.put(w,x,z,0,{armed:true});d.walk(w,x-1,24,6.4)}d.men(22,{x:-2,z:-8,cols:6,dx:2.5,kind:['spear','guard','blade'],state:'run',v:[0,5.8],yaw:0,gait:6})},step(d){blaze(d,[[-8,-20,3],[3,-22,4],[9,-18,3],[-2,-24,4]])},cam:[[-1.8,1,2,1,1.4,-12,46],[-2.4,1,5,1,1.4,-6,46]]}
  ]},
  // He gives away the last horse.
  stand:{music:'night',set(d){d.sky('smoke',true)},shots:[
    {line:['chuan','只剩一匹馬了。阿七，你上去。',2],wait:.7,fade:true,enter(d){fallen(d,14,-2,52);fallen(d,8,4,66,1);d.marks.horse=d.men(1,{x:2.4,z:63.4,kind:'horse',yaw:.5,jitter:0})[0];d.put('chuan',.3,62.6,.5,{pose:'hurt'});d.put('qi',1.2,64.2,-2.6,{pose:'worry'});d.look('qi','chuan');d.look('chuan','qi')},
      step(d){blaze(d,[[-9,46,4],[4,40,5],[11,50,3]])},cam:[[-2.6,1.4,67.4,1.2,1.25,61,40],[-2.2,1.4,66.6,1.2,1.25,61.6,40]]},
    {line:['qi','隊長，你流血了。你騎。',4],step(d){blaze(d,[[-9,46,4],[4,40,5]])},enter(d){d.face('qi','chuan',true);d.pose('qi','stand')},cam:d=>d.over('chuan','qi')},
    {line:['chuan','這是命令！',3],enter(d){d.pose('chuan','fist')},step(d){blaze(d,[[-6,50,4],[4,44,5]])},cam:d=>d.near('chuan',-.4)},
    {line:['qi','幫我跟我姊說，鞋子很合腳。',4],wait:1,rest:1,art:'story/horse',sound(d){d.audio.duck(.2,5,2);d.audio.play('neigh',{gain:.35,delay:.2})}},
    {time:1.5,enter(d){d.clear([d.marks.horse]);d.put('chuan',.6,60,0,{mounted:true});d.walk('chuan',2.4,92,13);d.put('qi',-1.6,61.4,0);d.audio.play('neigh',{gain:.8})},step(d){blaze(d,[[-9,46,4],[4,40,5]])},cam:[[4.2,1,71,.8,1.7,60,42],[4.4,1,71,2,1.7,70,42]]},
    {line:['chuan','阿七！',3],rest:.7,art:'story/back',pan:'fast'},
    {time:3.2,sound(d){d.audio.duck(.06,9,2)},enter(d){d.off('chuan');d.put('qi',0,62,PI,{armed:true});d.marks.horde=d.men(46,{x:0,z:6,cols:12,dx:2.5,dz:3.4,side:1,kind:['rider','rider','rider','spear'],state:'run',v:[0,3.2],yaw:0,gait:7})},step(d,t){blaze(d,[[-12,36,4],[12,34,4],[-6,20,5],[7,16,5]]);if(random()<.1)d.audio.play('thump',{gain:.3,rate:.6})},cam:[[.9,1.25,65.4,-.4,1.7,30,38],[1.5,1.5,67.6,-.4,1.8,30,38]]},
    {line:['qi','來啊！我不怕你們！',3],wait:.5,rest:.3,step(d){blaze(d,[[-9,70,3],[6,72,3]])},cam:d=>d.near('qi',.75,1.8,1.5)},
    {time:1.5,enter(d){d.walk('qi',0,40,6.5);for(const u of d.marks.horde||[])u.vz=9},step(d){blaze(d,[[-12,36,4],[12,34,4]])},cam:[[1.4,1.1,66,-.2,1.5,44,40],[1.4,1.1,65,-.2,1.5,44,40]]},
    {time:2.6,art:'story/stand',pan:'fast',sound(d){d.audio.play('roar',{gain:.7});d.audio.play('charge',{gain:.6})}},
    {time:2.4,enter(d){d.off('qi');d.clear();d.black(1,true)},dark:9,sound(d){d.audio.duck(0,2.2,2)},hold:true},
    {line:['cui','有個小兵，一個人擋了我一百匹馬。',0],wait:1,fade:true,enter(d){d.put('cui',-.2,63,0,{mounted:true});d.walk('cui',-.2,68.4,1.7);d.men(34,{x:0,z:60,cols:9,dx:2.1,dz:2,side:1,kind:['spear','guard','blade'],yaw:0,state:'run',v:[0,1.1],gait:2.2});d.put('yue',.8,79.5,PI,{pose:'worry'});d.put('chuan',-1.8,80.2,PI,{pose:'hurt'})},step(d){blaze(d,[[-10,56,4],[9,54,4],[0,48,5]])},cam:[[3.6,1.3,73.6,-.2,2,65,36],[3.1,1.5,73.2,-.2,2.15,67.6,32]]},
    {line:['cui','鞋子，倒是新的。',1],rest:.9,art:'story/lift'},
    {line:['yue','你說什麼？',2],rest:1.1,cam:d=>d.near('yue',.35,1.75,1.55,32,{push:.15})},
    {time:1.5,out:true,enter(d){d.look('chuan','yue')},sound(d){d.audio.play('taiko',{gain:1});d.audio.play('taiko',{gain:1,delay:.35})},step(d){blaze(d,[[-10,56,4],[9,54,4],[0,48,5]])},cam:d=>({a:[2.4,1.7,83.4,-.2,1.5,69,40],b:[1.9,1.6,82.6,-.2,1.5,69,36]})}
  ]}
};

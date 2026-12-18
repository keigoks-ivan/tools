import { rim } from './gorge.js';

// The scenes. Every shot: cam (or art, a painting), line [who, words, face], what the people do.
// Faces: 0 calm, 1 smile, 2 worried, 3 shouting, 4 tears. Words must match voice/*.json to be heard.
const {sin,cos,PI,random}=Math;
const WH=9.6;// 雍丘: the walk on top of the wall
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
  ]},
  // 長安. Home, and a stranger with two swords in the doorway.
  home:{music:'map',shots:[
    {title:['長安','西元 756 年，七月。燕軍進城之後'],time:6.4,fade:true,glide:7,cam:[[7,17,67,-1,5,0,46],[2.6,2.1,58.5,-1.6,2.5,10,42]],enter(d){d.put('yue',-2.6,63);d.put('chuan',-.9,64.4);d.walk('yue',-4.6,45.4,2.7);d.walk('chuan',-2.6,46.6,2.7)},sound(d){d.audio.play('wood',{gain:.3,delay:2.2})}},
    {line:['yue','麵攤還在。阿七？阿七，你在嗎？',2],rest:.8,cam:[[-9.6,1.5,44.6,-5,1.4,43.4,36],[-9.2,1.5,44.1,-5.2,1.42,42.9,34]],enter(d){d.put('chuan',-2.4,45.8,-2.4);d.put('yue',-4.2,45);d.walk('yue',-5.5,42.7,2,()=>{d.face('yue',-1.9);d.pose('yue','worry')})}},
    {line:['chuan','別過去。裡面有人。',0],enter(d){d.put('chuan',-3.2,43.6,1.9,{pose:'halt'});d.look('chuan',{x:11,z:38});d.look('yue','chuan')},cam:d=>d.near('chuan',.45)},
    {line:['hong','站住！你們是來抓人的，還是來救人的？',3],enter(d){d.put('hong',9.4,36.4,-1,{armed:true});d.walk('hong',2,41.4,6.5,()=>{d.face('hong','yue');d.at('hong').armed=true});d.put('yue',-2.2,43.2);d.face('yue','hong',true);d.look('yue','hong');d.face('chuan','hong',true)},cam:[[-4.2,1.75,45.2,3.6,1.3,39.6,40],[-3.9,1.7,44.7,2.2,1.4,41.2,34]]},
    {line:['yue','我……我是來開店的。這是我家的麵攤。',2],enter(d){d.pose('yue','worry');d.put('chuan',-4.4,45.4,2.2);d.look('chuan','hong')},cam:d=>d.near('yue',-.4)},
    {line:['hong','你就是照月？小孩天天在吵，說要吃你的麵！',1],enter(d){d.at('hong').armed=false;d.pose('hong','hips');d.look('hong','yue')},cam:d=>d.near('hong',.42)},
    {line:['chuan','這麼多小孩。都是你一個人藏的？',2],rest:.8,enter(d){d.marks.kids=d.men(9,{x:9.2,z:35.4,cols:3,dx:1.1,dz:1.1,kind:'folk',yaw:-1,jitter:.5});d.marks.kids.forEach((u,i)=>u.size=.58+.05*(i%4));d.put('chuan',3.4,38.8,1.9);d.look('chuan',{x:9,y:1,z:35});d.off('yue')},cam:[[1.6,1.7,41,8.4,.75,36,40],[2.4,1.45,40.2,8.6,.72,35.8,36]]},
    {line:['hong','我有兩把刀，夠了。現在多了你們，更夠。',1],enter(d){d.put('hong',3.6,40.4,-2.2,{pose:'proud'});d.face('hong','chuan',true)},cam:d=>d.near('hong',-.45)},
    {line:['hong','小孩都進去。門關好，別出聲。',0],rest:.7,enter(d){d.pose('hong','point');d.face('hong',1.7,true);for(const u of d.marks.kids){u.state='run';u.vx=2.2;u.vz=.5*(.5-random());u.yaw=PI/2;u.gait=3}},cam:[[1.4,1.5,42.2,7.6,1,37.4,40],[1.8,1.5,42,8.4,1,37.2,38]]},
    {time:3,out:true,sound(d){d.audio.play('horn',{gain:.6,rate:.82});d.audio.play('taiko',{gain:.8,delay:.7})},enter(d){d.clear();d.put('hong',0,35,PI,{armed:true});d.put('yue',-2.2,36.4,PI,{armed:true});d.put('chuan',2.2,36.4,PI,{armed:true});d.men(44,{x:0,z:2,cols:9,dx:2,dz:2.2,side:1,kind:['spear','guard','blade'],state:'run',v:[0,3.6],yaw:0,gait:5})},cam:[[2.4,.75,41.4,-.2,1.9,20,44],[-2.2,1.1,41.4,-.2,1.9,20,40]]}
  ]},
  // The one she came to free does not want her help.
  cage:{music:'night',shots:[
    {line:['po','別碰我！你跟他們是一夥的！你看看你的臉！',3],wait:.8,rest:.9,fade:true,art:'story/caged',pan:'fast'},
    {line:['hong','王婆婆。你每天早上，都跟我買胡餅。',4],wait:.9,enter(d){d.put('hong',0,12,PI);d.put('yue',-2.4,14.2,2.6);d.look('yue','hong')},cam:d=>d.near('hong',.42,1.75,1.55,32)},
    {line:['hong','先出來。出來了，再罵我。',1],rest:.8,enter(d){d.pose('hong','fist')},cam:d=>d.near('hong',-.38,1.7,1.5,34)},
    {time:2.6,out:true,sound(d){d.audio.play('taiko',{gain:.9})},enter(d){d.put('hong',0,12,PI,{armed:true});d.walk('hong',-1,-8,7);d.put('yue',-2.4,13,PI,{armed:true});d.walk('yue',-5,-6,6.6);d.men(24,{x:0,z:-12,cols:8,dx:2.4,side:1,kind:['guard','spear','blade'],yaw:0})},cam:[[2.2,.9,16.6,-.6,1.5,0,44],[2,1,15,-.8,1.5,-6,44]]}
  ]},
  // The governor works for the enemy. That is the plan.
  cuig:{music:'map',shots:[
    {line:['chuan','京兆尹大人。你在幫燕軍做事。',0],wait:.8,fade:true,enter(d){d.put('cuig',0,1.4,0);d.put('su',-1.7,-.2,0);d.men(6,{x:.4,z:-1.8,cols:3,dx:1.5,kind:['guard','spear'],yaw:0});d.put('chuan',.9,5.4,PI);d.put('hong',2.8,5.8,-2.8);d.put('yue',-1.4,6,2.9);for(const w of ['chuan','hong','yue'])d.look(w,'cuig');d.look('cuig','chuan')},cam:[[4.6,1.8,9.2,0,1.4,2,40],[3.7,1.7,9,0,1.4,2,36]]},
    {line:['cuig','對。所以燕軍的門，只有我叫得開。',0],cam:d=>d.near('cuig',.4)},
    {line:['yue','我們為什麼要相信你？',2],cam:d=>d.near('yue',-.42)},
    {line:['cuig','孫孝哲已經在抓我了。今天晚上不走，我也走不了。',2],wait:.5,rest:.5,art:'story/list'},
    {line:['hong','好。那就一起走。',1],enter(d){d.look('hong','cuig');d.pose('hong','hips')},cam:d=>d.near('hong',.4)},
    {line:['cuig','往西走，開遠門。先把這條街的燕兵趕走！',3],rest:.6,out:true,enter(d){d.face('cuig',-2.6);d.pose('cuig','point')},cam:d=>d.over('chuan','cuig',{dist:1.7})}
  ]},
  // They line up to welcome him.
  gate:{music:'night',set(d){d.sky('curfew',true);d.doors(0,true)},leave(d){d.doors(1,true)},shots:[
    {line:['su','京兆尹來巡門了！開門！',3],wait:1.5,rest:.5,fade:true,glide:5,enter(d){d.marks.guard=d.men(24,{x:0,z:-99,cols:8,dx:2.1,dz:1.8,side:1,kind:['spear','guard'],yaw:0});d.put('su',-1.6,-79,PI);d.put('cuig',0,-76.4,PI);d.put('hong',2,-72.6,PI);d.put('yue',-2.2,-72.4,PI);d.put('chuan',.2,-70.8,PI);d.walk('su',-1.6,-84,1.6,()=>d.pose('su','signal'));d.walk('cuig',0,-82,1.6)},cam:[[5.4,3.4,-62,0,6.4,-104,46],[4.2,2.1,-70,0,4.6,-104,42]]},
    {line:['yancap','快！快排好！迎接大人！',3],wait:.3,rest:.5,sound(d){d.audio.play('thump',{gain:.5,delay:.4})},enter(d){d.clear();for(const s of [-1,1]){const L=d.men(10,{x:s*1.5,z:-95,cols:1,dx:1,dz:1.25,side:1,kind:['spear','guard'],yaw:-s*PI/2,state:'run',v:[s*1.35,0],gait:3});d.after(1.15,()=>L.forEach(u=>{u.state='stand';u.vx=0}))}d.off('hong','yue','chuan');d.put('cuig',0,-84,PI);d.put('su',-1.7,-84.4,PI)},cam:[[3.8,2.6,-80.4,0,1.4,-98,44],[3,2.1,-81.4,0,1.5,-98,40]]},
    {line:['cuig','門，開大一點。',0],rest:.5,enter(d){d.face('cuig',PI,true)},cam:d=>d.near('cuig',-.5,1.8,1.5)},
    {line:['yancap','是！大人請！',1],time:4,sound(d){d.audio.play('wood',{gain:.8,rate:.5});d.audio.play('stone',{gain:.4,rate:.5,delay:.5})},enter(d){d.doors(1);d.walk('cuig',0,-92,1.8);d.walk('su',-1.6,-91,1.8)},cam:[[-2.6,1.2,-78.6,0,3,-106,44],[-1.6,1.4,-83,0,2.8,-106,42]]},
    {line:['cuig','很好。',0],wait:.9,rest:1.1,art:'story/patrol',sound(d){d.audio.duck(.05,4,1)}},
    {line:['cuig','動手！',3],rest:.9,art:'story/draw',pan:'fast',sound(d){d.audio.play('steel',{gain:.8});d.audio.play('taiko',{gain:1});d.audio.play('roar',{gain:.6,delay:.5})}}
  ]},
  // Whose street is she from?
  sun:{music:'night',set(d){d.sky('curfew',true);d.doors(1,true)},shots:[
    {line:['sun','賣布的，賣餅的，賣麵的。也想走？',0],wait:1.6,fade:true,glide:5.5,sound(d){d.audio.play('neigh',{gain:.35});d.audio.play('drum',{gain:.5,delay:.5})},enter(d){d.put('sun',0,-40,PI,{mounted:true});d.walk('sun',0,-55,2.6);d.men(44,{x:0,z:-43,cols:9,dx:2.2,dz:2.3,side:1,kind:['rider','spear','guard','blade'],yaw:PI,state:'run',v:[0,-2.4],gait:3});d.put('hong',0,-73,0,{armed:true});d.put('yue',-2.8,-75.6,0,{armed:true});d.put('chuan',3.6,-75.4,0,{armed:true})},cam:[[2.4,1.4,-79.4,-.2,2.2,-50,40],[1.8,1.6,-78.6,-.2,2,-54,34]]},
    {line:['sun','紅頭髮的。看你的臉，你跟我們才是一樣的人。過來，我不殺你。',1],rest:.8,art:'story/offer'},
    {line:['po','她是我們這條街的！誰都不准動她！',3],wait:.4,rest:.6,art:'story/ours',pan:'fast',sound(d){d.audio.duck(.1,3,1)}},
    {time:3,enter(d){d.put('po',1.5,-72.4,0,{pose:'halt'});d.put('hong',0,-73.4,0);d.look('hong','po');const L=d.men(16,{x:0,z:-84,cols:8,dx:1.5,dz:1.4,kind:'folk',yaw:0,state:'run',v:[0,3],gait:3});d.after(2.4,()=>L.forEach(u=>{u.state='stand';u.vz=0}))},cam:[[-1.8,1.3,-68.4,.6,1.4,-75,42],[-2.6,1.7,-66.6,.2,1.4,-75,44]]},
    {line:['hong','聽到了嗎？我是長安人。',4],wait:.7,rest:1.1,enter(d){d.off('po');d.clear();d.men(14,{x:0,z:-84,cols:7,dx:1.9,kind:'folk',yaw:0});d.put('hong',0,-72.6,0,{pose:'proud'});d.look('hong',{x:0,z:-40})},cam:d=>d.near('hong',.35,1.65,1.5,32,{push:.18})},
    {line:['sun','把他們全部抓回來！',3],out:true,sound(d){d.audio.play('horn',{gain:.7,rate:.8});d.audio.play('charge',{gain:.6,delay:.4})},enter(d){d.off('po');d.clear();d.put('hong',.2,-72,0,{armed:true});d.men(30,{x:0,z:-50,cols:9,dx:2.2,dz:2.2,side:1,kind:['spear','blade','guard'],yaw:PI,state:'run',v:[0,-5.4],gait:6})},cam:[[2.2,1,-77.4,0,1.9,-50,42],[1.8,1.2,-76.4,0,1.9,-52,38]]}
  ]},
  // 雍丘. The doctor's daughter, the straw men, and a magistrate who will not stop smiling.
  straw:{music:'night',set(d){d.doors(0,true)},shots:[
    {title:['雍丘','西元 756 年，秋天。被圍的第四十天'],time:6.6,fade:true,glide:7,cam:[[-18,2,18,-6,6.4,48,46],[-11,3.2,26,-4,7.6,48,42]],
      enter(d){d.marks.bows=d.men(30,{x:-2,z:6,cols:15,dx:2.3,dz:2,side:1,kind:['archer','archer','spear'],yaw:0});d.put('luo',-14,49.2,PI,{y:WH});d.put('xun',-11,49.2,PI,{y:WH})},
      sound(d){for(let i=0;i<7;i++)d.audio.play('arrow',{gain:.35,delay:.4+i*.7,rate:.9+.2*random()});d.audio.play('thump',{gain:.3,delay:1.6})}},
    {line:['luo','別動。箭頭還在裡面。',2],wait:.6,art:'story/healer'},
    {line:['xun','城裡一支箭都沒有了？那就去跟令狐潮借。',1],rest:.8,art:'story/empty'},
    {line:['hong','他們在射……稻草人？',2],wait:.5,art:'story/straw',pan:'fast',sound(d){d.audio.play('arrow',{gain:.4});d.audio.play('thump',{gain:.35,delay:.3})}},
    {line:['chuan','一個晚上射了幾萬支。這個縣令，很會打仗。',0],enter(d){d.put('chuan',-6.6,41.6,PI);d.put('yue',-8.4,42.4,PI);d.put('hong',-4.8,42.6,PI);d.look('chuan',{x:-10,y:6,z:48});d.look('yue',{x:-14,y:5,z:48});d.look('hong',{x:-9,y:4,z:48})},cam:d=>d.near('chuan',.5)},
    {line:['luo','你們是誰？快進來！外面都是燕軍！',2],enter(d){d.doors(.18);d.off('luo');d.put('luo',.4,46.2,0);d.walk('luo',-1.6,44.6,2.2,()=>d.face('luo','yue'));d.face('yue','luo');d.face('chuan','luo');d.face('hong','luo')},cam:d=>d.over('yue','luo',{dist:1.9})},
    {line:['yue','我們要往東走，去找我弟弟。',2],enter(d){d.put('luo',-1.6,44.6,0);d.face('luo','yue',true);d.pose('yue','worry')},cam:d=>d.near('yue',-.45)},
    {line:['luo','往東的路，被四萬個人擋住了。',2],enter(d){d.look('luo','yue')},cam:d=>d.near('luo',.42)},
    {line:['xun','有人來看草人了！別讓他們靠近城牆！',3],sound(d){d.audio.play('horn',{gain:.5,rate:.85})},enter(d){d.face('xun',PI,true)},cam:[[-8.2,5.4,32,-11,WH+1.5,49.2,26],[-8.6,5.8,33.6,-11,WH+1.55,49.2,22]]},
    {line:['luo','我也去。',0],enter(d){d.face('luo',PI*.85);d.look('luo',{x:-11,y:WH+1.5,z:49.2})},cam:d=>d.near('luo',-.5)},
    {line:['xun','你是醫生。',2],cam:[[-9.2,6,34,-11,WH+1.55,49.2,20],[-9.4,6.1,34.8,-11,WH+1.55,49.2,17]]},
    {line:['luo','下面也會有人受傷。',1],rest:.8,enter(d){d.at('luo').armed=true;d.face('luo',PI,true);d.look('luo',{x:-1.6,y:1.6,z:20})},cam:d=>d.near('luo',.4,1.6,1.55,32,{push:.16})},
    {time:3,out:true,sound(d){d.audio.play('horn',{gain:.6,rate:.8});d.audio.play('taiko',{gain:.8,delay:.6})},
      enter(d){d.clear();d.doors(0);for(const [w,x] of [['luo',-1.2],['yue',-3.4],['chuan',1.4],['hong',3.4]])d.put(w,x,38,PI,{armed:true});d.men(40,{x:0,z:8,cols:10,dx:2.2,dz:2.2,side:1,kind:['spear','guard','blade'],state:'run',v:[0,3.4],yaw:0,gait:5})},
      cam:[[2.6,.8,43.6,0,1.9,20,44],[-2,1.1,43.4,0,1.9,20,40]]}
  ]},
  // Old friends, one on each side of the wall.
  friend:{music:'map',shots:[
    {line:['linghu','張巡！是我，令狐潮。好久不見了！',1],wait:1.4,fade:true,glide:6,
      enter(d){d.put('xun',-11,49.2,PI,{y:WH});d.put('linghu',-11,16,PI,{mounted:true});d.walk('linghu',-11,29,2.4);d.men(48,{x:-8,z:8,cols:12,dx:2.2,dz:2.2,side:1,kind:['spear','guard','blade','rider'],yaw:0,state:'run',v:[0,2.4],gait:3});d.put('luo',-15,42.6,PI);d.put('hong',-13.4,42,PI);d.put('yue',-16.8,42.2,PI);d.put('chuan',-12,43,PI)},
      cam:[[-12.2,WH+2.4,52,-11,1.6,28,40],[-11.8,WH+2,51,-11,1.8,28,36]]},
    {line:['xun','令狐兄。你瘦了。',0],wait:.3,rest:.8,art:'story/oldfriend'},
    {line:['linghu','天下的事，已經完了。你守著這座小城，到底是守給誰看？',1],enter(d){d.put('linghu',-11,29,0,{mounted:true})},cam:[[-15.4,1.55,45.6,-11,2.4,29,36],[-15,1.6,44.8,-11,2.4,29,34]]},
    {line:['hong','他們……認識？',2],enter(d){d.look('hong','luo')},cam:d=>d.near('hong',.45)},
    {line:['luo','以前是朋友。他本來是這裡的縣令。',2],enter(d){d.look('luo','linghu');d.pose('luo','worry')},cam:d=>d.near('luo',-.42)},
    {line:['xun','你以前最愛說忠義。今天，你的忠義在哪裡？',3],enter(d){d.pose('xun','point')},cam:[[-8.6,5.6,33,-11,WH+1.5,49.2,24],[-9,5.9,34.6,-11,WH+1.55,49.2,19]]},
    {line:['linghu','……攻城！',3],out:true,sound(d){d.audio.play('horn',{gain:.7,rate:.8});d.audio.play('roar',{gain:.6,delay:.4})},
      enter(d){d.clear();d.put('linghu',-11,24,PI,{mounted:true});d.men(56,{x:0,z:12,cols:14,dx:2.2,dz:2.2,side:1,kind:['spear','guard','blade'],yaw:0,state:'run',v:[0,4.2],gait:5.5})},
      cam:[[-2,1.1,40,-6,2,16,44],[-3,1.3,39,-6,2,16,40]]}
  ]},
  // The ropes go down again. This time nobody on them is made of straw.
  rope:{music:'night',set(d){d.doors(0,true)},shots:[
    {line:['xun','今天晚上放下去的，不是草人。',0],wait:.8,rest:.8,fade:true,art:'story/descend'},
    {line:['yancap','又是草人！張巡當我們是傻子嗎？睡覺睡覺！',1],rest:.6,art:'story/laugh',pan:'fast'},
    {line:['hong','笑吧。等一下就笑不出來了。',1],enter(d){d.put('hong',-16,42.4,PI,{armed:true});d.put('yue',-18.4,43,PI);d.put('chuan',-13.6,43.2,PI);d.put('luo',-17.2,44,PI);d.put('lei',-11.4,42.8,PI);d.men(30,{x:-14,z:45,cols:15,dx:1.8,dz:1.4,kind:['blade','spear','guard'],yaw:PI});d.look('hong',{x:-14,y:1,z:-10})},cam:d=>d.near('hong',.5)},
    {line:['lei','五百個人。看到糧草，就燒。',0],enter(d){d.look('lei','hong')},cam:d=>d.near('lei',-.4)},
    {line:['yue','青蘿，你的手在抖。',2],enter(d){d.face('yue','luo');d.look('yue','luo')},cam:d=>d.over('luo','yue',{dist:1.6})},
    {line:['luo','我爸說，醫生的手，不能抖。',2],enter(d){d.pose('luo','worry');d.look('luo',{x:-17,y:.6,z:42})},cam:d=>d.near('luo',.45)},
    {line:['luo','……射箭的手，也一樣。',0],rest:.7,enter(d){d.pose('luo','fist');d.at('luo').armed=true;d.look('luo',{x:-14,y:1.6,z:0})},cam:d=>d.near('luo',-.35,1.65,1.55,32,{push:.18})},
    {line:['lei','走！',3],out:true,time:2.6,enter(d){d.clear();for(const [w,x] of [['luo',-17],['yue',-19],['chuan',-15],['hong',-13],['lei',-11]]){d.put(w,x,42.6,PI,{armed:true});d.walk(w,x,20,5.6)}const L=d.men(30,{x:-14,z:46,cols:15,dx:1.8,dz:1.4,kind:['blade','spear','guard'],yaw:PI,state:'run',v:[0,-5.4],gait:5.6})},
      cam:[[-10.6,.9,46.6,-14,1.6,26,44],[-11.4,1.2,45.6,-14,1.6,22,40]]}
  ]},
  // In the burning camp, a boy no older than 阿七.
  boy:{music:'night',shots:[
    {line:['luo','別動。箭頭還在裡面。',0],wait:.9,rest:.6,fade:true,art:'story/boy'},
    {line:['kid','你……你不殺我？',2],enter(d){d.put('kid',1.6,-41.2,PI,{pose:'hurt'});d.at('kid').body.root.scale.setScalar(.9);d.put('luo',1.2,-39.6,PI+.2);d.look('luo','kid');d.look('kid','luo')},step(d){blaze(d,[[-8,-46,3],[9,-50,3.6],[-4,-56,4]])},cam:d=>d.near('kid',.5)},
    {line:['luo','我爸說，到了我手上的，都是病人。',1],step(d){blaze(d,[[-8,-46,3],[9,-50,3.6],[-4,-56,4]])},cam:d=>d.near('luo',-.45)},
    {line:['yue','你幾歲？',2],enter(d){d.put('yue',-1.6,-37.6,2.4);d.walk('yue',-.6,-40,1.8,()=>d.face('yue','kid'));d.look('yue','kid')},step(d){blaze(d,[[-8,-46,3],[9,-50,3.6],[-4,-56,4]])},cam:d=>d.pair('yue','kid',1,3.6,1.55,38)},
    {line:['kid','十五。他們到村子裡抓人，一家要出一個。',4],enter(d){d.look('kid','yue')},step(d){blaze(d,[[-8,-46,3],[9,-50,3.6],[-4,-56,4]])},cam:d=>d.near('kid',-.4)},
    {line:['yue','……我弟弟也是。',4],rest:.8,enter(d){d.put('yue',-.6,-40,1.6,{pose:'worry'})},cam:d=>d.near('yue',.42)},
    {line:['kid','我們營裡押過一批唐軍，往北邊送了。有一個很小的，每天都在擦他的鞋。',2],step(d){blaze(d,[[-8,-46,3],[9,-50,3.6],[-4,-56,4]])},cam:d=>d.over('yue','kid',{dist:1.6})},
    {line:['kid','他說，是他姊姊做的。',0],wait:.4,cam:d=>d.near('kid',.4)},
    {line:['yue','……阿七。',4],wait:.6,rest:1.2,sound(d){d.audio.duck(.1,3,1)},cam:d=>d.near('yue',.3,1.55,1.55,30,{push:.2})},
    {line:['chuan','營醒了！走！',3],sound(d){d.audio.play('horn',{gain:.7,rate:.8});d.audio.play('drum',{gain:.6,delay:.3})},enter(d){d.put('chuan',-4,-34,PI,{armed:true});d.walk('chuan',-2,-38,5,()=>d.face('chuan','yue'))},step(d){blaze(d,[[-8,-46,3],[9,-50,3.6],[-4,-56,4]])},cam:[[3,1.6,-35,-1,1.6,-40,40],[2.6,1.6,-35.6,-1,1.6,-40,38]]},
    {line:['kid','往南跑！南邊的人少！',3],enter(d){d.pose('kid','point');d.face('kid',0,true)},cam:d=>d.near('kid',.2)},
    {time:3,out:true,sound(d){d.audio.play('roar',{gain:.7});d.audio.play('taiko',{gain:.9,delay:.4})},enter(d){d.clear();d.off('kid');for(const [w,x] of [['yue',-1.6],['chuan',1.6],['luo',0]])d.put(w,x,-40,PI,{armed:true});d.men(36,{x:0,z:-62,cols:9,dx:2.2,side:1,kind:['spear','guard','blade'],state:'run',v:[0,4],yaw:0,gait:5});d.men(20,{x:-22,z:-40,cols:5,dx:1.8,side:1,kind:['spear','blade'],state:'run',v:[4,0],yaw:PI/2,gait:5})},step(d){blaze(d,[[-8,-46,3],[9,-50,3.6],[-4,-56,4]])},
      cam:[[2.4,.9,-35,0,1.8,-56,44],[-2,1.2,-35.4,0,1.8,-56,40]]}
  ]},
  // Morning. A man on the wall with six arrows in his face, and he does not move.
  six:{music:'map',set(d){d.sky('dawn',true);d.doors(0,true)},leave(d){d.doors(1,true)},shots:[
    {line:['linghu','張巡！燒我的營，算你狠！出來說話！',3],wait:1.2,fade:true,glide:6,
      enter(d){d.put('lei',-12,49.2,PI,{y:WH});d.put('linghu',-12,8,PI,{mounted:true});d.walk('linghu',-12,22,2.6);d.men(64,{x:-6,z:2,cols:16,dx:2.2,dz:2.2,side:1,kind:['spear','guard','archer','rider'],yaw:0,state:'run',v:[0,2.4],gait:3})},
      cam:[[-13.4,WH+2.6,53,-12,1.6,20,42],[-12.8,WH+2.2,52,-12,1.8,20,38]]},
    {line:['lei','張大人在睡覺。有話，跟我說。',0],enter(d){d.face('lei',PI,true)},cam:[[-9.6,5.4,32.6,-12,WH+1.5,49.2,24],[-10,5.8,34.2,-12,WH+1.55,49.2,19]]},
    {line:['linghu','放箭！',3],sound(d){for(let i=0;i<6;i++)d.audio.play('arrow',{gain:.5,delay:.5+i*.18});d.audio.play('bow',{gain:.5,delay:.3})},enter(d){d.clear();d.put('linghu',-12,22,PI,{mounted:true});d.men(18,{x:-12,z:26,cols:9,dx:1.6,side:1,kind:'archer',yaw:0})},cam:[[-6,1.2,36,-12,2.6,22,40],[-6.6,1.3,35,-12,2.6,22,38]]},
    {line:['hong','他中箭了！他……他怎麼都不動？',2],wait:.9,rest:.6,art:'story/six',sound(d){for(let i=0;i<6;i++)d.audio.play('thump',{gain:.45,delay:i*.14,rate:1.2})}},
    {line:['linghu','是木頭人吧？又是騙我的？',4],art:'story/wood'},
    {line:['yancap','將軍……是真人。是雷萬春。',2],art:'story/wood',pan:'fast'},
    {line:['linghu','看到雷將軍，我才知道你的軍令有多嚴。可是天意呢？天意不在你那邊！',2],cam:[[-8,1.4,40,-12,2.4,22,36],[-8.6,1.5,39,-12,2.4,22,32]]},
    {line:['xun','你連做人的道理都不懂，還談什麼天意！',3],rest:.7,art:'story/oldfriend',pan:'fast'},
    {line:['luo','別動。……這次是真的別動。',1],wait:.8,art:'story/pull'},
    {line:['lei','我本來就沒動。',1],rest:.9,art:'story/pull'},
    {line:['xun','開門！騎馬的跟我出去，一人抓一個將！',3],out:true,sound(d){d.audio.play('wood',{gain:.8,rate:.5});d.audio.play('horn',{gain:.7,delay:.6});d.audio.play('charge',{gain:.7,delay:1})},
      enter(d){d.clear();d.off('lei','linghu');d.doors(1);d.put('xun',0,50,PI,{mounted:true,armed:true});d.walk('xun',0,38,4.6);for(const [w,x] of [['luo',-2.4],['hong',2.4]]){d.put(w,x,52,PI,{mounted:true,armed:true});d.walk(w,x,40,4.4)}d.men(16,{x:0,z:55,cols:4,dx:2,dz:2.4,kind:'rider',yaw:PI,state:'run',v:[0,-4.4],gait:5})},
      cam:[[3.4,1.2,30,0,2.6,46,44],[2.4,1.4,32,0,2.6,46,40]]}
  ]},
  // 白沙渦. Hidden in the reeds, looking at seven thousand men asleep.
  reeds:{music:'night',shots:[
    {title:['白沙渦','西元 756 年，秋天'],time:6.4,fade:true,glide:7,cam:[[-22,4.2,64,-6,1.4,0,46],[-17,3.2,60,-6,1.6,0,44]],
      enter(d){for(const [w,x,z] of [['chuan',-8,46.6],['yue',-9.6,47.8],['hong',-6.3,48.2],['luo',-11.2,48.6],['lei',-4.6,49],['xun',-7.6,50.2]])d.put(w,x,z,PI)}},
    {line:['xun','七千個人，都在睡覺。今天晚上，誰都不准出聲。',0],cam:d=>d.pair('xun','lei',1,5.2,1.6,38)},
    {line:['lei','咳嗽也不行？',1],enter(d){d.look('lei','xun')},cam:d=>d.near('lei',-.45)},
    {line:['xun','想咳嗽的，自己回城。',1],rest:.8,cam:d=>d.over('lei','xun',{dist:2.4,side:.8,fov:40})},
    {line:['hong','……鈴鐺，我拿下來了。',2],wait:.5,art:'story/bell'},
    {line:['luo','你的腰帶也會響。',1],enter(d){d.look('luo','hong')},cam:d=>d.near('luo',.45)},
    {line:['hong','那我用手按著。',2],rest:.7,enter(d){d.look('hong','luo')},cam:d=>d.near('hong',-.5)},
    {line:['chuan','哨兵手上有燈。燈照到哪裡，就不要走到哪裡。',0],enter(d){d.look('chuan',{x:-4,y:1.6,z:12})},cam:d=>d.near('chuan',.5,1.7,1.5,32)},
    {line:['yue','你怎麼知道？',2],enter(d){d.face('yue','chuan');d.look('yue','chuan')},cam:d=>d.over('chuan','yue',{dist:1.6})},
    {line:['chuan','我站了十年的夜哨。天亮前一個時辰，最想睡。',0],enter(d){d.look('chuan','yue')},cam:d=>d.near('chuan',-.45)},
    {line:['chuan','照月，跟在我後面。一步都不要多走。',2],rest:.9,enter(d){d.face('chuan','yue');d.pose('chuan','halt')},cam:d=>d.pair('chuan','yue',1,3.2,1.5,36)},
    {time:3,out:true,enter(d){d.pose('chuan','stand');d.at('chuan').armed=true;d.face('chuan',PI);d.walk('chuan',-6,30,2.6);d.after(.8,()=>d.walk('yue',-7.6,32,2.6));d.after(1.3,()=>d.walk('hong',-4.6,33,2.6))},
      cam:[[-9,1,52,-6,1.4,24,44],[-8.6,1.1,51,-6,1.4,24,42]]}
  ]},
  // Inside the camp. A sleeper talks in his sleep; 阿七 did too.
  dream:{music:'night',shots:[
    {line:['dreamer','娘……我想回家……',4],wait:.8,rest:.7,fade:true,art:'story/dream'},
    {line:['yue','……他在說夢話。',2],enter(d){d.put('chuan',-12.6,-11.2,2.4);d.put('yue',-13.6,-9.8,2.4);d.face('chuan','yue',true);d.look('yue',{x:-9,y:.4,z:-8});d.marks.bed=d.men(7,{x:-6.4,z:-6.6,cols:4,dx:1.6,dz:1.4,side:1,kind:['spear','guard','blade'],jitter:.6});for(const u of d.marks.bed){u.state='down';u.t=2;u.yaw=random()*6.3}},
      step(d){d.fires=[{x:-9,z:-9,y:.15,r:.35,s:.45}]},cam:[[-15.6,1.5,-6.6,-8,.6,-8,44],[-15.2,1.45,-7.2,-8,.6,-8,40]]},
    {line:['chuan','每個營都有人說夢話。潼關也是。',0],enter(d){d.look('chuan','yue')},cam:d=>d.near('chuan',.45)},
    {line:['chuan','阿七說夢話，都在叫姊姊。',2],rest:.7,cam:d=>d.near('chuan',.4,1.6,1.5,32,{push:.15})},
    {line:['yue','……他小時候也是。',4],rest:1,enter(d){d.look('yue','chuan');d.pose('yue','worry')},cam:d=>d.near('yue',-.42)},
    {line:['chuan','燈。',3],enter(d){d.pose('yue','stand');d.pose('chuan','signal');d.look('chuan',{x:-4,y:1.4,z:-19});d.marks.post=d.men(1,{x:-3,z:-19,side:1,kind:'spear',state:'run',v:[-1.3,0],yaw:-PI/2,gait:1.4})},
      step(d){const u=d.marks.post?.[0];if(u)d.fx.flash(u.x-.4,1.3,u.z+.3,.6,[1,.62,.2],.05);d.fires=[{x:-9,z:-9,y:.15,r:.35,s:.45}]},sound(d){d.audio.duck?.(.2,2,1)},cam:[[-15.6,1.2,-8.4,-6,1.3,-18,40],[-15.4,1.25,-8.8,-6,1.3,-18,38]]},
    {line:['chuan','走。我先。',0],out:true,enter(d){d.pose('chuan','stand');d.at('chuan').armed=true;d.walk('chuan',-16,-24,2.4);d.after(.7,()=>d.walk('yue',-17,-22,2.4))},
      step(d){const u=d.marks.post?.[0];if(u)d.fx.flash(u.x-.4,1.3,u.z+.3,.6,[1,.62,.2],.05)},cam:d=>d.near('chuan',.6,2,1.5,40)}
  ]},
  // Everyone from the town is in. Now they may shout.
  loud:{music:'map',shots:[
    {line:['lei','城裡的人，都到了。',0],wait:1,fade:true,glide:5,
      enter(d){for(const [w,x,z] of [['xun',0,-20],['lei',2.4,-19],['chuan',-2.2,-21],['yue',-4,-20],['hong',4.4,-21],['luo',-5.8,-19.4]])d.put(w,x,z,PI);d.men(40,{x:0,z:-12,cols:10,dx:1.6,dz:1.5,kind:['blade','spear','guard'],yaw:PI});d.men(12,{x:0,z:-34,cols:6,dx:2.2,dz:2,side:1,kind:['spear','guard'],jitter:.8}).forEach(u=>{u.state='down';u.t=2;u.yaw=random()*6.3})},
      cam:[[6,1.2,-30,0,1.6,-16,42],[4.6,1.3,-29,0,1.6,-16,40]]},
    {line:['xun','好。現在，可以出聲了。',1],cam:d=>d.pair('xun','chuan',1,5,1.6,38)},
    {line:['chuan','憋了一個晚上。',1],enter(d){d.face('chuan','xun');d.look('chuan','xun')},cam:d=>d.near('chuan',-.4)},
    {line:['lei','那就喊大聲一點！',3],enter(d){d.look('lei','chuan')},cam:d=>d.near('lei',.45)},
    {line:['chuan','全營——起來了！',3],rest:.6,enter(d){d.face('chuan',PI,true);d.pose('chuan','fist');d.at('chuan').armed=true},sound(d){d.audio.play('roar',{gain:.8,delay:.4});d.audio.play('horn',{gain:.6,delay:.6})},cam:d=>d.near('chuan',.3,1.8,1.3,36,{push:.2})},
    {time:2.8,out:true,sound(d){d.audio.play('charge',{gain:.7});d.audio.play('taiko',{gain:.9,delay:.3})},
      enter(d){d.clear();for(const [w,x] of [['chuan',-1.6],['yue',-3.6],['hong',1.6],['lei',3.6]]){d.put(w,x,-18,PI,{armed:true});d.walk(w,x,-40,6)}d.men(40,{x:0,z:-12,cols:10,dx:1.6,dz:1.5,kind:['blade','spear','guard'],yaw:PI,state:'run',v:[0,-5.6],gait:6})},
      cam:[[3,.9,-10,0,1.8,-34,46],[2,1,-12,0,1.8,-34,42]]}
  ]},
  // Dawn on the road to 桃陵. Four hundred men coming to help a camp that is not there any more.
  road:{music:'night',set(d){d.sky('dawn',true)},shots:[
    {line:['xun','四百個人來救他們。他們還不知道，營已經沒了。',0],wait:.6,fade:true,art:'story/road',enter(d){d.put('chuan',-11.4,38,PI/2);d.put('yue',-13.2,39.4,PI/2);d.put('xun',-14.6,36.4,PI/2)}},
    {line:['yue','行川。你今天晚上，一直走在我前面。',2],enter(d){d.look('chuan',{x:0,y:1.4,z:20});d.look('yue','chuan')},cam:[[-13.4,1.5,35.6,-12.3,1.4,38.7,40],[-13.2,1.5,35.9,-12.3,1.4,38.7,38]]},
    {line:['chuan','阿七把馬給我的時候，我沒有回頭。',2],rest:.7,cam:d=>d.near('chuan',.45)},
    {line:['chuan','這一次，我走前面。',0],rest:.8,enter(d){d.look('chuan','yue')},cam:d=>d.near('chuan',-.35,1.6,1.5,32,{push:.15})},
    {line:['xun','來了。趴低。',2],out:true,enter(d){d.off('xun');d.men(40,{x:0,z:10,cols:4,dx:1.3,dz:1.7,side:1,kind:['spear','guard','spear','blade'],state:'run',v:[0,2.4],yaw:0,gait:2.6})},cam:[[-15.6,1.7,38.6,0,1.4,20,42],[-15.2,1.7,38.4,0,1.4,20,40]]}
  ]},
  // The men who were made to fight are sent home. Then the last of the rescuers comes.
  free:{music:'map',set(d){d.sky('dawn',true)},shots:[
    {line:['xun','被抓來當兵的，站出來。',0],wait:.8,fade:true,glide:5,
      enter(d){d.put('xun',0,-2,PI);d.put('lei',2.6,-1.4,PI);d.put('chuan',-7,-3.4,PI*.9);d.put('yue',-8.6,-2.6,PI*.9);d.marks.men=d.men(32,{x:0,z:-12,cols:8,dx:1.4,dz:1.5,side:1,kind:['spear','guard','blade'],yaw:0,jitter:.4});d.put('dreamer',3.1,-10.4,0)},
      cam:[[-8,2.6,4,0,1.3,-10,42],[-7,2.4,3,0,1.3,-10,40]]},
    {line:['dreamer','……我是種田的。',2],enter(d){d.walk('dreamer',2.2,-6,1.6)},cam:[[1,1.55,-3.4,2.2,1.5,-6.8,34],[1.2,1.55,-3.8,2.2,1.5,-6.8,32]]},
    {line:['xun','回家去。田還要人種。',1],enter(d){d.look('xun','dreamer')},cam:d=>d.over('dreamer','xun',{dist:2.2,side:.7,fov:40})},
    {line:['dreamer','……真的，可以走？',4],rest:.8,enter(d){d.put('dreamer',2.2,-6,0);d.look('dreamer','xun')},cam:d=>d.near('dreamer',-.4)},
    {line:['yue','行川。阿七把馬給你，是因為你是他的隊長。',2],enter(d){d.walk('dreamer',6,20,2.2);d.face('yue','chuan');d.look('yue','chuan')},cam:d=>d.pair('yue','chuan',1,2.8,1.5,36)},
    {line:['yue','他想要你活著。不是要你還。',2],cam:d=>d.near('yue',.42)},
    {line:['chuan','……照月。',4],wait:.4,rest:1,enter(d){d.face('chuan','yue');d.look('chuan','yue')},cam:d=>d.near('chuan',-.4,1.6,1.5,32,{push:.16})},
    {line:['yue','下一次，我們一起走前面。',1],rest:.8,cam:d=>d.over('chuan','yue',{dist:1.6})},
    {line:['lei','北邊還有一隊！是曳落河！',3],sound(d){d.audio.play('horn',{gain:.7,rate:.8});d.audio.play('drum',{gain:.6,delay:.4})},enter(d){d.clear();d.off('dreamer');d.face('lei',PI,true);d.men(24,{x:0,z:-52,cols:6,dx:2,dz:2.2,side:1,kind:['rider','spear','rider','guard'],state:'run',v:[0,3.4],yaw:0,gait:4.4})},cam:[[4.6,1.3,2.4,0,2,-40,40],[4,1.4,1.6,0,2,-40,38]]},
    {time:3,out:true,enter(d){d.off('xun','lei');for(const [w,x] of [['chuan',-1.2],['yue',1.2]]){d.put(w,x,-4,PI,{armed:true});d.walk(w,x,-16,4.6)}},sound(d){d.audio.play('taiko',{gain:.9});d.audio.play('charge',{gain:.6,delay:.4})},
      cam:[[0,.9,2,0,1.8,-24,44],[0,1,1,0,1.8,-24,40]]}
  ]},
  // 涼州. 飛紅's town, her father's people on the other side.
  caravan:{music:'map',shots:[
    {line:['hong','城牆上那面旗，是安家的。',2],wait:.6,fade:true,glide:5,
      enter(d){d.put('hong',0,44,PI);d.put('yue',-1.8,45.4,PI);d.put('chuan',1.9,45.6,PI);d.put('luo',-.6,47,PI);d.put('cheng',3.4,42.4,-PI*.7);d.look('hong',{x:0,y:6,z:10})},
      cam:[[-4.4,1.4,50.5,0,3,30,44],[-3.6,1.5,49.4,0,3.2,30,40]]},
    {line:['cheng','安門物。他說胡人要幫胡人。城裡一半的商隊護衛，都跟了他。',0],enter(d){d.look('cheng','hong')},cam:d=>d.over('hong','cheng')},
    {line:['luo','一半？那我們要打半座城？',2],enter(d){d.look('luo','cheng')},cam:d=>d.near('luo',.4)},
    {line:['hong','不用。那些護衛，很多是跟我一起走過沙漠的人。',0],enter(d){d.face('hong','cheng');d.look('hong','cheng')},cam:d=>d.near('hong',-.42)},
    {line:['hong','他們不想造反。是主人叫他們拿刀。',2],cam:d=>d.near('hong',-.4,1.5,1.5,32,{push:.14})},
    {line:['cheng','你要去跟他們說話？他們手上有刀。',2],cam:d=>d.over('hong','cheng',{dist:1.6})},
    {line:['hong','我手上也有。但我不會先拔。',1],enter(d){d.pose('hong','fist')},cam:d=>d.near('hong',.45)},
    {line:['yue','去吧。後面來的人，我們擋。',1],out:true,enter(d){d.pose('hong','stand');for(const w of ['yue','chuan','luo','hong'])d.at(w).armed=true;d.face('hong',PI);d.walk('hong',0,34,3.4);d.after(.4,()=>{d.walk('yue',-2,34.6,3.4);d.walk('chuan',2,34.6,3.4);d.walk('luo',-.6,35.6,3.4)})},
      cam:[[0,1.3,50,0,1.6,32,40],[0,1.4,49,0,1.6,30,40]]}
  ]},
  bell:{music:'night',shots:[
    {line:['kang','你小時候，我抱過你。你哭著要騎駱駝。',1],wait:.6,fade:true,
      enter(d){d.put('hong',0,20,PI);d.put('kang',0,17.6,0);d.face('hong','kang',true);d.put('luo',-2.6,21.8,PI*.85);d.put('yue',2.8,22.2,-PI*.85);d.marks.men=d.men(10,{x:-.6,z:12.6,cols:5,dx:1.4,dz:1.5,side:0,kind:['guard','spear','blade'],yaw:PI,jitter:.4})},
      cam:d=>d.pair('kang','hong',1,3.2,1.5,38)},
    {line:['hong','康叔。你還記得我。',1],cam:d=>d.near('hong',.42)},
    {line:['kang','你手上那個鈴，是你爸爸駱駝脖子上的。',0],cam:d=>d.near('kang',-.4)},
    {line:['hong','他給我的那天說：走到哪裡，響到哪裡，就不會走丟。',4],rest:.8,art:'story/camel',sound(d){d.audio.play('bell',{gain:.5})}},
    {line:['kang','安門物要你爸爸一起反。你爸爸說，他女兒在長安，長安是他的家。',2],cam:d=>d.over('hong','kang')},
    {line:['kang','他們把他關在北邊的小城。',2],cam:d=>d.near('kang',-.42,1.5)},
    {line:['hong','我們走。',3],out:true,enter(d){d.at('hong').armed=true;d.walk('hong',0,6,4.4);d.after(.5,()=>{d.walk('yue',2,7,4.4);d.walk('luo',-2,7,4.4)})},cam:[[2.6,1.5,24,0,1.4,12,40],[2.2,1.6,25,0,1.4,8,42]]}
  ]},
  father:{music:'night',shots:[
    {line:['baba','……飛紅？你怎麼來了？長安那麼遠。',2],wait:.6,fade:true,
      enter(d){d.put('baba',4,-36.4,0);d.pose('baba','hurt');d.put('hong',4,-30.6,PI);d.walk('hong',4,-34.4,2.4);d.put('yue',1.4,-29.6,PI);d.put('chuan',6.6,-29.4,PI);d.put('cheng',8.4,-31.4,-PI*.7)},
      cam:[[.2,1.45,-30.2,4,1.1,-36,40],[.6,1.45,-30.8,4,1.1,-36,38]]},
    {line:['hong','你說過，走到哪裡，響到哪裡。',1],enter(d){d.put('hong',4,-34.4,PI);d.look('hong','baba')},sound(d){d.audio.play('bell',{gain:.5})},cam:d=>d.near('hong',.42)},
    {line:['baba','安門物說，我背叛自己人。',2],enter(d){d.pose('baba','stand');d.look('baba','hong')},cam:d=>d.near('baba',-.4)},
    {line:['hong','那你怎麼說？',2],cam:d=>d.over('baba','hong')},
    {line:['baba','我說，我在這裡住了三十年。賣麵的、打鐵的、教書的，都是我自己人。',1],cam:d=>d.near('baba',-.42,1.5,1.5,32,{push:.14})},
    {line:['cheng','他們又來了！北門！',3],sound(d){d.audio.play('horn',{gain:.7,rate:.8})},enter(d){d.look('cheng',{x:4,y:2,z:-60});d.men(20,{x:4,z:-58,cols:6,dx:2,dz:2.2,side:1,kind:['spear','guard','blade'],state:'run',v:[0,2.6],yaw:0,gait:3.6})},
      cam:[[9,1.3,-29,4,2,-50,40],[8.6,1.4,-29.6,4,2,-50,38]]},
    {line:['hong','爸，你躲好。這次換我擋在前面。',3],out:true,enter(d){for(const w of ['yue','chuan','hong'])d.at(w).armed=true;d.walk('baba',3,-26,2);d.walk('hong',4,-42,4.4)},cam:[[.2,1.4,-27.6,4,1.4,-44,40],[.6,1.5,-28.2,4,1.4,-46,42]]}
  ]},
  side:{music:'map',shots:[
    {line:['menwu','燕飛紅。你看看你的臉。你是我們這邊的人。',0],wait:.6,fade:true,
      enter(d){d.put('menwu',-2.6,-27,0);d.put('gai',3,-28,0);d.put('hong',0,-17,PI);d.put('yue',-2.4,-15.6,PI);d.put('chuan',2.6,-15.4,PI);d.put('luo',-.4,-14,PI);d.marks.men=d.men(30,{x:0,z:-34,cols:10,dx:1.5,dz:1.6,side:1,kind:['spear','guard','blade'],yaw:0,jitter:.4})},
      cam:[[1.6,1.6,-13.6,-1.2,1.5,-27,38],[1.3,1.6,-14.2,-1.2,1.5,-27,36]]},
    {line:['hong','我的臉，是我爸爸給的。我會說三種話，是長安給的。',0],enter(d){d.look('hong','menwu')},cam:d=>d.near('hong',-.42)},
    {line:['menwu','那你到底站哪一邊？',3],cam:[[-.6,1.5,-18.6,-2.6,1.6,-27,34],[-.5,1.5,-19.4,-2.6,1.6,-27,32]]},
    {line:['hong','我站在我家門口這一邊。',3],enter(d){d.pose('hong','fist')},cam:d=>d.near('hong',.4,1.5,1.5,32,{push:.16})},
    {line:['luo','說得好！',1],out:true,enter(d){d.pose('hong','stand');for(const w of ['yue','chuan','luo','hong'])d.at(w).armed=true},cam:[[0,1.2,-10,0,1.8,-26,44],[0,1.3,-11,0,1.8,-26,42]]}
  ]}
,
  // 太原. 李光弼 says little. 照月 comes one day too late.
  dig:{music:'night',set(d){d.sky('night',true)},shots:[
    {line:['yue','李將軍，你為什麼不問我們從哪裡來？',0],wait:.6,fade:true,
      enter(d){d.put('bi',-4,30,PI);d.put('yue',-6.4,32.6,PI*.8);d.put('chuan',-1.6,32.8,-PI*.8);d.put('hong',-4.6,34.6,PI);d.put('luo',-2.8,35,PI);d.face('bi','yue',true);d.fires=[{x:-4,z:28,y:.15,r:.3,s:.4}]},
      step(d){d.fires=[{x:-4,z:28,y:.15,r:.3,s:.4}]},cam:d=>d.pair('yue','bi',1,3.4,1.5,38)},
    {line:['bi','會砍就好。',0],cam:d=>d.over('yue','bi',{dist:2.2,side:.7,fov:38})},
    {line:['chuan','……我喜歡這個人。',1],enter(d){d.look('chuan','bi')},cam:d=>d.near('chuan',-.42)},
    {line:['bi','他們每天晚上到城下罵。罵我，罵皇帝。',0],art:'story/tunnel'},
    {line:['bi','讓他們罵。罵的人，站得最近。',0],cam:d=>d.over('chuan','bi',{dist:2.2,side:.7,fov:38})},
    {line:['hong','然後呢？',2],enter(d){d.look('hong','bi')},cam:d=>d.near('hong',.4)},
    {line:['bi','然後，地會吃人。',0],out:true,enter(d){for(const w of ['yue','chuan','hong','luo'])d.at(w).armed=true;d.walk('bi',-4,22,2)},cam:[[2,1.4,36,-4,1.2,26,40],[1.6,1.5,35.4,-4,1.2,24,40]]}
  ]},
  worn:{music:'night',shots:[
    {line:['digger','你是……阿七的姊姊？賣麵的？',2],wait:.6,fade:true,
      enter(d){d.put('digger',0,-30,0);d.put('yue',0,-27.6,PI);d.face('yue','digger',true);d.put('chuan',2.6,-25.6,-PI*.85);d.put('hong',-2.6,-25.4,PI*.85);d.marks.men=d.men(8,{x:-5,z:-34,cols:4,dx:1.6,dz:1.5,side:0,kind:'folk',yaw:0,jitter:.5})},
      cam:d=>d.pair('digger','yue',1,3.2,1.5,38)},
    {line:['yue','你見過阿七？',2],cam:d=>d.near('yue',.42)},
    {line:['digger','昨天，他被押走了。往洛陽。',2],cam:d=>d.over('digger','yue',{dist:1.6})},
    {line:['yue','……只差一天。',4],rest:1,cam:d=>d.near('yue',.4,1.5,1.5,32,{push:.15})},
    {line:['digger','他把這個給我。說是他姊姊縫的，走路不會痛。',4],rest:.8,art:'story/oldshoes'},
    {line:['digger','我的腳爛了。他說，他年輕，光腳也走得動。',1],cam:d=>d.over('digger','yue',{dist:2,side:.8,fov:38})},
    {line:['yue','……他就是這樣。',4],rest:1,cam:d=>d.near('yue',-.42,1.5,1.5,32,{push:.14})},
    {line:['chuan','照月。洛陽，我們會去。',0],enter(d){d.look('chuan','yue')},cam:d=>d.near('chuan',-.42)},
    {line:['yue','先打完這裡。',3],out:true,enter(d){for(const w of ['yue','chuan','hong'])d.at(w).armed=true;d.walk('yue',0,-40,4.4);d.after(.4,()=>{d.walk('chuan',2,-40,4.4);d.walk('hong',-2,-40,4.4)})},cam:[[4,1.4,-22,0,1.4,-38,40],[3.6,1.5,-22.6,0,1.4,-40,42]]}
  ]}
};

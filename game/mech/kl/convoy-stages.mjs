// 馬來西亞八關的車隊路線。座標是路口編號（一格 160 公尺）；people＝這段最多幾處有人等車。
const drive=(name,to,o={})=>({type:'drive',name,tip:'飛到前面，替車隊選路',to,...o});
const hold=(name,n,o={})=>({type:'hold',name,tip:'別讓牠們瞄準巴士',n,...o});
const boss=(name,boss,kind,ap,exit,o={})=>({type:'boss',name,tip:'打開出口',boss,kind,ap,exit,...o});

export const PLANS={
  brickfields:{par:400,from:[-3,0],start:[-3,-1],legs:[
    drive('出總站',[0,0],{sec:0,deck:['block','air']}),
    hold('等人上車',5,{sec:2,kinds:['grunt','grunt','brawler'],live:2}),
    drive('穿過磚廠區',[-1,2],{sec:3}),
    drive('往轉乘站',[2,1],{sec:5}),
    boss('打開出口','收班人','heavy',19000,[2,0],{sec:6}),
  ]},
  market:{par:430,from:[-3,2],start:[-3,1],legs:[
    drive('進市場',[0,0],{sec:0}),
    hold('市場上車',6,{sec:2,live:3}),
    drive('繞過舊站',[3,-2],{sec:3,people:2}),
    drive('往集合點',[2,1],{sec:5}),
    boss('打開鐵閘','鐵閘','heavy',23000,[2,2],{sec:6}),
  ]},
  merdeka:{par:450,from:[-3,1],start:[-3,0],legs:[
    drive('沿鐘樓走',[1,-1],{sec:0}),
    hold('草場上車',7,{sec:2,kinds:['brawler','ace','grunt']}),
    drive('甩開假車隊',[2,2],{sec:3,people:2,deck:['chase','block','air','chase']}),
    drive('回到廣場',[-1,1],{sec:5}),
    boss('打開出口','抄表員','ace',22000,[-1,2],{sec:6}),
  ]},
  penang:{par:460,from:[-3,-3],start:[-3,-2],legs:[
    drive('穿過老街',[0,0],{sec:0}),
    drive('接海墘的人',[-1,2],{sec:2,people:2}),
    hold('等船靠岸',8,{sec:4,kinds:['ace','grunt','ace','brawler']}),
    drive('往棧橋',[2,-1],{sec:5}),
    boss('放行末船','沉錨','heavy',27000,[2,0],{sec:6}),
  ]},
  kampung:{par:450,from:[3,-1],start:[3,-2],legs:[
    drive('摸進小巷',[-1,-1],{sec:0,people:2}),
    hold('門廊前上車',8,{sec:2,kinds:['brawler','brawler','grunt','ace']}),
    drive('跟著門廊燈',[1,2],{sec:3}),
    drive('交車',[-2,0],{sec:5,deck:['chase','air','block','chase']}),
    boss('打開巷口','夜獵','heavy',29000,[-3,0],{sec:6}),
  ]},
  bintang:{par:470,from:[-3,1],start:[-3,0],legs:[
    drive('沿單軌走',[1,-1],{sec:0,deck:['air','block','air']}),
    drive('鑽過商圈',[-1,-3],{sec:2,people:2}),
    hold('商場外環',9,{sec:4,kinds:['ace','brawler','grunt','ace'],live:4}),
    drive('往會合點',[2,1],{sec:5}),
    boss('打開出口','假站長','ace',28000,[3,1],{sec:6}),
  ]},
  titiwangsa:{par:470,from:[-3,0],start:[-3,-1],legs:[
    drive('沿湖畔走',[1,-1],{sec:0}),
    hold('接湖邊的人',8,{sec:2,kinds:['ace','grunt','heavy']}),
    drive('繞過湖',[2,2],{sec:3,people:2,deck:['chase','air','block']}),
    drive('往手電筒那邊',[-1,2],{sec:5}),
    boss('接應阿迪','逐光者','heavy',32000,[-2,2],{sec:6}),
  ]},
  klcc:{par:500,from:[-3,-3],start:[-3,-2],legs:[
    drive('往雙子塔',[0,0],{sec:0,people:2}),
    hold('塔下上車',10,{sec:2,kinds:['ace','brawler','heavy','grunt'],live:4}),
    drive('繞過公園',[2,1],{sec:3,deck:['chase','block','air']}),
    drive('最後一段',[0,2],{sec:5,people:2}),
    boss('最後一站','零班次','heavy',38000,[-1,2],{sec:6}),
  ]},
};

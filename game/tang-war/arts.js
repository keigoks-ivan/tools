// What each general does with his weapon. Seconds and metres.
// Light blows chain 1 to 6. A heavy blow after n lights becomes charge n, so two buttons are
// the whole vocabulary. rate plays a captured clip faster than it was filmed.
const full=Math.PI*2,wide=3.5,front=2.4;
const m=(clip,dur,hits,cancel,reach,arc,dmg,more={})=>({clip,dur,hits,cancel,reach,arc,dmg,push:4.2,up:0,step:2.2,...more});

// Four made-up women: 沈照月 a straight sabre, 裴行川 a 陌刀, 燕飛紅 two curved blades, 蘇青蘿 a bow.
export const arts={
  chuan:{
    speed:6.7,power:1.12,hp:295,idle:'azureIdle',run:'azureRun',air:'moLeap',
    chain:[
      m('azureSweep',.56,[.225],.34,3.5,wide,17),
      m('slash1',.46,[.18],.30,3.5,wide,17),
      m('azureRise',.60,[.235],.38,3.6,wide,19,{push:5}),
      m('moSpin',.74,[.17,.43],.54,3.8,full,15,{push:5}),
      m('slash3',.46,[.165],.30,3.7,wide,21,{push:6}),
      m('azureSlam',.92,[.56],.80,5.4,full,44,{push:10,up:7,heavy:true,quake:5.4,step:3})
    ],
    charge:[
      m('moLeap',.92,[.49],.76,4.6,full,34,{name:'開山',push:8,up:6,heavy:true,quake:4.6,step:5}),
      m('azureRise',.66,[.26],.50,4.0,wide,30,{name:'挑天',push:2.4,up:11.5,heavy:true}),
      m('azureRise',.72,[.12,.24,.36],.58,3.6,front,17,{name:'破陣',push:7,up:3.5,heavy:true,dash:[.04,.40,17]}),
      m('moSpin',1.15,[.2,.42,.66,.90],.98,4.9,full,17,{name:'旋風',push:2,up:2.4,heavy:true,pull:true,loopSpin:true,step:1.2,last:{push:11,up:7}}),
      m('moLeap',1.02,[.54],.84,5.2,front,48,{name:'裂地',push:10,up:9,heavy:true,quake:6,rift:13,step:6}),
      m('azureSlam',1.10,[.66],.96,8.2,full,62,{name:'如山',push:13,up:10,heavy:true,quake:9,slow:.32,step:2})
    ],
    special:{name:'陌刀如牆',kind:'wall',line:'如牆而進！'}
  },
  yue:{
    speed:7.1,power:1,hp:235,idle:'idle',run:'run',air:'plunge',
    chain:[
      m('combo1',.42,[.165],.25,2.8,wide,14),
      m('combo2',.40,[.155],.24,2.8,wide,14),
      m('combo3',.60,[.15,.33,.38],.46,2.9,wide,9),
      m('combo4',.72,[.16,.52],.58,3.2,full,13),
      m('combo1',.40,[.155],.24,3.0,wide,17,{push:6}),
      m('heavyfin',.80,[.45],.70,4.8,full,38,{push:10,up:7,heavy:true,quake:4.8,step:3})
    ],
    charge:[
      m('heavy',.72,[.34],.56,3.8,wide,28,{name:'斷馬',push:8,up:5,heavy:true}),
      m('heavy',.60,[.29],.46,3.4,wide,26,{name:'挑天',push:2.4,up:11.5,heavy:true}),
      m('slash2',.55,[.10,.22,.34],.46,3.1,front,16,{name:'穿陣',push:7,up:3.5,heavy:true,dash:[.02,.40,19]}),
      m('combo4',.95,[.18,.38,.58,.78],.82,4.4,full,15,{name:'旋風',push:2,up:2.4,heavy:true,pull:true,loopSpin:true,step:1.2,last:{push:11,up:7}}),
      m('heavyfin',.92,[.52],.76,4.8,front,42,{name:'裂地',push:10,up:9,heavy:true,quake:5,rift:12,step:5}),
      m('heavyfin',1.0,[.55],.86,7.6,full,56,{name:'定軍',push:13,up:10,heavy:true,quake:8.5,slow:.32})
    ],
    special:{name:'月下飛刀',kind:'moon',line:'讓開。我要找我弟弟。'}
  },
  hong:{
    speed:7.6,power:.92,hp:205,idle:'idle',run:'run',air:'amberFlip',
    chain:[
      m('amberCut1',.29,[.11],.18,2.6,wide,11),
      m('amberCut2',.29,[.11],.18,2.6,wide,11),
      m('amberCut3',.29,[.11],.18,2.7,wide,12),
      m('amberCut4',.29,[.11],.18,2.7,wide,12),
      m('amberCut5',.29,[.11],.18,2.8,wide,14,{push:6}),
      m('amberCut6',.56,[.12,.34],.48,3.8,full,24,{push:10,up:7,heavy:true,step:5})
    ],
    charge:[
      m('amberHeavy',.52,[.13,.33],.42,3.2,front,19,{name:'雙狼',push:8,up:4,heavy:true,dash:[.0,.34,14]}),
      m('amberFlip',.50,[.10,.23],.40,3.0,wide,17,{name:'翻雲',push:2.4,up:11,heavy:true}),
      m('amberStab',.50,[.10,.23,.37],.42,3.0,front,16,{name:'穿風',push:7,up:3.5,heavy:true,dash:[.02,.40,20]}),
      m('amberCut6',.95,[.16,.34,.54,.76],.80,4.2,full,15,{name:'旋風',push:2,up:2.4,heavy:true,pull:true,loopSpin:true,step:1.2,last:{push:11,up:7}}),
      m('heavyfin',.82,[.46],.66,4.4,front,38,{name:'裂地',push:10,up:9,heavy:true,quake:5,rift:12,step:6}),
      m('amberCut6',.90,[.2,.40,.62],.74,6.4,full,24,{name:'風暴',push:10,up:8,heavy:true,quake:6.5,slow:.3,dash:[.0,.4,8]})
    ],
    special:{name:'商隊飛騎',kind:'charge',line:'老夥計們，跟我衝！'}
  },
  luo:{
    speed:7.2,power:1.08,hp:290,guard:.72,idle:'jadeIdle',run:'jadeRun',air:'plunge',far:true,
    chain:[
      m('jadeShot',.44,[.19],.29,12,.42,13,{volley:1,far:true,step:0}),
      m('jadeShot',.42,[.18],.28,12,.42,13,{volley:1,far:true,step:0}),
      m('jadeDouble',.62,[.18,.40],.48,12,.50,11,{volley:2,far:true,step:0}),
      m('jadeFan',.56,[.28],.42,11,1.15,16,{volley:5,far:true,step:0,push:6}),
      m('jadeDouble',.60,[.17,.39],.47,12,.55,12,{volley:3,far:true,step:0}),
      m('jadeSpread',.78,[.40],.66,11,1.7,32,{volley:9,far:true,push:10,up:7,heavy:true,step:0})
    ],
    charge:[
      m('jadePierce',.82,[.46],.64,16,.30,40,{name:'穿雲',volley:1,far:true,push:9,up:4,heavy:true,step:0}),
      m('jadeSpread',.62,[.31],.48,9,1.5,24,{name:'挑天',volley:5,far:true,push:2.4,up:11,heavy:true,step:0}),
      m('jadeBurst',.86,[.19,.42,.64],.74,13,.5,19,{name:'連珠',volley:3,far:true,push:6,up:3.5,heavy:true,step:0}),
      m('jadeFan',.95,[.2,.42,.62,.8],.84,8,full,15,{name:'迴風',volley:8,far:true,push:2,up:2.4,heavy:true,pull:true,loopSpin:true,step:0,last:{push:11,up:7}}),
      m('jadePierce',.92,[.52],.76,14,.6,44,{name:'裂地',volley:3,far:true,push:10,up:9,heavy:true,quake:4.5,rift:14,step:0}),
      m('jadeSpread',.98,[.5],.84,12,full,48,{name:'漫天',volley:16,far:true,push:12,up:10,heavy:true,slow:.32,step:0})
    ],
    special:{name:'滿城箭雨',kind:'rain',line:'城上的人，一起放箭！'}
  }
};

// ---- the real generals, for 自由模式. They borrow the moves of whoever carries the same weapon.
for(const [id,a] of Object.entries(arts))a.kit=id;
const spear={
  kit:'spear',speed:6.9,power:.9,hp:215,idle:'qiangIdle',run:'qiangRun',air:'qiangPlunge',
  chain:[
    m('qiangStab',.42,[.15],.25,4.4,1.5,18,{push:6,step:4}),
    m('qiangStab2',.42,[.15],.25,4.5,1.5,18,{push:6,step:5}),
    m('qiangSweep',.54,[.19],.34,4.1,wide,17),
    m('qiangBack',.52,[.18],.32,4.1,wide,18,{push:5}),
    m('qiangFlurry',.92,[.12,.25,.38,.51,.69],.80,4.7,1.7,11,{push:4,step:3}),
    m('qiangSlam',.94,[.48],.80,5.6,full,44,{push:10,up:7,heavy:true,quake:5.4,step:3})
  ],
  charge:[
    m('qiangSweep',.78,[.28],.60,5.0,full,32,{name:'橫掃',push:9,up:5.5,heavy:true,quake:4.2,step:3}),
    m('qiangRise',.68,[.23],.50,4.4,wide,28,{name:'挑天',push:2.4,up:11.8,heavy:true}),
    m('qiangLunge',.80,[.20,.31,.42],.62,4.4,1.7,19,{name:'穿雲',push:8,up:3.5,heavy:true,dash:[.12,.46,22]}),
    m('qiangSpin',1.04,[.2,.38,.56,.76],.90,5.2,full,17,{name:'迴龍',push:2,up:2.4,heavy:true,pull:true,step:1.2,last:{push:11,up:7}}),
    m('qiangSlam',1.06,[.54],.88,5.6,front,48,{name:'裂地',push:10,up:9,heavy:true,quake:6,rift:14,step:5}),
    m('qiangPlunge',1.0,[.30],.86,8.2,full,60,{name:'定海',push:13,up:10,heavy:true,quake:9,slow:.32,step:2})
  ],
  special:{name:'地底伏兵',kind:'rain',line:'腳下，看清楚。'}
};
const like=(id,more)=>({...arts[id],...more});
Object.assign(arts,{
  guo:like('yue',{speed:6.9,power:.94,hp:225,special:{name:'朔方鐵騎',kind:'charge',line:'朔方軍，跟我上！'}}),
  li:like('chuan',{speed:6.5,power:1.2,hp:335,special:{name:'陌刀如牆',kind:'wall',line:'一步，都不准退！'}}),
  bi:spear,
  pugu:like('hong',{speed:7.4,power:.88,hp:190,special:{name:'草原追風',kind:'moon',line:'一個都別想跑！'}}),
  wang:{...spear,speed:6.7,power:1.0,hp:255,special:{name:'馬軍踏陣',kind:'charge',line:'潼關那一仗，今天討回來！'}},
  xun:like('yue',{speed:6.8,power:.94,hp:235,special:{name:'借箭還箭',kind:'rain',line:'你們射來的箭，都還給你們！'}}),
  bai:{...spear,speed:7.3,power:.94,hp:200,special:{name:'單騎斬將',kind:'moon',line:'我一個人去就夠了！'}},
  cheng:like('yue',{speed:7.2,power:.97,hp:250,special:{name:'奪門',kind:'charge',line:'城門開了，衝進去！'}}),
  nanj:like('luo',{speed:7.0,power:1.08,hp:310,special:{name:'箭射賊帥',kind:'rain',line:'賊將在哪？我看見了！'}}),
  lei:{...spear,speed:6.5,power:1.1,hp:305,special:{name:'中箭不動',kind:'wall',line:'箭射在臉上，我也不退！'}},
  cuig:like('yue',{speed:6.7,power:.92,hp:235,special:{name:'長安還在',kind:'rain',line:'長安的百姓，跟我守住！'}}),
  malin:like('chuan',{speed:6.8,power:1.12,hp:290,special:{name:'單騎破陣',kind:'charge',line:'跟在我後面，別掉隊！'}})
});
export const four=['yue','chuan','hong','luo'],lords=['guo','li','bi','pugu','wang','xun','bai','cheng','nanj','lei','cuig','malin'];

// Officers on both sides. tell is the wind-up. Only a hard blow glows red, and only now and then:
// that one must be dodged. The rest sting a little and never stop the hero's own swing.
const o=(clip,dur,hit,reach,arc,dmg,more={})=>({clip,dur,hit,reach,arc,dmg,tell:.42,...more});
export const duels={
  long:{idle:'azureIdle',run:'azureRun',moves:[
    o('azureSweep',.82,.33,3.5,wide,20),
    o('slash1',.74,.29,3.5,front,20,{next:'azureRise'}),
    o('azureRise',.86,.34,3.6,wide,22),
    o('moSpin',1.05,.28,3.9,full,24,{tell:.6,again:.62}),
    o('moLeap',1.15,.60,4.2,full,34,{tell:.72,leap:true,quake:4.2,hard:true}),
    o('azureSlam',1.30,.80,5.2,full,38,{tell:.9,quake:5.2,hard:true})
  ]},
  spear:{idle:'qiangIdle',run:'qiangRun',moves:[
    o('qiangStab',.66,.24,3.8,1.6,20,{next:'qiangStab2'}),
    o('qiangStab2',.70,.24,3.9,1.6,20),
    o('qiangSweep',.86,.32,3.6,wide,22),
    o('qiangRise',.86,.32,3.7,wide,22),
    o('qiangLunge',.95,.34,4.2,1.8,27,{dash:13,tell:.62}),
    o('qiangSpin',1.05,.26,3.9,full,22,{tell:.6,again:.62}),
    o('qiangSlam',1.28,.66,4.8,full,38,{tell:.85,quake:4.8,hard:true})
  ]},
  short:{idle:'idle',run:'run',moves:[
    o('combo1',.56,.22,2.8,wide,16,{next:'combo2'}),
    o('combo2',.54,.21,2.8,wide,16),
    o('slash2',.62,.22,3.2,front,22,{dash:13,tell:.6}),
    o('combo4',.95,.22,3.3,full,18,{again:.74,tell:.55}),
    o('heavyfin',.98,.54,4.2,full,32,{tell:.8,quake:4.2,hard:true})
  ]},
  twin:{idle:'idle',run:'run',moves:[
    o('amberCut1',.40,.14,2.7,wide,14,{next:'amberCut2',tell:.34}),
    o('amberCut2',.40,.14,2.7,wide,14,{next:'amberCut4',tell:.2}),
    o('amberCut4',.42,.15,2.8,wide,15,{tell:.34}),
    o('amberStab',.60,.22,3.1,front,20,{dash:14,tell:.55}),
    o('amberCut6',.85,.18,3.6,full,22,{again:.5,tell:.6}),
    o('heavyfin',.98,.54,4.2,full,32,{tell:.8,leap:true,quake:4.2,hard:true})
  ]},
  bow:{idle:'jadeIdle',run:'jadeRun',far:true,moves:[
    o('jadeShot',.62,.24,13,.4,15,{volley:1,tell:.3}),
    o('jadeFan',.80,.36,11,1.0,15,{volley:4,tell:.4}),
    o('jadeDouble',.90,.24,13,.45,13,{volley:2,again:.5,tell:.3}),
    o('jadeSpread',1.0,.40,10,1.5,28,{volley:9,tell:.85,hard:true})
  ]}
};

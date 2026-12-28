// 斑鳩外傳六關的段落。tip 一律一行短句。
const aim='按住右鍵瞄準，放開開槍',pairTip='兩台要接連打掉',near='左鍵平射，打近的';
const pick=(name,n,more={})=>({type:'pick',name,n,tip:aim,...more});
const pair=(name,n,more={})=>({type:'pair',name,n,tip:pairTip,...more});
const column=(name,n,more={})=>({type:'column',name,n,tip:'別讓它們走到底',...more});
const siege=(name,n,more={})=>({type:'siege',name,n,tip:near,...more});
const duel=(name,target,ap,more={})=>({type:'duel',name,target,ap,boss:true,tip:'看到紅線就橫移，等它開完槍',heal:.3,...more});
export const PLANS={
  lock:{par:420,legs:[
    pick('清除哨兵',4,{wave:2,sec:0,react:7.5,hunters:1}),
    pick('清除哨兵',5,{sec:1,kinds:['grunt','grunt','heavy'],hunters:1}),
    pair('同時擊破',2,{sec:3}),
    siege('反包圍',4,{sec:4,wave:2}),
    duel('對手狙擊手','岸線封鎖機',24000,{sec:6,kind:'heavy',pace:1.15}),
  ]},
  tsukuda:{par:470,legs:[
    pick('清除哨兵',5,{sec:0,air:3}),
    pick('打下巡空機',4,{sec:2,air:1,kinds:['ace'],wave:2}),
    pair('同時擊破',3,{sec:3}),
    column('攔下縱隊',4,{sec:5}),
    duel('對手狙擊手','抹號指揮機',27000,{sec:6}),
  ]},
  toyosu:{par:500,legs:[
    column('攔下縱隊',4,{sec:0,kinds:['grunt','heavy']}),
    pick('清除重裝哨',6,{sec:2,kinds:['heavy','grunt'],hunters:2}),
    siege('反包圍',5,{sec:3}),
    pair('同時擊破',3,{sec:5,kinds:['heavy','ace']}),
    duel('對手狙擊手','提名機',26000,{sec:6,escort:true}),
  ]},
  rail:{par:490,legs:[
    column('救下班車',5,{sec:0,kinds:['grunt','brawler'],pace:1.1}),
    pair('同時擊破',3,{sec:2}),
    pick('清除哨兵',7,{sec:3,kinds:['grunt','ace','heavy'],air:4}),
    column('第二批追兵',5,{sec:5,kinds:['heavy','brawler'],pace:1.2}),
    duel('對手狙擊手','咬尾二號',30000,{sec:6,kind:'brawler',speed:1.15}),
  ]},
  wakasu:{par:480,legs:[
    pick('清空橋面',5,{sec:0,air:2,kinds:['grunt','ace'],react:7}),
    pick('打下巡空機',5,{sec:1,air:1,kinds:['ace'],wave:3}),
    siege('反包圍',5,{sec:3}),
    pair('同時擊破',3,{sec:5,air:2,kinds:['ace','heavy']}),
    duel('對手狙擊手','逆光',34000,{sec:6,speed:1.25,escort:true}),
  ]},
  aomi:{par:560,legs:[
    pick('清除哨兵',6,{sec:0,kinds:['heavy','grunt','ace'],react:5.6}),
    column('攔下發送隊',5,{sec:2,kinds:['heavy','grunt'],pace:1.15}),
    pair('同時擊破',3,{sec:3,kinds:['ace','heavy']}),
    siege('反包圍',7,{sec:5}),
    pick('打下巡空機',4,{sec:5,air:1,kinds:['ace'],wave:2,react:5.4}),
    duel('對手狙擊手','空印',42000,{sec:6,pace:.92,speed:1.2,escort:true,dmg:900}),
  ]},
};

// 山麓疏散道路。每段各有公路、山側兩個攔截點，車隊在後線待命。
// 六段防線之間各拉開 220 公尺的新路段，一路往東上坡。設計座標（u）只管各段內部的相對位置：
//   hx：設計座標 → 世界座標；hillU：反過來，地形用它把坡面跟著拉長
export const HILL_GAPS=[-355,-101,50,245,428,612];
const SPAN=6,ADD=220;
export const hx=u=>u+HILL_GAPS.reduce((n,g)=>n+ADD*Math.min(1,Math.max(0,(u-g+SPAN)/(SPAN*2))),0);
export function hillU(x) {
  for(const g of HILL_GAPS){
    if(x<=g-SPAN)return x;
    if(x<g+SPAN+ADD)return g-SPAN+(x-g+SPAN)*SPAN*2/(SPAN*2+ADD);
    x-=ADD;
  }
  return x;
}
// 新路段在世界座標裡的範圍
export const HILL_STRETCH=HILL_GAPS.map(g=>[hx(g-SPAN),hx(g+SPAN)]);
const shifted=list=>list.map(([x,...rest])=>[hx(x),...rest]);
export const HILL_LINES = [
  {name:'山腳巴士場', posts:[[-406,68,'巴士總站'],[-389,-78,'候車廊']], reserves:['tank grunt tank','grunt brawler grunt']},
  {name:'坡道住宅區', posts:[[-240,118,'坡道口'],[-210,-70,'診所庭院']], reserves:['grunt heavy tank','brawler grunt brawler']},
  {name:'山溪引道', posts:[[-58,95,'公路橋頭'],[-25,-93,'步道橋頭']], reserves:['heavy tank grunt','grunt brawler heavy']},
  {name:'配水池台地', posts:[[133,62,'配水場南門'],[157,-134,'北側水塔']], reserves:['tank heavy tank','brawler grunt heavy']},
  {name:'林道轉運場', posts:[[323,101,'林道下口'],[355,-101,'纜車舊站']], reserves:['heavy tank grunt','grunt brawler brawler']},
  {name:'疏散隧道', posts:[[506,77,'隧道引道'],[542,-75,'換氣井']], reserves:['heavy grunt tank','brawler heavy grunt']},
].map(l=>({...l,posts:shifted(l.posts)}));
// 商店街在兩條疏散道路之間，東口進街、十字路口分往兩翼。
export const HILL_ALLEY=shifted([[-337,0],[-222,0],[-119,0]]);
// 住宅街沿商店街與兩翼排列。相鄰兩跨共用外觀，各自保有可破壞的外牆、樓板和碰撞。
export const HILL_LOTS=shifted([
  // 中心 x、z、寬、深、樓層、立面樣式
  [-291,174,31,21,4,3],[-229,179,34,22,3,2],[-173,167,29,21,4,4],
  [-262,-121,31,20,4,4],[-191,-130,43,23,5,3],[-150,-142,25,16,3,2],
  [-314,33,31,25,4,2],[-276,48,23,19,5,3],[-193,34,26,24,4,4],[-143,34,31,27,6,3],
  [-308,-29,38,24,5,3],[-258,-26,27,20,3,4],[-185,-30,24,21,5,3],[-138,-27,28,22,4,2],
  // 沿線的宿舍、管理所與療養院
  [-458,-147,45,22,4,3],[99,150,30,17,4,4],[220,-187,38,23,3,2],[315,161,39,23,4,3],[372,-159,42,28,5,4],[463,142,35,22,3,2],[593,-132,28,18,4,3],
]);
export const HILL_VANGUARD=['tank grunt heavy','grunt brawler grunt'];
export const HILL_RAID=['brawler grunt brawler tank','grunt tank heavy'];
export const HILL_RELIEF=['heavy grunt brawler','grunt tank'];
export const HILL_EXIT=[hx(627),10];
// 兩翼各有前沿、後撤掩體，兩翼之間再設一處可停靠的轉角。
export const HILL_COVER = HILL_LINES.flatMap(({posts},sector)=>{
  const walls=posts.flatMap(([x,z],i)=>{
    const side=i?-1:1;
    return [
      {x:x-18,z:z-side*(sector===0&&!i?25:19),w:9,d:19,h:18,type:(sector+i)%3},
      {x:x-64,z:z+side*(sector===3&&!i?32:21),w:13,d:16,h:20,type:(sector+i+1)%3},
    ];
  });
  walls.push({x:(posts[0][0]+posts[1][0])/2-32,z:(posts[0][1]+posts[1][1])/2,w:12,d:24,h:19,type:2});
  return walls;
});
export const HILL_ROUTE = {
  extras:{1:'swarm*40',3:'planes*3',5:'swarm*56'}, cp:[1,2,3,4,5], arena:145, fin:50, par:1030, over:2,
  pts:[[-579,6],...HILL_LINES.flatMap(l=>l.posts.map(([x,z])=>[x,z])),HILL_EXIT],
  secs:HILL_LINES.map((line,i)=>({at:2+i*2,
    amb:HILL_VANGUARD.join(' ').replaceAll('brawler','brawler@side'),
    amb2:line.reserves.join(' '),amb3:[...HILL_RAID,...HILL_RELIEF].join(' ')})),
};

// 隧道山：洞口（PORTAL）往東山體抬升。HILL_MOUND 是山腹表面比坡麓高多少；兩個洞之間與上方由場景另蓋一塊山坡
export const PORTAL=hx(653);
const ramp=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
export const HILL_MOUND=(x,z)=>31+(62+14*Math.sin(x*.021+z*.017)+8*Math.sin(z*.05+1.3))*ramp(PORTAL-24,PORTAL+150,x);

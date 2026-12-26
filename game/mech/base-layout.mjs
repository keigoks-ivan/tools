// 沿海岸往北（+z）的長條基地：八個據點一站接一站，西邊是海、東邊是山，全程不折返。
// 巷道和開敞機庫門共用這裡的座標。
export const BASE_GATE=[247,183];
export const BASE_EXIT=[240,2496];
export const BASE_OPS = [
  {id:'gate', name:'基地南門', point:BASE_GATE, entries:[[199,222],[288,220]], hint:'穿過港區聯絡道，打開基地南門', waves:['tank grunt tank grunt grunt','brawler tank grunt heavy brawler','heavy grunt tank grunt tank']},
  {id:'apron', name:'機體整備坪', point:[242,520], entries:[[240,592],[300,480]], hint:'清出整備坪，取得通往兩翼的道路', waves:['grunt brawler grunt tank tank grunt','tank heavy tank grunt brawler grunt','brawler grunt heavy grunt brawler tank']},
  {id:'power', name:'西翼供電所', point:[60,846], entries:[[4,900],[120,900]], hint:'佔領配電控制室，切斷機庫的裝甲修復電源', waves:['heavy grunt tank grunt grunt','brawler brawler grunt heavy grunt','grunt tank heavy grunt heavy']},
  {id:'motor', name:'東翼車輛庫', point:[420,846], bay:{door:[420,869],inside:[420,888],width:50,height:16}, entries:[[360,900],[477,900]], hint:'奪取調度亭，截斷守軍的戰車支援', waves:['tank tank grunt heavy tank','tank grunt tank brawler grunt','heavy tank grunt tank brawler']},
  {id:'transfer', name:'北區轉運廊', point:[240,1246], entries:[[162,1322],[309,1322]], hint:'兩翼已接通，沿轉運廊攻入第二道圍牆', waves:['brawler grunt brawler tank grunt','heavy grunt tank grunt brawler','tank tank grunt heavy grunt','brawler heavy tank grunt brawler']},
  {id:'docks', name:'西北機甲塢', point:[60,1682], bay:{door:[60,1707],inside:[60,1730],width:59,height:24}, entries:[[2,1740],[120,1740]], hint:'進入整備機庫，擊退塢內的機甲梯隊', waves:['heavy grunt heavy grunt tank grunt','grunt brawler tank grunt brawler grunt','tank heavy brawler grunt grunt heavy']},
  {id:'launch', name:'東北出擊場', point:[300,2040], bay:{door:[300,2063],inside:[300,2083],width:51,height:21}, entries:[[360,2090],[240,2096]], hint:'從連通道切進出擊場，截下最後的出擊梯隊', waves:['brawler brawler grunt heavy grunt','tank heavy tank grunt brawler','grunt brawler grunt brawler tank','heavy grunt brawler grunt heavy']},
  {id:'hq', name:'基地指揮庭', point:BASE_EXIT, entries:[[120,2520],[360,2520]], hint:'擊破基地司令機與近衛，接管指揮塔', waves:['tank grunt tank grunt tank grunt','brawler heavy grunt brawler grunt tank','heavy grunt heavy grunt tank grunt','brawler grunt tank grunt heavy grunt']},
];

// 據點之間的隔牆閘門：前一區接管、全隊通過後關上，封住退路。z＝牆的位置，after＝要先接管的據點
export const BASE_WALL={x0:-17,x1:496,gap:62};
export const BASE_GATES=[{z:360,after:['gate']},{z:720,after:['apron']},{z:1080,after:['power','motor']},{z:1440,after:['transfer']},{z:1920,after:['docks']},{z:2280,after:['launch']}];

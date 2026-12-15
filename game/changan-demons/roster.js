import { HEROES } from '../3d-next/heroes.js?v=20261002w';
import { finales } from './finale.js';

// Keep the original clip timing. Each travel distance and area belongs to this campaign.
function moves(base,names,adjust){
  return base.map((move,i)=>({...move,...adjust(move,i),name:names[i]}));
}
const {violet,azure,amber,jade}=HEROES;
const pierce=m=>({radius:m.radius+95,projectile:{...m.projectile,pierce:(m.projectile?.pierce||1)+1}});
export const roster={
  violet:{...violet,name:'沈照月',mark:'月',weapon:'環首刀',style:'追月連斬',special:'月落長安',
    description:'五段連斬步步追身，收招時回旋掃開包圍。',aimRange:215,aimArc:1.42,
    chain:moves(violet.chain,['探月','逐影','弦月','滿輪','歸鞘'],(m,i)=>({radius:m.radius+25,dash:[180,145,80,45,0][i]})),
    charges:moves(violet.charges,['攬月','穿雲','鏡花','碎玉'],m=>({radius:m.radius+24})),
    heavy:{...violet.heavy,name:'照夜',radius:234}},
  azure:{...azure,name:'裴行川',mark:'川',weapon:'鎮門劍',style:'橫掃破陣',special:'山河倒傾',
    description:'大開大合，蓄勢落地時震破盾陣。',aimRange:260,aimArc:1.25,
    chain:moves(azure.chain,['截江','斷流','開山'],(m,i)=>({radius:m.radius+35,damage:m.damage+(i===2?5:0)})),
    charges:moves(azure.charges,['破關','山鳴'],m=>({radius:m.radius+46})),
    heavy:{...azure.heavy,name:'崩城',radius:320,finisher:25}},
  amber:{...amber,name:'燕飛紅',mark:'燕',weapon:'流火雙刃',style:'穿身疾舞',special:'八方流火',
    description:'連續突進切過敵群，閃避後立即反擊。',aimArc:1.55,aimRange:208,speed:1.24,
    chain:moves(amber.chain,['點火','飛花','連環','破風','驚鴻','落霞'],(m,i)=>({dash:i%2?255:125,radius:m.radius+14})),
    charges:moves(amber.charges,['掠燕','流霞','折柳','穿花','燎原'],m=>({dash:(m.dash||120)*1.14})),
    heavy:{...amber.heavy,name:'飛燕過庭',dash:785}},
  jade:{...jade,name:'蘇青蘿',mark:'蘿',weapon:'碧羽弓',style:'穿雲齊射',special:'千羽落星',
    description:'羽箭穿透前排，重擊蓄力貫穿縱列。',aimRange:655,
    chain:moves(jade.chain,['聽風','雙雁','散花','連珠'],pierce),
    charges:moves(jade.charges,['貫雲','春雨','追星'],pierce),
    heavy:{...jade.heavy,...pierce(jade.heavy),name:'一線天'}}
};
for(const id in roster)roster[id].flurry=finales[id];
export const heroFor=id=>roster[id]||roster.violet;

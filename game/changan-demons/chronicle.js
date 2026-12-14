// Story order is independent of the travel graph. Future cities have roads only.
export const volumes=[
  ['長安','車下多一影',1,'蝕日獸尊','西市的影兵喊了聲「阿姊」。循著一封遲來的家書，把亡軍的名字一個個念完。'],
  ['洛陽','死人領糧',12,'斷籍侯','阿七死後，仍有人按月替他領糧。沿天街追查兩本帳，從掌印使手裡奪回真簿。'],
  ['太原','空營點卯',18,'無面都尉','三百人照常答到，營房卻是空的。裴行川認得點卯聲，那是他親手埋葬的舊部。'],
  ['涼州','百里無鈴',24,'噤聲駝王','商隊過關前都要交出一段記憶。燕飛紅領回自己的駝鈴，卻再也叫不出母親的名字。'],
  ['敦煌','壁上歸人',30,'借相夫人','壁上多了一隊歸鄉的軍士。蘇青蘿發現每多畫一筆，城中就少一個活人的影子。'],
  ['成都','蜀錦藏名',37,'織夢郎君','名字被織進貢錦。拆掉錦上的字能救人，卻會讓失去記憶的家眷再也認不出他們。'],
  ['襄陽','一江兩岸',44,'伏波判官','江上兩批難民同名同姓。守將只肯開一次門，四人得在天亮前讓兩岸的人彼此相認。'],
  ['廣陵','萬舟歸一',52,'千帆水府君','漕船空倉北上，吃水卻一艘比一艘深。船底載著全天下送往長安的名字。'],
  ['長安','最後一聲到',60,'司命君','名冊只剩最後一行。司命君答應讓阿七回家，只要沈照月把自己的名字交給他。']
];

export function chronicle(save){
  return '<p>天下卷　／　失名之人</p><div class="volume-list">'+volumes.map(([city,title,level,boss,story],i)=>{
    const status=i===0?'七戰 '+save.story+' / 7':i===1?save.east.wins?'已平定':'軍令 '+save.east.step+' / 9':'大關籌備中';
    return `<details ${i===(save.story<7?0:save.east.wins?2:1)?'open':''}>
      <summary><b>${city}　${title}</b>　Lv.${level}　<span>${status}</span></summary>
      <p>${story}</p><div>守關敵將　${boss}</div>
    </details>`;
  }).join('')+'</div><p class="note">驛路遭遇可自由討伐。長安七戰與洛陽大戰已開放，後續卷目為故事預告。</p><button class="gold" data-link="journey">回到行旅圖</button>';
}

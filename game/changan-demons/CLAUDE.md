# 大唐鎮魂錄 · Claude Code 交接

本目錄是 `game/changan-demons/`，演進自長安場景和共用戰鬥引擎。先讀 [STORY.md](STORY.md)，再看 [land.test.mjs](land.test.mjs)、[journey.test.mjs](journey.test.mjs) 和 [campaign.test.mjs](campaign.test.mjs)。注意隔壁的 `game/changan/` 是另一款遊戲。這次沒有改共用套件。

## 本機執行

從儲存庫根目錄執行。使用既有靜態檔和瀏覽器 import map，無需打包。

```sh
node --test game/changan-demons/*.test.mjs
python3 -m http.server 8768 --bind 127.0.0.1 --directory game
```

開啟 [本機遊戲](http://127.0.0.1:8768/changan-demons/)。測試環境用 Node 22、Chromium 及 WebGL 2。需服務整個 game 目錄，模型、字型、配樂與 Three.js 有跨目錄相對路徑。部署前留意 index.html 的 import map 與 main.js 版本號。主分支由網站自動發佈。

## 下一次可以直接交給 Claude Code 的任務

> 請讀 game/changan-demons/CLAUDE.md、STORY.md 和 journey.test.mjs。從敦煌「壁上歸人」開始，製作石窟戰場、明暗辨畫、蘇青蘿故事和借相夫人。維持已開放的八城驛路、長安、洛陽、太原與涼州進度。考證地理與建築，標示推演。先實測主線單人與輪換出戰的等級曲線，再決定敦煌傷害和經驗。加上讀檔、重戰和頭目測試，最後更新交接文件。

## 檔案與責任

| 入口 | 內容 |
| --- | --- |
| index.html、main.js、journey.css、souls.css | 封面、大地圖、選單、場景生命週期、存讀檔按鈕及 HUD。enter 選擇戰鬥類別，event 接收遊戲事件。 |
| controls.js、style.css | 戰場與行旅共用觸控。畫布、搖桿和 data-do 以 Pointer Events 收輸入，攔截瀏覽器的原生連點手勢。選單與行旅按鈕靠 click，須保留捲動和點擊。 |
| journey.js、travel-screen.js、chronicle.js | 八站十一條雙向路，二維輿圖用於指路與快速旅行。townMark 的城樓剪影對應 landscape.js 的微縮城池。天下紀事列九個故事節點，含兩次長安。 |
| land.js、land.test.mjs | 城門、驛路、山寺、地形碰撞與路口指引。地表使用輿圖座標減去長安的 (400,244) 再除以二。城門是互動點，forts 是後方的建築中心。 |
| landscape.js、roaming.js | Three.js 微縮山河、橋面、城牆、植被、角色、敵軍、鏡頭、雷達與鍵鼠觸控。與戰鬥共用 renderer 和 team，切回行旅時用 team.enter 重設。 |
| regions.js、records.js | 舊檔讀入、型別驗證、三卷手動存檔與長安戰役檢查點。 |
| roster.js、growth.js | 四將基本動作和成長。profile 每次複製連段，避免改到其他角色或共用動作庫。 |
| director.js | Battle 繼承 ../2d/combat.js 的 Arena。1 公尺相當於模擬空間 60 單位。point 將單位轉為世界座標。傷害、經驗、格擋和尋路在此銜接。 |
| campaign.js、operations.js、siege.js、briefing.js | 長安七戰與軍令。普通自由討伐仍能快速破兩旗見王。單場守城三波，劇情守城六波。 |
| ambush.js、frontier.js | 驛路遭遇，林道、山隘、沙地。三種敵軍編制，三或四輪後擊破首領。新遭遇勝利回原地，舊版行旅存檔中的伏擊仍送到目的地。 |
| district-art.js、festival.js | 長安各境的陳設、燈籠、儀仗與火光。同一場景共用一套 lanterns，避免覆蓋地面光照貼圖。 |
| riverfront.js | 洛陽與太原共用河面與城門內景。freight 建造洛水貨船，fenValley 建造汾河對岸與遠山。河面以天空貼圖與岸線估算倒影。 |
| luoyang.js、east-city.js | 洛陽九令、軍情、斷籍侯與連續戰場。easternCapital() 進城時載入 luo/ 的地表貼圖。沿街房舍與營地定位後再烘焙接觸陰影。洛陽使用獨立 east 存檔，不能寫入長安六境 cleared。 |
| taiyuan.js、jin-city.js | 太原八令、晉陽三營、無面都尉與旗陣。獨立 north 存檔。 |
| liangzhou.js、liang-city.js、hexi.js | 涼州八令、雙路商隊、渠橋、噤聲駝王。hexi 保存進度。hexi.js 負責遠景、地表、渠水與河岸。liang-market.js 繪製商樓、秋樹與關城掛幡。caravan-art.js 依商隊的 x 座標區分西路藥箱和東路絹卷，以 z 座標與 walking 驅動腳步。洛陽和太原也使用 liang-market.js 的 autumnGrove，樹色由各城指定。operations.js 的 escort 交給戰役推進。main.js 將 caravans、bells 傳給場景。 |
| scenery.js、actors.js、fx.js、hud.js | 建立與釋放 3D 場景、角色動作、目標環與雷達。新城市需有音樂和 wind 對應。洛陽、太原、涼州的曲目與渲染方式見 score/CREDITS.md。 |

## 行旅操作與狀態

封面只留繼續遊戲、新的旅程、讀取存檔、遊戲設定。新旅程選擇行旅武將，確認後進入長安城外的大唐行旅（roam），可自由探索。於城門按 F 主動接取第一戰，直接顯示軍情。第二至第七戰保留即時過場。Esc 開啟遊戲選單，武將分頁在自由出戰時可換人，行裝與技能分頁跟著所選武將切換。系統分頁處理存檔、音量、視角和操作說明。

WASD 或左側搖桿自由移動，R 騎乘，拖曳或方向鍵調整視角，滾輪或加減鈕調整遠近，C 面向下一個路口。接近城門、山寺或旗幟按 F 或右下角動作鈕。M 或右上角雷達開啟輿圖，可選目標指路或快速返回已抵達的城鎮。長安城門可接七戰、守城和六境討伐，城外軍營可挑戰千人斬。洛陽、太原、涼州大戰在各自城門接取。

- 進入城門範圍解鎖驛站。長安、洛陽、太原與涼州可進城戰，其餘四站先提供行旅與周邊遭遇。
- 妖軍可繞過。擊敗後旗幟改為青色，原地可再戰。每區太平度等於已清道路數占該區全部道路的比例，每區首次達滿獎勵 200 經驗。古寺初訪給 250 經驗，重讀無獎勵。
- 現有地圖為遊戲縮景，三座山寺、伏兵位置和河道為創作。新增城鎮時同步設定 journey.js 的地標、land.js 的朝向與通路，調整河道後重新驗證橋樑、主路和出生點。

## 主線選將

`deployment.js` 的 requiredHero 讀取長安各戰的 lead 與 story 進度，外地各卷用 lead 和 record 所指的 wins。首次勝利前固定武將，重戰開放四人。驛路、自由討伐、單場守城、千人斬可自由選將。新增主線大關時設定 lead 和 record，並同步更新天下紀事。
行旅偏好保留於 save.hero。固定出戰時由 Battle.heroProfile 決定經驗、招式與行裝，讀檔不另存解鎖旗標。

西市首戰用 campaign.js 的 MarketBattle，擊敗 3 名影兵或突進至南街 z ≤ 22 時凍結戰場，點選追將或護車後才繼續。checkpoint.choosing 記錄未決的急報，完成其中一路即可北上市鬼戰。沿用 checkpoint 的 index 0 未選、1 重開已選支線、2 進王戰，舊西市第 3 令也接王戰。support 用 hold 或 hunt，僅本戰生效。兩旗只供場景定位，朱雀大街的 AvenueBattle 在兩旗收復後暫停，index 1 為追將或北車，2 為取印或南車，3 為王戰。追將破甲，雙車救援讓王戰每輪只留一處火陣。其餘長安戰役仍用原流程。

## 成長與敵軍

- 千人斬只在第 100、500、1000 斬發給當下出戰者 10、30、60 經驗，首次擊敗妖帥另加 40。沿用存檔 rushTime 判定首勝，四將共用一次。無逐兵獎勵。結算列出各段實得值。
- 一般戰役普通妖兵 4、妖將 16、頭目 100 經驗。每場第 41 至 100 斬減半，101 起四分之一，頭目免斬數衰減。自由選將時高於戰場 rank（長安以 6 計）4 級減半、8 級四分之一，兩者相乘後無條件捨去，最低 1。固定武將免等差衰減。驛路首領另獎 50 加路線等級的 25 倍，洛陽勝利另獎 1200，太原另獎 1800，涼州另獎 2400。出戰武將獨立成長，沒有後備共享。每次擊殺依當前角色結算。
- growth.js 的 costs 依目標等級 2 至 60 逐級設定費用，required(L) 為累計值。技能頁可展開各級經驗表。存檔 xpVersion 為 2，無版本的舊檔按舊公式 `(L-1)*(75+25*L)` 保留等級，等級內進度等比例換算並向下取整。每級生命加 5、攻擊加 3，防禦百分比依 `round(45*(L-1)/(L+24))`。四將在 2、5、10 級開放新的輕擊段和接重擊分支，招式表在換將頁。沿用已載入的角色動作片段。
- 長安前兩戰最多兩名敵人同時出手，中段三名、後段四名。隨進度縮短起手與恢復時間。除西市、朱雀大街與守城外，旗陣後先守可每 8 秒回復 8 點生命，先斬將獲得 15 攻擊加成。兩個目標都要完成。
- 城外、洛陽、太原與涼州使用固定建議等級。每低一級，輸出除數對普通敵人增加 0.06，對頭目增加 0.16。高等回舊城不會反向抬高敵軍。洛陽初期四個同攻位，兩次破印各增加一位。首領有 720 生命，到 480、240 時各召兩名掌印使。測試必須覆蓋大傷害不跳階、封印不掉血、兩次解除後確實能結算。
- 太原建議 Lv.18。無面都尉有 960 生命，降至 640、320 時各發動一次借名。角色須從圈外走進真旗破咒。誤入假旗只觸發一次伏兵，角色原本站在圈內需離開重進。五個同攻位逐階增至七個。勝利設定 trip.target 為涼州，七戰解禁後仍可自由選擇行旅順序。
- 涼州建議 Lv.24。藥隊在西、絹隊在東。首兩令選擇支援，也決定兩隊過渠順序。每隊走 89 步，在 0、32、64 步遇襲。金印妖將倒下且玩家在 6 公尺圈內才前進。駝王 1200 生命，800、400 各一次日月星陣，第二次取消過陣音效。旗語與雷達全程可見，勝利設定 trip.target 為敦煌。
- 新制以 campaign.test.mjs 的平地高傷害模擬依序首通長安七戰，不打其他模式。西市選護車、朱雀大街選馳援雙車，各戰出戰者結算等級依序 1、1、2、2、3、3、3，進洛陽前 violet 為 Lv.3，建議先在驛路歷練。
- 先前可自由換將時，用 campaign.test.mjs 的平地與高傷害方式連跑七戰及三座城，略過驛路與自由戰。單將依次達 Lv.18、23、27、31。每戰按 violet、azure、amber、jade 循環換將，涼州前依次 Lv.16、8、10、15，涼州後 Lv.16、16、10、15。這是擊破數與經驗的模擬，沒有測真人手感。
- 敦煌起仍是設計稿。驛路等級和城市大戰等級分開。千人斬新檔單將首勝 140 經驗為 Lv.1，後續每勝 100，連勝五場才升 Lv.2。上方舊版估算不適用於新制。尚未以真人全程通關資料校準。

## 存檔相容

自動存檔使用同一來源的 localStorage 鍵 `changan-demons-v1`。手動三卷使用同鍵後加 `-slot-1` 到 `-slot-3`，內容為日期與完整存檔快照。讀卷確認後取代自動檔並直接接續。新的旅程用獨立物件 fresh，確認人選時才以 `-slot-previous` 備份舊進度。started 表示已選人，onRoad 記錄最近是否在行旅，避免行旅存檔誤回之前的戰役。舊檔用 hasProgress 辨認。正式站和 localhost 不共用存檔。

- 保留原有 story、hero、outfits、cleared、relics、secret、kills、siegeBest、rushTime、reinforcement 及鏡頭選項。
- 手機橫直向都要檢查連按攻擊、重擊和點地面，推著搖桿同時出招，放開後搖桿應歸位。從大地圖按 ＋／− 只改變行旅鏡頭，前後檢查 visualViewport.scale 維持 1。打開輿圖後測試切換目的地與面板捲動。
- 新旅程由 openingTrip() 建立，trip.seal 從 approach（城外驛道）到 capital（抵達城門），通關第七戰才清除並指向洛陽。舊檔無 seal，不追加限制。測試開局步行、城外快速旅行限制、進城、讀檔與第七戰通關。切換新旅程時保留 trip 物件參考，既有大地圖會重用它。
- xp 以四名武將 id 為鍵。trip 的 city 是最後到訪的城鎮。pos 是行旅中的平面位置，mounted、target、visited、shrines 保存坐騎狀態、目的地、驛站和山寺。won、pending 使用 roads 的穩定索引，新增道路時附在尾端。pack 記下敵軍編制，field 區分新世界遭遇與舊版途中遇襲。舊存檔依已完成道路的兩端補登驛站。
- checkpoint 是長安戰役的旗陣、軍令順序和支援選擇，或守城波次與波初耐久。east、north、hexi 各有 step、support、wins。洛陽 0–9、太原與涼州 0–8，軍令獨立保留，勝利歸零 step。自由戰只保留成長和紀錄，重入驛路從當場開頭再打。行旅位置可保存，戰場內不保存單幀位置、生命、敵軍或倒數時間。
- 新城需擴充 regions.js 的驗證和舊檔預設。勝利只結算一次，戰敗可重試，跨城不得重設其他進度。

## 主視覺與網站

網站大廳使用 `games/index.html`，遊戲及分享預覽沿用 `/game/changan-demons/`。涼州遠景 `views/hexi.jpg`、商道地表 `views/trail.jpg`、軍情圖 `views/liangzhou.jpg`、`views/luoyang.jpg`、`views/taiyuan.jpg`、原創封面 `souls.jpg` 與輿圖背景 `mountains.jpg` 由內建 ImageGen 生成，城鎮位置、路線、主角和標記由程式繪製。輿圖為遊戲示意，河道不作史實依據。涼州城景為藝術想像，舊遠景 `views/qilian.jpg` 已停用。標題字 `title.woff2` 使用辰宇落雁子集並改名 Tang Moon Ink（[授權](../changan/assets/OFL-signature.txt)），城名與選單 `cities.woff2` 使用 LXGW WenKai TC Medium 子集（[授權](../changan/assets/OFL-journey-ink.txt)）。

## 驗證與資產

1. 用通過長安七戰的存檔，在輿圖選洛陽指引方向，從長安出發，按 C 看向洛陽，騎馬過橋。靠近紅旗先按 F 再按 Esc 繞行，重試迎戰。勝利後確認在原地、旗幟變色。走進洛陽範圍後存入卷一，快速返回長安，再讀卷一驗證位置與坐騎。
2. 西市試護車失守、追將截停與放跑增援；朱雀大街破兩旗後，分別選擇追將破甲與雙車救援。重載確認軍令與加成。檢查六波和獨立三波互不影響。
3. 洛陽用 R 騎乘跨天街，沿青圈渡橋至端門。測每個目標的可走性、兩次破印、首領死亡以及勝利後的太原線索。自動測試直接對敵軍結算高傷害以驗證流程，不能代替手感測試。
4. 太原分別先守戰鼓、先截斥候，讀取每一令。驗證兩次旗陣互換、誤選伏兵、首領護盾、勝利及涼州指引。
5. 涼州兩路分別測試離隊停步、金印攔截、過橋與重讀。兩輪封聲測試玩家原本站在第一旗時須重進，檢查雷達、亮圈及敦煌指引。
6. `prologue.js` 仍使用即時過場。七戰中文影片是 Mac 本機試片，未接到正式遊戲。位於 `~/.codex/visualizations/2026/12/12/01a26b12-0f77-7ab0-8cde-288a347d32e7/changan-chronicle/film/west/mandarin/`，有 Changan-Mandarin.mp4、七段 chapter-N-zh.mp4 及合成、混音、封裝腳本。使用本機 Qwen3 合成中文聲音，沒有逐字嘴型對齊。既有 Flow 點數授權僅限原七戰，本次沒有消耗。不要將模型快取或原始素材提交到網站。

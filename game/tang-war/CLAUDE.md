# 烽火大唐（/game/tang-war/）

唐朝歷史版的「一個人打一支軍隊」。四位虛構女主角（沈照月、裴行川、燕飛紅、蘇青蘿）在安史之亂的 18 場真實戰役裡，幫真的唐朝將軍打仗。跟 `game/changan-demons/` 是兩個遊戲，但借它的街道、馬、環境聲。

## 規矩
- 不用任何別家遊戲的名字、人物、圖、音樂。
- 歷史要對。改戰役文字、人物頭銜前先看 `HISTORY.md`（逐條對過通鑑與兩唐書），編的地方要在該戰役的 `fact` 寫明「編的」。
- 重點是爽：人多、打得飛、一場要夠長。玩法一眼看懂，按鍵不再增加（12-17 持有人要求加了 E 擋）。危險只有一種提示：敵將舉刀發紅光，按閃避。紅光只給 `hard` 的招（一個敵將 6～9 秒一次），平常招不發光、傷害小、不打斷玩家。Q 是鎖定敵將，附近沒有敵將就把鏡頭轉到背後。
- 人物、盔甲、動作由 Claude 做；場地、按鈕、血條交給 Codex，說明在 `ART.md`。不用「真臉」頭（持有人覺得醜）。
- 圖片和文字當過場，不做影片。每頁保留 noindex。測試一律靜音，只清 `tang-war.` 開頭的 localStorage。

## 檔案
- `war.js` 戰場規則，純 JS，node 可直接跑。單位公尺；北是 −z；side 0 唐、1 敵。「狂」＝連擊 150 觸發 9 秒；大招滿兩格放大版。
- `mission.js` 照 `parts` 一段一段跑一場戰役；`weight` 是全部戰役的長度與難度；每隔一陣子派一名校尉殺進來。
- `battles.js` 18 場的資料、故事、目標（`n` 照陣列順序自動編號，插新關只要放對位置）。
- `plays.js` 各種段落產生器；`rush()` 是每場的大軍壓境。另有四種段落（12-17 加長時做的）：`waves()` 四波人、`hold()` 撐住幾秒等援軍（時間到 `m.cavalry()` 騎兵從背後衝過去）、`heads()` 斬幾個小將、`charge()` 騎馬來回衝。最後的敵將有 `up:'台詞'` 就會在半血時發狠一次（`war.js` 的 `onRise`）。`titles` 可改某人在那一場的官名。
- 按鍵（12-17 持有人說招式跟不上手）：`war.js` 的 `press()`／`take()` 把每一下都排隊，`h.quick` 是出招速度，排越多越快。按重擊時，前面還沒打出來的輕擊直接算進段數（砍砍砍重＝第 3 式馬上出來）。閃避、大招隨時可以打斷出招。按住不放是慢慢連打。
- `plays.js` 另有八種不是單純打架的段落（12-17 夜，持有人要「多幾關、變化更多」）：`sneak` 摸哨兵（`u.watch` 光錐，被看到就吹號來一波、不算輸）、`ambush` 路邊埋伏（`u.march`）、`drumming` 輪流打鼓、`guess` 猜真將軍、`pursue` 騎馬追人（`o.route`）、`grab` 抓人放馬背（`o.held`）、`lead`／`herd` 帶馬與趕馬（`w.flock`）、`beacons` 點火嚇人、`asleep` 夜襲。都沒有加按鍵。段落寫 `sky:'night'|'dawn'|'day'` 會慢慢變天色（`land.js` 的 `mood`）。機器人用 `s.tip` 知道該去哪裡，玩家看不到。
- `arts.js` 招式。`cast.js` 人物，`like` 可借別人的 3D 身體。`save.js` 存檔、戰功、成長。`atlas.js` 大地圖。
- `land.js` 自己畫的 14 張場地（`themes` 一張一行）；`places.js` 選場地，並借長安、洛陽、太原、涼州的街道（牆變成 `war.walls`）。`props.js` 囚車、火船、落石等。
- `heroine.js` 四位女主角的模型；`generals.js` 將軍；`troops.js` 小兵；`forge.js`、`wardrobe.js` 盔甲與衣服；`motion.js`、`rig.js` 動作；`stride.js` 出招時讓腳踩地、跨步（動作檔是原地揮刀，沒有它會像在滑）；`effects.js` 刀光。
- `sculpt.js` 新的 3D 身體（`men/<代號>.glb`，`sculpted` 有列的才用，沒列的退回 `wardrobe.js`／`heroine.js` 舊身體）；`cape.js` 會飄的披風；`spear.js` 長槍動作，用程式寫的（先定槍的路線，再算身體）。`art/faces/` 頭像。
- 自由模式：`arts.js` 的 `lords` 是可選的唐將，招式借同兵器的人（`kit`），李光弼用長槍自己一套。不寫進故事紀錄。選的人本來就在場時，`mission.js` 的 `begin` 換一位女主角站他的位子。加新唐將：`arts`、`lords`、`cast` 的 `pitch`／`tint`／`weaponName`。
- 唐將各有自己的招式：`arts.js` 每人一套 `chain`（輕招順序）與帶 `say`、`act` 的專屬重招，`war.js` 的 `signature()` 執行 `act`（riders 騎兵、arrows、pits 地道、heal、leech、steady、hunt）。
- 合體大招：兩格滿、18 公尺內有自己人（不是俘虜），按大招就一起放。`war.js` 的 `partner()`、`pair()`；大頭照在 `art/faces/big/`。
- 擋（按住 E）：`war.js` 的 `raise()`、`stepGuard()`、`block()`。前面 230 度全擋，背後會被打；紅光擋得住但扣一點血、退一步；剛舉起 0.24 秒內擋到＝彈開，紅光被彈開的敵將直接露出破綻。落石和火不能擋。姿勢在 `spear.js` 的 `guards`（五種兵器各有舉著、被打、彈開三段）。
- 弓（12-17 持有人說偏弱）：`arts.js` 有 `far:true` 的招都是弓。`war.js` 的 `cleave()` 讓弓手身邊 3.1 公尺一圈也打得到（重箭 3.6），不然被圍住只射得到前面一條線；`blast`／`blasts` 是箭落地爆炸的半徑與數量；輕箭可以邊走邊射。改弓之後要量被圍住時的傷害，別只看正面。
- 大招十六種，一人一種，在 `musou.js`：`go` 走多快、`beats`／`beat` 幾下多快、`bite` 對敵將多痛、`glow` 顏色、`hit` 每一下做什麼；`arts.js` 的 `special.kind` 指過去。改了要看力道是否差不多（90 個小兵約倒 30～90）。
- 血量：`war.js` 的 `LIFE` 是全體倍數（12-17 持有人說太容易死，1 → 1.8）。
- `smith.js` 兵器五級，打贏長點數，存在 `save.arms`；四級重擊噴火、五級落雷。
- 小兵：`troops.js` 每種兵三種遠近；`muster.js` 是新身體版（`bodies` 對照哪個兵用哪個身體），`sculpt.js` 的 `sculpted` 有那支軍隊全部的代號才啟用，否則整支退回舊身體。六種小兵、兩種百姓（`folkm`、`folkw`）都已上線；`troops.warm()` 在載入畫面先畫一次，開場才不會頓。燕軍黑衣的藍色在 `muster.js` 的 `dye`。
- 身體的做法在外接碟 `/Volumes/X10 Data/tang-war-art/`：`sheets/v2/` 正面圖＋`sheets/back/` 背面圖 → `tools/queue2.sh` 轉 3D → `tools/make.sh <代號>` → `men/`（小兵用 `make.sh tspear 9000 1024 2400,650`，會附兩份輕量版），先看 `work/<代號>/proof.jpg`。關節要微調寫在 `tools/joints.json`。改了 `men/` 要把 `sculpt.js` 的 `glb?v=` 加一。
- `main.js` 迴圈、鏡頭、聲音、頁面流程；`hud.js`、`input.js`。
- 從別的遊戲 import，不要為了這裡去改：`../3d-next/`、`../changan-demons/`、`../changan/`。
- `type/` 毛筆字型只含用到的字，缺的字會用系統楷體。

## 潼關樣板關（12-17 深夜，持有人：「先把潼關這一關做到最好」；他滿意後才照著做其他 17 關）
- `gorge.js` 潼關專用場地：一邊崖、一邊黃河、後面關樓；`burning()` 變成火燒後的天色。地面貼圖在 `art/ground/`。
- `drama.js` 演出引擎（鏡頭、走位、黑邊、字幕、配音、落石），`scenes.js` 每場戲的鏡頭表；戰役段落寫 `scene:'名字'` 就會在那段開始前演。演的時候戰場停住，點一下換下一句，「略過」整段跳過；自由模式與 `window.__blind`、`window.__noscene` 不演。崔乾祐是舊身體，不要近拍，近景用畫的。
- `poses.js` 演戲用的姿勢（擔心、遞東西、指、喊停…）；`flames.js` 會動的火焰，`war.fires` 與演出都用它。
- `voice/` 配音：`lines.js` 由程式產生，用「誰＋那句字」對到聲音與表情，**改台詞就要重錄**，不然那句沒聲音。表情頭像在 `art/faces/mood/`（1 高興 2 擔心 3 喊 4 難過）。
- 重錄做法在外接碟 `/Volumes/X10 Data/tang-war-audio/voice/`：改 `tongguan.json` → `osascript -l JavaScript hans.js` 轉簡體（給模型念，繁體會念錯）→ `speak.py` 錄四版 → `choose.py` 讓 Gemini 無聲挑最好的 → `bind.py` 打包。低於 7 分的重錄。
- 劇情圖在 `art/story/`。Chrome 不通時可用 `agy` 的生圖工具，附參考圖，一樣好。
- 看演出：`~/tang-war-tools/ear/scene.sh <場名> <輸出.jpg>` 每鏡一張拼圖；整場含演出：`full.mjs`。

## 長安樣板關（12-18，持有人看過潼關後說「可以，做下一關長安」；做完等他試玩，再做下一關）
- 故事主線是燕飛紅：被鄰居罵「你跟他們是一夥的」，最後王婆婆站出來說「她是我們這條街的」。五場戲：`home`、`cage`、`cuig`、`gate`、`sun`。
- 場地 `ward`（新檔，不再借別的遊戲的空廣場）：`ward-plan.js` 是房子、牆、樹、小東西的位置和 `walls` 格子，純資料，`battles.js` 的 `field:ward` 直接用，所以 **node 測試也有牆**；`ward.js` 只管畫。南到北：麵攤巷子 → 西市 → 大街 → 開遠門。改位置只改 `ward-plan.js`。
- 天色 `sky:'curfew'` 是宵禁的晚上。城門：事件 `doors`（`m.w.emit('doors',{v:1})`）或演出裡的 `d.doors(1)`。
- 店面、瓦、牆的貼圖在 `art/ground/`（`shop-*`、`tiles`、`plaster`、`boards`），燈光是從貼圖的暖色自己亮的。`flames` 的 `s` 可以把火縮小。
- 配音 `me` 的台詞每個可選主角都要錄，名單在 `changan.pages.json` 的 `me`。`cast` 的 `look.grey` 把頭髮變白。
- 圖在外接碟 `tang-war-art/story/changan/`：`list.py` 生圖（Gemini 一次約 8 張就要等 3～4 小時）、`put.py` 放進遊戲。夏天的戲要在提示裡寫「沒有雪」，參考圖有雪會跟著畫。

## 雍丘樣板關（12-18，持有人玩過長安說「可以，做雍丘」；做完等他試玩，再做下一關）
- 主線是蘇青蘿（這關她第一次能選）：醫生的女兒拿起弓。五場戲：`straw`（草人借箭、遇到三人）、`friend`（令狐潮城下敘舊勸降）、`rope`（五百人垂繩下城、「醫生的手不能抖」）、`boy`（火燒的營裡替十五歲燕軍小兵包紮，他說北邊有個唐軍俘虜天天擦鞋＝阿七的線索，跟太原那關接得上）、`six`（天亮雷萬春臉中六箭不動、天道與人倫、開門出城）。
- 場地 `siege`：`siege-plan.js` 是城牆、柵欄（三個缺口對三條路）、帳篷、砲、望樓、營火的位置和 `walls` 格子，純資料，node 測試也有柵欄；`siege.js` 只管畫（磚牆、城垛缺口插木柵、吊著插滿箭的草人、地上五千支箭、梯子、敵營、山上四萬人的營火）。城牆頂 y＝9.6（`scenes.js` 的 `WH`），站牆上的人 z 用 49.2；從下面拍牆上的人，鏡頭要放在 z 32～34、高 5～6，不然被城垛擋住。
- 城門跟長安一樣用 `doors`（`main.js` 改成 `place.ward||place.siege`）。`kid` 借 `yspear` 身體，演出裡縮成 0.9。
- 配音：`yongqiu.json`；念錯的字只改 `yongqiu.hans.json`（給模型念的簡體）用同音字，例如「張」被念成 cháng 就改「章」、「營」改「贏」，畫面上的字不變。錄音用的 Python 在 `/Volumes/X10 Data/Documents/Codex/2026-11-23/https-research-investmquest-com-learn-https/work/video-cache/prosody/venv/bin/python`。
- 圖在外接碟 `tang-war-art/story/yongqiu/`（`list.py`、`wait.sh` 每 20 分鐘重試、`put.py`）。參考圖 `style1.jpg` 裡有照月和阿七，風景圖要寫「前景不要有人」，不然會被畫進去。

## 白沙渦樣板關（12-18，持有人說「烽火大唐 繼續」；做完等他試玩，再做下一關）
- 主線是裴行川：她覺得欠沈家一條命（阿七把馬給她），整晚搶走在照月前面；最後照月說「他想要你活著，不是要你還」。五場戲：`reeds`（蘆葦裡、飛紅拿下鈴鐺、行川教怎麼躲燈）、`dream`（營裡有兵說夢話「娘，我想回家」，行川說阿七說夢話都叫姊姊）、`loud`（城裡的人到齊，行川大喊「全營起來了」）、`road`（天亮躲在桃陵路邊，「這一次我走前面」）、`free`（張巡放被抓來的兵回家，說夢話的那個兵也走了；照月跟行川說開；曳落河來了）。
- 場地 `shoal`：`shoal-plan.js` 是河岸線（`west`／`north`／`shore()` 離水幾公尺）、地面高度、帳篷、營火、燈籠、漁船、網、車、柳樹、蘆葦裡的空地 `clearings`，純資料；`shoal.js` 只管畫（自己的沙地與草地、河水、蘆葦、帳篷、霧）。場內地面高度一律 0，演出的人放哪裡都站得穩。帳篷位置沿用舊版（哨兵與睡兵是照它調的）。
- 蘆葦近拍很醜（是平面貼圖），鏡頭離蘆葦 2 公尺以上；要在蘆葦裡拍戲就在 `clearings` 開一塊空地。
- 張巡的 3D 臉近拍不好看，跟雍丘一樣只拍中遠景，近景用畫的。
- 新人物 `dreamer`（被抓來的兵）借 `yspear` 身體；配音設定在 `speak.py` 的 `P`。
- 配音 `baisha.json`、圖在外接碟 `tang-war-art/story/baisha/`（`flow_jobs.json` 給 Flow 用、`put.py` 放進遊戲）。

## 涼州樣板關（12-18，持有人：「全部關卡都做完」「遊戲方式要變化、劇情要設計好」「每關一開始有歷史背景，要像故事」）
- 起：每關做完就推，接著做下一關，不等試玩。每關的過場頁第一頁是歷史背景（旁白念，口氣像說故事，史實照本檔與 `HISTORY.md`）。前四關的背景頁 12-18 補上（`story/city`、`story/canal`、`story/sortie`，潼關改寫第一頁）。
- 主線是燕飛紅：叛軍是她爸爸那邊的胡商，安門物說她「是我們這邊的人」；爸爸說「住了三十年，賣麵的、打鐵的、教書的，都是我自己人」。四場戲：`caravan`（城門外，飛紅說要去勸護衛）、`bell`（康老認出她手上的鈴是爸爸駱駝上的）、`father`（北小城找到爸爸）、`side`（安門物問她站哪一邊）。
- 新玩法 `parley`（`plays.js`）勸降：一隊隊猶豫的護衛（`u.wary`）站著看你；走進去不出手，幾秒後整隊換到唐軍這邊一起打。砍到他們先警告，第三下整隊翻臉。你在旁邊打架時他們會往後退。叛兵從你背後那一側來，所以要先把人引開再去勸。機器人用 `s.tip` 先走開再打。
- 新人物 `kang`（康老，借 `yspear` 身體）、`baba`（燕老爹，借 `folkm`）。`folkm` 加 `grey` 會整個變白，不要加。
- 場地還是借 `changan-demons` 的涼州街道（node 測不到牆）。配音 `liangzhou.json`、圖在外接碟 `tang-war-art/story/liangzhou/`。

## 太原樣板關（12-18）
- 主線是照月：老俘虜說阿七昨天被押去洛陽，把照月縫的鞋留給他（潼關送的那雙）。兩場戲：`dig`（城牆下、李光弼話少：「會砍就好」「地會吃人」）、`worn`（俘虜營、鞋子）。戲名不能重複（潼關已有 `shoes`），加戲前查一次。
- 新玩法 `pull`（`plays.js`）地道口拉人：晚上，罵陣的人一次出來兩三個，沿路走來走去罵；站在紅旗洞口裡誰都看不到（`h.hidden`，`war.js` 的 `sentry` 跳過），等他走到旁邊再砍就拉下地。哨兵的 `watch.far`、`watch.wide` 可放大視野。史實：李光弼從地道把罵陣的人拉下去。
- 新人物 `digger`（借 `folkm`，3D 臉跟畫的不像，只拍背面或過肩）。
- 抽台詞：`~/tang-war-tools/lines.py <戰役> <戲,戲> <輸出.json>`，旁白會把年份改成國字。

## 聲音（12-17 大改，持有人：「主旋律要熱血好聽」）
- `sound.js` 聲音引擎（音樂、戰鼓、打擊、喊聲、按鍵），`score/` 音樂，`foley/` 音效。授權在兩個資料夾的 `CREDITS.md`；暫停畫面的名單由 `score/tracks.js` 自動產生。
- 選曲標準：要有唱得出來的主旋律，只有鼓或鋪底的不用。不用 AI 生成的配樂。主題曲是〈Confrontation〉（笛子＋二胡），`theme`／`themeC`（加戲曲唱腔）／`map` 三個版本拍子對齊，可在同一個位置互換。
- `main.js` 的 `songs`：每場三首（平常、大軍壓境、最後敵將）。`tunes()` 決定現在該放哪首，`follow()` 換曲，會等到小節頭、蓋一段鼓。「狂」時主題曲換唱腔版；敵將發狠換 `steel`。`tracks.js` 的 `hook` 是最好聽那句的秒數，開打直接從那裡開始。
- 音量比例：旋律在最前面，砍聲第二，戰鼓只在連擊高時輕輕疊在拍子上。持有人不要鼓蓋過旋律。
- 喊聲 `v_<人>`：`shout()` 控制機率與間隔，不要每刀都喊。
- 做法與原始檔在外接碟 `/Volumes/X10 Data/tang-war-audio/`：`tools/score.json` 改剪法後跑 `tools/build.sh`；音效改 `tools/foley.py`。
- 測試一律無聲：`~/tang-war-tools/ear/hear.mjs` 用隱藏的 Chrome 打一場並錄成檔案（喇叭不出聲），`tools/ask.sh` 讓 Gemini 聽，`tools/where.py` 量旋律有沒有被蓋掉。

## 測試
- `node --test war.test.mjs`：規則，加上 18 場都打得贏、站著不動會輸、倒下後接著打。
- `node survey.mjs 6 [戰役代號]`：機器人用三種玩法各打 6 次。改數值後要跑。基準（普通）：大多會贏，十場約輸一場以下（12-17 量的；難的模式約輸一成）；機器人一場 5～9 分鐘（12-17 加長後）。
- 借來的街道場地有牆，node 測不到（`ward` 例外）。改場地或目標位置後，要在網頁用 `bot.js` 打一遍：`window.__manual=1` 停自動迴圈，`window.__blind=1` 不畫圖，`game.enter(代號,主角)` 開場，`game.frame(1/60, 輸入)` 走一格。現成的：`~/tang-war-tools/ear/playall.mjs <資料夾> <戰役> <主角> ''` 自動打完整場，每段拍一張。

## 草箭到涇陽（12-18，持有人：「全部關卡都做完」；做法同上面幾關）
- 每關第一頁都是旁白念的歷史背景（`story/<名>` 圖），每關兩場戲。戲名不能重複，加戲前用 `grep -oE "^  [a-z0-9]+:\{music" scenes.js | sort | uniq -d` 查。
- 新玩法（`plays.js`）：
  - `column` 帶隊衝營（睢陽 `back`）：兵跟著主角走過的路；站著不動超過 6 秒兩邊都來人。
  - `wall` 陌刀牆（香積寺 `knives`）：主角站在牆前面，牆才往前推；離開會退。
  - `cover` 替人擋箭（洛陽 `out`）：紅旗是箭要落的地方，站上去（按住 E 更好）替走路的人擋。
  - `search` 風沙找人（鄴城 `find`）：看不到人，只看文字寫的遠近和方向。
  - `clash` 大會戰（香積寺 `noon`、鄴城 `anyang`、昭覺寺 `rout`，12-18 持有人要「三關超大場面、各軍團大混戰、要符合史實」）：三條戰線同時打，每條一根條；玩家在哪條，哪條往前推，不在的慢慢輸；條到底就崩一次（敵騎從那側衝過來），崩四次算輸；三條都推破才贏。`net`（每條要淨殺多少）、`men`（每條唐／敵人數）、`tough`（敵兵血量倍數）可調。同時約 250～320 人，網頁每格 2～7 毫秒。`steps` 放史實插曲（魯炅中箭、回紇從東邊繞進去）。
  - `shieldwall` 盾牆（昭覺寺 `front`）：`war.js` 的 `harm()` 看 `u.shield(by)`，從正面打全擋；要繞到旁邊或後面。機器人靠 `s.tip`（`bot.js` 的 `P.flank`）。
- 其他關沿用原本的玩法（河陽火船、雪原追人、藍田點火、奉天抓人、涇陽走進敵營），只加歷史頁和戲。
- 新人物：`doc`（蘇大夫）、`helan`（賀蘭進明）、`wangda`（王家老大），都借 `folkm`。藍田的 `quanx`、`riyueb`、`gaohui` 與奉天的 `hunj` 頭像在排隊畫；頭像檔到了才加進 `main.js` 的 `drawn`，沒有的人對話框會用預設頭。
- 配音：每關 `<戰役>.json` 用 `~/tang-war-tools/mk.py <戰役> <戲,戲> <有表情的人> <語氣.json> [頁:切點]` 產生；`~/tang-war-tools/lines.py` 12-18 起也抓 `rush()` 的喊話和 `pursue()` 的 `lines`。念錯的字只改 `.hans.json`（「李俶」→「李触」、「還給我」→「环给我」）。重錄時句子代號一定要兩位數（`speak.py b 04,08yue`），寫 `4` 會被跳過、`choose.py` 也只印舊分數；主角說的 `me` 句要寫成 `08yue,08chuan,…`。改過 `.hans.json` 的句子，舊錄音先移到 `raw2_old/`，不然可能又被挑到。
- 圖：外接碟 `tang-war-art/story/<戰役>/`，每關一份 `flow_jobs.json` 和 `wait.sh`（agy 額度用完就每 20 分鐘重試）。圖沒到的關不推，不然過場是黑的。

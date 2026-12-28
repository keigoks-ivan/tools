# 交接單：《鋼鐵黃昏》三部曲擬真化（2026-12-26，從 Mac 交給 Windows）

給接手的 Claude Code：這份假設你的電腦**什麼都沒有**。照「1. 準備」做完就能開工。

瀏覽器遊戲，three.js r166，純 ES module，沒有 build、沒有 npm。三部：

| 部 | 資料夾 | 正式網址 |
|---|---|---|
| 前傳（第一人稱步兵） | `game/mech/zero/` | https://tools.investmquest.com/game/mech/zero/ |
| 本篇（駕駛艙機甲） | `game/mech/` | https://tools.investmquest.com/game/mech/ |
| 續作（共用前傳主程式與本篇機甲） | `game/mech/lastline/` | https://tools.investmquest.com/game/mech/lastline/ |

## 0. 持有人要什麼（原話）
- 「這系列有三部曲 我要大幅提升美術 要非常寫實」
- 「要非常非常寫實 然後動作的部分也要像是真的」（講了兩次）
- 「現在的還不夠 完全不行 發揮你的全力」（講了兩次）

標準：沒玩過的人第一眼以為是主機遊戲或實景照片。只調參數不算數，要一眼看得出是大改。

以前給過的回饋：
- 不要方塊感，不要像玩具。
- 主角機 XG-01 必須是鋼彈式英雄比例（V 字天線、雙眼、面罩、三色），不能改成坦克造型。敵機走軍事寫實。持有人 2026-12-26 再次確認：機甲外型維持現狀，不換造型。
- 畫面要精美，但不能太耗資源。

回覆持有人：用中文，句子短，白話。講做了什麼、成功了沒、接下來要做什麼。

## 1. 準備（空電腦從這裡開始）
需要 Git、Python 3.9 以上、Node 20 以上、Chrome。做槍模才需要 Blender 5.3（原本用這版，別版沒試過）。

```
git clone -c core.autocrlf=false --filter=blob:none --sparse https://github.com/keigoks-ivan/tools
cd tools
git sparse-checkout set game/mech game/lib
git checkout mech-art-realism
python -m pip install playwright pillow numpy
python -m playwright install chromium
```

- `core.autocrlf=false` 一定要加。程式會拿多行字串去比對、改寫 three.js 的 shader，換行變成 CRLF 可能會對不上。
- 只抓 `game/mech` 和 `game/lib`，約 70 MB。整個 repo 大很多，不需要。測試若說缺別的檔，再 `git sparse-checkout add <資料夾>`。
- repo 是公開的，抓不用登入。**推上去要登入 GitHub**（`gh auth login`，或第一次 push 時跳出的登入視窗）。

開伺服器、拍第一張圖：
```
python game/mech/dev/realism/serve.py 8977
python game/mech/dev/realism/shot.py shots/first "z3=zero/?mute&ch=3&god@5" "hero=?show=hero&mute@4"
```
截圖資料夾不要 commit。`shot.py` 在 Windows 用 `d3d11`，在 Mac 用 `metal`，會指定獨顯、一次拍兩張；同一頁第一次要編譯 shader 約 40 秒，之後約 10 秒。`HIDE=1` 可藏 HUD。自己另寫測試腳本時要照 `NOLOCK` 擋掉鎖滑鼠，不然 Windows 上會把使用者真的游標框住。

## 2. 目前狀態
`mech-art-mechs`、`mech-art-city`、`mech-art-guns` 都已合進 `mech-art-realism`，之後只在這個分支做。

在 Windows（RTX 3070 Ti、1600×900 截圖）確認過，主控台沒有錯誤：
- 前傳第 1–6 章、續作第 1–2 章都能開，烘焙光照有作用。前傳倍率 2.6、保底 .26；續作 1.8、.2。
- 本篇第 1、10 關正常。第 10 關不是全黑，draw call 和三角形跟 main 一樣。
- 主角機的分件改疏改淡，遠看不再像格子。敵機在展示間與實戰看過。
- `node --test` 687 項全過。

還沒確認：
- 十關都用 `play.py` 自動打完整關（全視野、零卡住、零錯誤），關卡來回切換 12 次沒有錯誤、記憶體沒有累積。沒有真人試玩。M1／M2 上的速度沒量。
- 第 10 關全黑是在 Mac 上看到的，Mac 還沒重拍。
- 僚機的實戰畫面沒看。

測試需要 `three` 套件。在 repo 外的上一層建 `node_modules/three/`，放 `game/lib/three.module.js`、`game/lib/addons`，加一個 `package.json`：
`{"name":"three","type":"module","exports":{".":"./three.module.js","./addons/*":"./addons/*"}}`

調亮度不用重編 shader：主控台執行 `Object.assign(__light.knob,{x:燈光倍率,y:保底天光})` 會馬上變。

## 3. 烘焙光照怎麼做
Node 離線做路徑追蹤，把關卡碰撞盒和燈位算成 3D 格點 `.bin`。執行時 `light-volume.mjs` 把它當兩張 `Data3DTexture`，接進所有 Standard／Physical 材質。

先開 8977 的伺服器，建一個暫存資料夾（下面用 `gi`，不要 commit），在 `game/mech` 裡執行：
```
python dev/bake/dump-light.py gi
node dev/bake/light-bake.mjs gi/gi_zero.json zero/assets/light-zero.bin '{"min":[-128,-6.4,-128],"size":[256,20.8,256],"n":[256,16,256]}' 6
node dev/bake/light-bake.mjs gi/gi_last.json zero/assets/light-port.bin '{"min":[-246,-5.2,-590],"size":[1000,24,1016],"n":[500,10,508]}' 4
```
JSON 參數的單引號在 Git Bash 可以直接用；PowerShell 可能會吃掉裡面的雙引號。前傳在 Mac 上約 19 秒，檔案約 2.1 MB。

接法在 `zero/main.js`：`lightVolume?.install({ gain, floor })`，原本燈位的強度乘 0.6，`handLight()` 讓手上的槍跟著房間變亮變暗。

## 4. 還要做的
- **前傳室內**：貨架、倒地販賣機、工廠機台已換成烘焙模型（`zero/dev/props-src/`）。還是方塊的有：櫃台、病床、店內玻璃隔間。
- **破壞**：前傳的道具都打得壞。掃描模型在 `zero/destruct.js` 的 `BRK` 登記耐久與破法；用 `Builder` 蓋的家具、燈管由 `kit.js` 的 `furniture()` 自動認出來（碰撞盒大小像家具、不是結構材質）。牆會破洞，但柱子、樓梯、平台、貨櫃、整片門板刻意打不壞，不然關卡路線會斷。
- **敵人判斷**：`zero/ai.js`＋`tactics.js`。掩體爛了或被繞側就換位、重傷後退、最多兩人搜索其他人壓制、會射玩家旁邊的油桶。血量、傷害、準度沒動。
- **手與動作**：長槍、手槍、衝鋒槍已換成 Blender 模型（`zero/dev/guns-src/`，`blender -b --factory-startup -P rifle.py -- <輸出資料夾>`）。手套與袖子在 `zero/dev/arms-src/`：`arms.py` 建模、烘焙、直接寫出 `pilot_arms.glb`；`grips.py` 定義怎麼握，`grasp.py` 讓手指自動貼合槍身；`export.py` 寫成 `zero/grips.mjs`。槍模改了要重跑握法。執行時 `zero/arms.js` 解手肘與前臂扭轉，`zero/viewmodel.js` 的 `RELOAD` 是換彈時間軸（音效時間點不動），`_inertia()` 是槍的重量。看動作：`python hands.py 輸出資料夾 [動作...]`。
- **機甲動作**：外部動作在 `anim.js`（前壓 `heave`、肩甲餘隙 `slack`）。座艙的慢擺在 `cockpit.js` 的 `sway()`：起步後仰、煞車前點、停下再晃兩下；選單「鏡頭晃動」關掉就歸零。量法：`python weight.py 圖.png [關卡]`，會畫出視線曲線，一格內跳超過 1 度就太輕。
- **城市**：爆炸；近處建築的水泥牆還偏平。遠景大樓、天空、山、煙柱、車、樹已重做（見下面「遠景怎麼做」）。
- **機甲關卡的路線**：持有人說「一直在同一個場景裡面繞來繞去」，決定每關做一條三、四公里長的全新長條地圖，全程不斷景、一路往前推。十關都已改完：

  | 關 | 景觀 | 主要檔案 |
  |---|---|---|
  | 1 | 市區長街（往東） | `avenue.mjs` |
  | 2 | 灣岸高速（往西） | `wangan.mjs` |
  | 3 | 山麓：棚田、溪谷楓林、太陽能場、林道、貯木場、切通 | `hillside-*.mjs`；`HILL_GAPS` 決定在哪裡插入新路段 |
  | 4 | 水壩峽谷 | `mountain-sorties.mjs`、`landforms.mjs` |
  | 5 | 森林、纜車、神社、營地 | `mountain-sorties.mjs` 的 `woodland` |
  | 6 | 煉油廠 | 同上 `refinery` |
  | 7 | 搶灘後的長條海軍基地 | `naval-base.mjs`、`base-*.mjs`、`landing-*.mjs` |
  | 8 | 商店街、海灣、機場跑道 | `bayside.mjs`、`runway.mjs`、`airfield-bay.mjs` |
  | 9 | 雪山要塞 | `mountain-sorties.mjs` 的 `stronghold` |
  | 10 | 運河、斜張橋、高樓峽谷、市政廳、廣場 | `skyline.mjs` |

  - 市區長街：一份設定登記在 `env.js` 的 `STRIPS` 與 `battlefields.js`（`strip: true`）。設定決定每個街廓蓋什麼、街上有什麼；共用的街道物件在 `dressAvenue()`、`street-kit.mjs`。`buildStrip()` 進關才蓋，記憶體裡同時只留一條，換到另一條時釋放前一條。`world.bounds`／`world.roads` 是活動範圍與戰車路網。
  - 戶外長條：`BATTLEFIELDS` 的 `axis`、`bounds`、`grid`、`clear`（不長樹的空地），地形寫在 `landforms.mjs` 的 `LANDFORMS`，路面與草邊在 `field-kit.mjs`。
  - 路線寫 `seal: true` 時，走過的街道會在玩家離開並背對後封起來（`encounter.js` 的 `sealBehind`）。第 3 關由 `hillside-front.mjs` 的 `closeBehind` 等救護車隊通過才落石，第 7 關是據點之間的閘門。
  - 檢查（要先開 `serve.py 8977`）：`python play.py 關卡 [叉路0/1]` 會自動打完整關，印出每區時間、卡住的位置與封路；`python lane.py 關卡...` 列出壓在主路上的碰撞盒。
- **樹**：`street-trees.mjs` 有欅、銀杏、樟、楓四種，枝幹是幾何、葉團是貼圖卡；貼圖 `assets/street-trees-v1.webp` 由 `dev/realism/tree_atlas.py`（Blender）算圖、`tree_pack.py` 打包，沒有外來素材。山坡林地用 `light` 輕量版。
- **招牌**：`road-signs.mjs` 是日本式路標（高速綠牌、情報板、路口案內、路口名牌、規制標誌、橫式號誌），長街由 `stripSigns()` 依路口自動佈置，可被踩倒。`town-signs.mjs` 是大樓袖看板與屋頂廣告，畫在店招圖集的下半張、跟樓一起倒。店名與品牌都是虛構。看圖集：`close.py` 加 `DUMP=1`。
- **爆炸、子彈光、士兵**：`fx.js`／`zero/fxl.js` 的煙會留 3～5 秒；貼近座艙的細火花寬度封頂（`STK_VS`）。士兵有擦過、中彈、換彈匣、倒地的動作（`zero/human.js`）。看連拍：`boom.py`、`troop.py`。
- **前傳家具** `zero/furnish.js`：櫃台、櫃子、病床、推床、玻璃隔間。只用 `landmarkPaint` 與 `carMetal` 兩個現有材質桶；測試卡桶數與 32 萬三角形，現在 31 萬 9 千，再加東西要先減面。看各房間：`views.py`（一次載入連拍多個位置）。
- **近牆**：`env.js` 的 `architecturalMaterial`（模板縫、繫件孔、水痕）與 `buildingMaterial`（走近才疊上的水泥掃描）。
- **調色** `post.js`：三部共用，暗角與顆粒只在這裡設，各部不另外改。續作曝光 1.2、前傳 1.12、本篇 1。量亮度：`tone.py`。
- **配樂** `music-stems.mjs`：每首戰鬥曲三層（`-calm`／`-drive`／`-full`）同時起播，`setIntensity()` 只改各層音量。`USE` 決定哪個曲目代號用哪首錄音。重算：`python dev/audio/compose.py <樂器庫根目錄> <索引.json> <主題.json> <輸出> [曲名…]`，每首約 30 秒；它印出的 `len` 要填回 `CUES`（循環點靠它）。
- **音效** `audio-bank.mjs`：`REAL`（機甲）、`REAL_FOOT`（步行）是現行做法，`MIX`／`MIX_FOOT` 是每種音效的總音量；`audio.js`、`zero/sfx.js` 裡的即時合成只在載好之前或載不到時頂上。音檔由 `dev/audio/sfx.py` 產生（原始錄音不在 repo，來源見 `assets/CREDITS.md`；部分錄音開頭有人報名稱，`TALK` 會擋掉）。量響度：`python dev/audio/check.py 8977 [wav 目錄] [M. 或 Z.]`。改了音檔要把兩個模組裡的 `V` 加一。
- **前傳敵人密度**：`python zero/dev/expose.py 8977 zero` 量每一段被幾個人看到、最近的掩體多遠。 加了掩體要跑 `python zero/dev/walk.py 8977`，確認沒擋住任何一段任務路線。`playtest.py` 不懂選路，停在第 2 章封鎖線是正常的。
- 還沒做：真人從頭玩一遍、Mac 上的格數與第 10 關黑畫面、手機觸控、僚機在戰鬥中的樣子。
- 最後三部整體檢查，才進 `main`。

### 繪圖量怎麼壓
只畫鏡頭附近的東西，畫質看不出差別：
- 街樹、車、燈桿、路障：`instance-crowd.mjs`。160 m 外的樹換簡化模型且不投影子，更遠的車與燈桿不畫。編號不變，踩倒與撞飛照舊。`_indexTrample()` 自動套用到 40 個以上的實例。
- 戶外的樹與岩塊：`env.js` 的 `splitAlong()` 依走廊切段，每段只用一種針葉、一種闊葉；`levelOfDetail()` 給遠段換模型。
- 地形切成 3×3 塊（`terrainTiles`），看不到的不送。`terrainMesh` 只留頂點與材質，不在場景裡。
- 座艙自己的影子每三格重畫一次。
- 量法：`python perf.py 8977 8978`（環境變數 `ST=1,2`、`CH=1`、`LL=1` 選關）；`python who.py 埠 關卡...` 列出每格最吃的物件。

開場畫面每格的 draw call／百萬三角形（全視野、1600×900）：

| 關 | 正式站 | 這個分支 |
|---|---|---|
| 1 | 272／3.9 | 177／1.8 |
| 2 | 278／4.21 | 252／2.39 |
| 3 | 243／0.94 | 310／1.7 |
| 4 | 178／1.2 | 215／1.14 |
| 5 | 138／0.91 | 196／1.35 |
| 6 | 171／0.94 | 160／1.38 |
| 7 | 179／0.44 | 260／1.17 |
| 8 | 163／0.68 | 216／1.68 |
| 9 | 206／1.08 | 241／1.01 |
| 10 | 270／3.98 | 249／2.61 |
| 前傳 1 | 434／2.57 | 449／3.24 |
| 續作 1 | 202／0.88 | 207／1.1 |

第 3、5、6、7、8 關單看比正式站多超過 25%，因為正式站這幾關幾乎是空地；全部仍低於正式站最重的一關（278 次、421 萬）。

`zero/kit.js` 的 `release()` 在認完家具後放掉建模用的陣列，前傳 JS 記憶體 362 → 209 MB。記憶體（Windows，前傳第 1 章）：載入尖峰約 4.0 GB、穩定約 3.4 GB；電腦可配置記憶體剩不到 5 GB 時載入中會當頁。`image-release.mjs` 在貼圖上傳後放掉原檔（之後還要讀像素的圖設 `userData.keepImage`，不再重畫的畫布設 `settled`），並在每張大圖後 `finish()`，否則驅動程式的暫存區會多佔七成；`zero/kit.js` 的 `Floats` 用緊湊陣列建城市。量法：`python dev/realism/mem.py zero`，「用替身小圖上傳的次數」要是 0。`texture-budget.mjs` 在上傳前把天空縮到 3072、立面 512、細節貼圖 1024；內建顯示卡再把前傳所有載入的圖縮到 512。

### 飛行怎麼做
持有人 2026-12-26：「要飛的更快 更久」「一樣要飛很快」，外型不變。數值都在 `flight.mjs` 的 `FLIGHT`，動作在 `player.js`。量法 `node dev/realism/flight-bench.mjs`：

| | 改前 | 現在 |
|---|---|---|
| 一般飛行 | 28 m/s（101 km/h），滿能量 20 秒 | 46 m/s（166 km/h），67 秒、3.0 公里 |
| 按住衝刺 | 78 m/s（281 km/h），5 秒、340 公尺 | 132 m/s（475 km/h），35 秒、4.5 公里 |
| 到極速 | 1.33 秒 | 1.35 秒 |
| 放開到停 | 3.48 秒 | 2.23 秒 |
| 連續急轉 | 5 秒耗盡 | 8 秒耗盡 |

- 直飛省能；從低速拉起、急轉、反向才大量耗能（`burnCost`）。懸停、放開滑行、往下滑翔會回充。飛行中閃避是加速，不會煞車。
- 高速時一格分段查碰撞；前方地形升高會自動拉起，擦過坡面不算落地。放開衝刺再按下降才會降落。
- 高速感都看 `flightRush()`：視野加寬 9 度、後方鏡頭再退 5 公尺、風切聲 `audio.airflow`、翼尖白霧、`fx.groundRush`（貼地塵土、海上水花）、`fx.airRush`（掠過的薄霧）。
- 敵人：追蹤彈會對巡航中的玩家補油門、升空敵機追得上、機槍提前量封頂。`fly-threat.py` 量到每秒受傷跟正式站同級。
- 跳關：區域照順序觸發，沒打完不會往下走；飛行時接戰路廊放寬到 60 公尺，從旁邊掠過也算進場。
- 檢查：`fly.py 關卡` 用真的按鍵飛並截圖；`fly-stress.py` 十關各亂飛 5 分鐘，穿牆、入地、出界都是 0（第 9 關報的 2 筆是隧道拱頂，遊戲裡另外壓低高度）。
- **衝刺與飛行是同一個鍵**（持有人：「衝刺和飛行可以整合在一起嗎 現在按鍵有點太多」）：按住 Shift 衝刺，抬頭超過 24 度就升空；空中衝刺照視線爬升或俯衝；放開後離地 14 公尺內自動落地，高處則停在空中。開火或鎖定時抬頭低頭只是瞄準。按住空白鍵可原地升空。T 與 C／Ctrl 還能用，但不再教；觸控的「飛行」「下降」兩顆鍵拿掉。
- 本篇沒有手把支援（只有對戰模式有）。

- 離開頁面要釋放顯示卡（`leave-page.mjs`）：瀏覽器會把離開的整頁留在背景，三部來回換會疊到 5 GB 而當掉。

### 標準時間
- 持有人：「維持 10–15 分鐘」。`node dev/realism/par.mjs` 用自動試玩實際出現的敵人數估玩家時間；十關 par 依序 650、620、830、900、900、900、900、900、900、840 秒。
- 這是估計，沒有真人試玩。第 5、6、9 關約 15.5 分，第 7 關約 17.6 分，par 封在 15 分。自動試玩約 2～7 分鐘打完，不能當玩家時間。

### 上線步驟
1. 素材有變：`cdn.js` 的 `ASSET_SHA` 換成最後動到素材的 commit，先把新素材在 jsDelivr 抓一輪。
2. `git fetch` 後跑 `python dev/realism/bump.py --write`，重複到「換掉 0 處」。瀏覽器才不會拿到新舊混在一起的程式。
3. 全部測試、三部各開一次、十關來回切換，再推 `main`。

### 太慢自動降畫質
- 起因：Windows 的 Chrome 常用內建顯示卡（網頁要求高效能也不理），原本只有 3 格。`auto-quality.mjs` 看平均格數判斷：開機後 3 秒開始算，連續兩段都低於 26 格才降；低於 14 格直接到「最低」。不會自己升回來；玩家在暫停選單選過畫質就不再自動改，只提示一次；按「自動」恢復。
- 一定要看平均：內建顯示卡來不及時，瀏覽器會先連送十幾格再停 4 秒，看單格間隔會以為很順。
- 「最低」＝ `lite-mode.mjs`：關太陽影子與側邊鎖定鏡頭、收掉 700 公尺外的靜態模型（前傳步行 260）、模型改用合併頂點的簡化索引、環境光少取一次、地面雜訊簡化且最後才畫、座艙螢幕四格更新一次。不碰碰撞與敵人。級別 -2、-3 是同一級再降解析度，只有自動判斷會用。
- 編譯著色程式、上傳貼圖時的停頓不算（`renderer.info` 的數量有變就重等 2 秒），不然快的電腦切關也會被降級。
- 內建顯示卡（Intel UHD，1707×811）實測格數：第 1 關 中 3.6／低 6.5／最低 24.6；第 10 關 中 3／低 4／最低約 23（解析度再降一級）；前傳第 1 章 中 3.6／最低 17～19（連解析度也降到底）；終章第 2 章 最低約 20～23。到不了 60，要順仍得用獨立顯示卡。
- 前傳步行的簡化細度是機甲的 .08 倍（`LiteMode.grain`），再粗輪胎和貨架會破。
- 換成獨立顯示卡的說明只在 Windows 加內建顯示卡時出現；暫停選單裡一直看得到。

### 駕駛艙怎麼做
- 持有人喜歡「全視野」（預設）。實體艙是選項。瀏覽器會記住上次的選擇，截圖工具要固定成 `mech.cockpit = open`。
- 模型在 `dev/cockpit-src/`：`base.py` 儀表台等、`hands.py` 手套握把、`frame.py` 弧框與側螢幕，共用 `cabinlib.py`。跑法：`blender -b --factory-startup -P dev/cockpit-src/base.py -- 輸出資料夾`，三個都出好後 `python dev/cockpit-src/pack.py 輸出資料夾` 壓進 `assets/`（合計上限 8 MB）。環境變數 `DRAFT=1` 只烘 512 小圖，先看形狀。
- 執行時的材質、玻璃、投影頁、機體全像、雷達底圖都在 `cockpit-model.mjs`。
- 換機體造型：改 `cockpit-model.mjs` 的 `COCKPIT_LOOK`（漆色、投影色、名稱）。狀態頁的全像直接拍遊戲裡的模型，會自動跟著換。
- 截圖要用獨顯（瀏覽器參數 `--force_high_performance_gpu`）；內顯跑前傳第 6 章會慢到分頁當掉，正式站也一樣。

### 遠景怎麼做
都是離線算好再載入，重做時跑腳本；Blender 用 5.2 或 5.3，天空和煙要有獨立顯卡。
- **天空** `dev/sky-src/bake.py`：`python bake.py 輸出.png 6144 天氣`，WebGL 立體雲 → `assets/sky-{dusk,day,cold,ember}.webp`（品質 93）；哪一關用哪種天氣、日照與霧在 `skies.mjs`，存的是亮度除以 2.2（`env.js` 的 `SKY_RANGE`）。
- **山** `dev/ridge-src/ridge.py`：高程加河流侵蝕 → `ridge.bin`、`ridge-c/n.webp`，`ridge.js` 建網格；150 m 以上的原地形由 `ridgeSink` 往下沉。
- **地面與草** `dev/ground-src/ground.py`（Blender，約 20 秒）→ `pack.py <烘焙資料夾>` → `assets/ground-*.webp`：草地、林床（5 公尺見方）與草叢圖集。`turf.mjs` 的草皮跟著玩家走，各場地的密度與草種在 `COVER`；地形材質的 roughnessMap 那一格借放林床顏色。
- **大樓外觀** `facade-look.mjs`：每棟外牆色、玻璃反光、窗內燈；立面用 `SIZE=2048` 烘 `zero/dev/facades-src/facades.py`。
- **煙柱** `dev/sky-src/plume.py` → `zero/assets/plume.webp`，左、右、上三個受光方向，遊戲裡依太陽混合。
- **立面** `zero/dev/facades-src/`：`facades.py` 建模烘焙，`pack.py` 產出前傳圖集與本篇四種外牆；`zero/skyline.js` 排前傳外圍街廓、近窗的室內深度，`tower.js` 加高樓的鰭板、設備層、屋頂。
- **車** `zero/dev/cars-src/`：`cars.py` 三款乘用車，`van.py` 救護車。

檔案分工（要分頭做時照這個切，避免互撞）：
- 室內與光照：`zero/main.js`、`zero/kit.js`、`light-volume.mjs`、`dev/bake/`
- 槍與手：`zero/guns.js`、`hand-motion.mjs`、`zero/dev/guns-src/`
- 機甲：`mechs.js`、`mech-surface.mjs`、`chassis-art.mjs`、`campaign-mech.mjs`、`anim.js`
- 城市：`env.js`、`city-ground.mjs`、`city-facades.mjs`、`car-material.js`、`fx.js`

## 5. 規則
- 不動玩法數值、關卡、碰撞、命中判定、劇情、HUD 文字。匯出名稱、欄位、骨架名稱保留。
- 改 shader 保留 `#include` 標記，在它後面覆寫；`customProgramCacheKey` 要跟著變。曾經把 `#include <map_fragment>` 展開，害路面和磁磚編譯失敗。
- 找看不見的牆、走得穿的東西、腳下的洞、會閃爍的重疊面：`python dev/realism/hollow.py zero 8977 存檔.npz`（續作用 `lastline`）。遊戲只匯出資料，計算在外面做；存檔在就不重開遊戲。看得到、但遠處才藏起來的東西會誤報，列出來的都要拍照確認。
- 兩種材質貼在同一個平面會閃爍：前後順序在 `zero/kit.js` 的 `LAYER`，新增材質桶要排進去。北野街高台之間的山坡是 `kobe-kitano.js` 的 `hillside()` 算出來的，碰撞和畫面共用同一份高度（`Solid.hills`）；入口 8 公尺要保持平地，接駁車從那裡橫過去。北野街上限 5.2 萬個三角形。
- 找懸空的東西：`python dev/realism/afloat.py zero`，列出沒接到地面或建築的零件，再用眼睛確認。前傳落地物件的影子在 `zero/contact.mjs`，任何畫質都有；新的碰撞盒不要影子就設 `noContact`。前傳本體三角形上限 32 萬（`kitano-integration.test.mjs`），已經貼著上限，加東西要先拿掉看不到的面。
- 防彈盾在 `zero/shield.mjs`：敵兵（`ai.js` 的 `shield`）、地上、玩家手上是同一面盾，耐久和彈痕跟著走。命中判定回傳 `part: 'shield'`；爆炸不經過盾，直接傷到人。玩家按 4 舉起或收起，舉著只能用手槍。
- 戰術地圖在 `zero/field-map.mjs`：開圖或停下拖動時用正交相機拍一次場景當底圖（約 0.05 秒），遊戲中不拍；牆和掩體是 `paint()` 畫的立體沙盤，動了才重畫，路線、圖示、掃描在 `draw()` 每格畫（約 0.5 毫秒），關掉地圖就停。測試腳本要按 M 開圖，直接呼叫 `open()` 不會暫停，滑鼠會被遊戲鎖走。縮到每公尺不到 3 像素時只畫沙盤，不要在那個比例拍，整區一起畫會吃光記憶體。沒發現的敵人在拍照時先藏起來。遊戲文字裡的東西南北前後不一，地圖故意不標北方。
- 效能目標是 M1／M2、1080p、60 fps，不是你這台 Windows。draw call 和三角形不比正式站多超過約 25%。
- 貼圖每張 ≤ 2048。每一塊新增素材 ≤ 8 MB，用 webp／glb。
- 素材只用 CC0（Poly Haven、ambientCG），來源寫進同層 `CREDITS.md`。原始下載檔不在 repo，要用再抓：`python dl.py <資料夾> t:材質名:2k m:模型名:1k`。`mech-surface` 那兩張貼圖的重烘腳本需要 ambientCG 的 Leaking012A、Scratches005、Metal009。
- 註解用中文、照現有風格，只寫現行做法。
- 一定要自己打開截圖看，誠實判斷像不像真的。動作要連拍（約每 0.1 秒一張）拼起來看。

這個 repo 是**公開的**：
- 不放個人資料。
- **絕不執行 `build.py`**，它會蓋掉手工頁面。
- 新增 HTML 頁面要有 `<meta name="robots" content="noindex">`。
- 只 add 自己改的檔，不用 `git add -A`。不用 force push。

## 6. 測試用的網址與鉤子
- 前傳：`zero/?mute&ch=3&god`，可加 `&x=&z=&yaw=`，鉤子 `window.__G`。
- 本篇：`?mute&nobrief&all`，再執行 `__game.launch(1)` 等約 9 秒；`__game.fake={mx,my,boost,fire}`、`__game.run(秒)`。
- 展示間：`?show=hero|grunt|ace|heavy|all`，數字鍵 1–8 換動作。
- 續作：`lastline/?mute&ch=1&god`。
- 藏 HUD：`document.querySelectorAll("#title,#hud,.screen").forEach(e=>e.style.display="none")`
- 改之前的樣子：設環境變數 `BASE=https://tools.investmquest.com` 後用 `shot.py` 拍正式站。
- 測試：`node --test game/mech/dev/*.test.mjs`，前傳另看 `game/mech/zero/dev/`。先在 `origin/main` 跑一次當對照，才知道哪些本來就不過。

## 7. 上線（推 main 就會直接公開）
推其他分支不會影響網站，只有 `main` 會發布。進 `main` 之前：
1. 測試跑完，三部都實際玩過、拍過，console 沒有錯誤。
2. 先問持有人可不可以上線。
3. 素材走 jsDelivr。把 `game/mech/cdn.js` 的 `ASSET_SHA` 改成含新素材的 commit，並先用瀏覽器抓一輪新素材（第一次抓很慢）。

# 長安鎮妖錄 · Claude Code 交接

本目錄是 `game/changan-demons/`，演進自長安場景和共用戰鬥引擎。先讀 [STORY.md](STORY.md)，再看 [journey.test.mjs](journey.test.mjs) 和 [campaign.test.mjs](campaign.test.mjs)。注意隔壁的 `game/changan/` 是另一款遊戲。這次沒有改共用套件。

## 本機執行

從儲存庫根目錄執行。使用既有靜態檔和瀏覽器 import map，無需打包。

```sh
node --test game/changan-demons/*.test.mjs
python3 -m http.server 8768 --bind 127.0.0.1 --directory game
```

開啟 [本機遊戲](http://127.0.0.1:8768/changan-demons/)。測試環境用 Node 22、Chromium 及 WebGL 2。需服務整個 game 目錄，模型、字型、配樂與 Three.js 有跨目錄相對路徑。部署前留意 index.html 的 import map 與 main.js 版本號。主分支由網站自動發佈。

## 下一次可以直接交給 Claude Code 的任務

> 請讀 game/changan-demons/CLAUDE.md、STORY.md 和 journey.test.mjs。從太原「空營點卯」開始，製作新城戰場、真假軍營、裴行川故事和無面都尉。維持已開放的八城驛路、洛陽與長安進度。考證地理與建築，標示推演。先實測主線單人與輪換出戰的等級曲線，再決定太原傷害和經驗。加上讀檔、重戰和頭目測試，最後更新交接文件。

## 檔案與責任

| 入口 | 內容 |
| --- | --- |
| index.html、main.js、journey.css | 封面、大地圖、選單、場景生命週期、存讀檔按鈕及 HUD。enter 選擇戰鬥類別，event 接收遊戲事件。 |
| journey.js、travel-screen.js、chronicle.js | 八站十一條雙向路，首次必遇、再走有 45% 安全通過，主動討伐必遇。天下紀事列九個故事節點，含兩次長安。 |
| regions.js、records.js | 舊檔讀入、型別驗證、三卷手動存檔與長安戰役檢查點。 |
| roster.js、growth.js | 四將基本動作和成長。profile 每次複製連段，避免改到其他角色或共用動作庫。 |
| director.js | Battle 繼承 ../2d/combat.js 的 Arena。1 公尺相當於模擬空間 60 單位。point 將單位轉為世界座標。傷害、經驗、格擋和尋路在此銜接。 |
| campaign.js、operations.js、siege.js、briefing.js | 長安七戰與軍令。普通自由討伐仍能快速破兩旗見王。單場守城三波，劇情守城六波。 |
| ambush.js、frontier.js | 驛路遭遇，林道、山隘、沙地。三種敵軍編制，三或四輪後擊破首領抵達。 |
| luoyang.js、east-city.js | 洛陽九令、軍情、斷籍侯與連續戰場。洛陽使用獨立 east 存檔，不能寫入長安六境 cleared。 |
| scenery.js、actors.js、fx.js、hud.js | 建立與釋放 3D 場景、角色動作、目標環與雷達。新城市需有音樂和 wind 對應，洛陽暫借含元殿。 |

## 成長與敵軍

- 普通妖兵 4、妖將 16、頭目 100 經驗。驛路首領另獎 50 加路線等級的 25 倍，洛陽勝利另獎 1200。出戰武將獨立成長，沒有後備共享。每次擊殺依當前角色結算。
- 到達等級 L 所需總經驗為 `(L-1)*(75+25*L)`，最高 60。每級生命加 5、攻擊加 3，防禦百分比依 `round(45*(L-1)/(L+24))`。四將在 2、5、10 級開放新的輕擊段和接重擊分支，招式表在換將頁。沿用已載入的角色動作片段。
- 長安前兩戰最多兩名敵人同時出手，中段三名、後段四名。隨進度縮短起手與恢復時間。旗陣後先守可每 8 秒回復 8 點生命，先斬將獲得 15 攻擊加成。兩個目標都要完成。
- 城外與洛陽使用固定建議等級。每低一級，輸出除數對普通敵人增加 0.06，對頭目增加 0.16。高等回舊城不會反向抬高敵軍。洛陽初期四個同攻位，兩次破印各增加一位。首領有 720 生命，到 480、240 時各召兩名掌印使。測試必須覆蓋大傷害不跳階、封印不掉血、兩次解除後確實能結算。
- 太原以後仍是設計稿。驛路等級和城市大戰等級分開。後續需驗證千人斬練等速度、單人集中成長與四人輪換的差距。尚未以真人全程通關資料校準。

## 存檔相容

自動存檔使用同一來源的 localStorage 鍵 `changan-demons-v1`。手動三卷使用同鍵後加 `-slot-1` 到 `-slot-3`，內容為日期與完整存檔快照。讀卷確認後取代自動檔並重載。正式站和 localhost 不共用存檔。

- 保留原有 story、hero、outfits、cleared、relics、secret、kills、siegeBest、rushTime、reinforcement 及鏡頭選項。
- xp 以四名武將 id 為鍵。trip 包含 city、won、pending、pack。won 和 pending 以 roads 陣列索引辨認道路，新路加在尾端。遇襲未勝時城市仍是出發地。
- checkpoint 是長安戰役的旗陣、軍令順序和支援選擇，或守城波次與波初耐久。east 有 step、support、wins。洛陽已過軍令獨立保留，勝利歸零 step。自由戰只保留成長和紀錄，重入驛路從當場開頭再打。所有續戰均不保存單幀位置、生命、敵軍或倒數時間。
- 新城需擴充 regions.js 的驗證和舊檔預設。勝利只結算一次，戰敗可重試，跨城不得重設其他進度。

## 驗證與資產

1. 封面選武將，從大唐行旅點洛陽，啟程、存入卷一、撤回再讀取，應回原遭遇。迎戰勝利去東都大戰。已開路可再選主動討伐。
2. 長安戰役破兩旗後，分別先守與先斬。重載確認軍令與加成。檢查六波和獨立三波互不影響。
3. 洛陽用 R 騎乘跨天街，沿青圈渡橋至端門。測每個目標的可走性、兩次破印、首領死亡以及勝利後的太原線索。自動測試直接對敵軍結算高傷害以驗證流程，不能代替手感測試。
4. `prologue.js` 仍使用即時過場。七戰中文影片是 Mac 本機試片，未接到正式遊戲。位於 `~/.codex/visualizations/2026/12/12/01a26b12-0f77-7ab0-8cde-288a347d32e7/changan-chronicle/film/west/mandarin/`，有 Changan-Mandarin.mp4、七段 chapter-N-zh.mp4 及合成、混音、封裝腳本。使用本機 Qwen3 合成中文聲音，沒有逐字嘴型對齊。既有 Flow 點數授權僅限原七戰，本次沒有消耗。不要將模型快取或原始素材提交到網站。

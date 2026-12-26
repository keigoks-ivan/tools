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
- 主角機 XG-01 必須是鋼彈式英雄比例（V 字天線、雙眼、面罩、三色），不能改成坦克造型。敵機走軍事寫實。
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
截圖資料夾不要 commit。`shot.py` 在 Windows 用 `d3d11`，在 Mac 用 `metal`；這版改寫後還沒在 Windows 跑過。

## 2. 成果在四個分支
四個分支都從同一個 commit `b114280b` 長出來，改的檔案互不重疊。

| 分支 | 內容 | 狀態 |
|---|---|---|
| `mech-art-realism` | 牆／天花板／混凝土掃描材質、槍的金屬質感、前傳的烘焙光照 | 材質看過，光照沒看過 |
| `mech-art-mechs` | 機甲表面：分件縫、鉚釘、流痕、刮痕、掉漆、泥塵 | 展示間看過一次 |
| `mech-art-city` | 市區地面：停車場、院落、補丁、裂縫、人孔、胎痕、積水 | 展示間看過中途版 |
| `mech-art-guns` | 長槍 XLR-7 的 Blender 建模腳本 | 還沒產出模型 |

建議一次合一個，合完就截圖，確認沒壞再合下一個：
```
git merge origin/mech-art-mechs
git merge origin/mech-art-city
git merge origin/mech-art-guns
```

### 看過、沒問題的
- `b114280b` 的牆、天花板、混凝土：前傳第 1–5 章與續作第 2 章截圖，console 沒有錯誤，明顯比原本好。
- `b114280b` 的槍身材質：前傳第 3、5 章截圖，沒有錯誤。
- 所有改過的 js／mjs 語法檢查通過。

### 還沒確認的（先做這些）
1. **前傳能不能正常開。** 接上烘焙光照後，沒有任何一張成功的遊戲畫面。最後一張停在標題「載入中」；當時 `main.js` 有重複宣告的錯，後來修掉了，但修完沒有重拍。
   網址加 `&nogi` 可關掉烘焙光照，用來分辨是不是它的問題。
2. **市區第 10 關截圖全黑**（`__game.launch(10)`，只看得到駕駛艙儀表）。不知道是本來就暗、開場過場，還是地面 shader 壞了。先拿正式站同一關比對。之後 `env.js`、`city-ground.mjs` 又改過，沒有再拍。
3. **機甲**：展示間主角機畫得出來，也有三色。但白色裝甲上的細線太密，遠看像印了格子，要調疏、調淡。敵機、僚機、實戰畫面和 draw call 都沒確認。
4. **`node --test` 一項都沒跑。**
5. 續作的光照檔 `zero/assets/light-port.bin` **還沒烘**。載入失敗會自動退回原本打光，所以現在續作主控台可能有一個 404。

## 3. 烘焙光照怎麼做
Node 離線做路徑追蹤，把關卡碰撞盒和燈位算成 3D 格點 `.bin`。執行時 `light-volume.mjs` 把它當兩張 `Data3DTexture`，接進所有 Standard／Physical 材質。

先開 8977 的伺服器，建一個暫存資料夾（下面用 `gi`，不要 commit），在 `game/mech` 裡執行：
```
python dev/bake/dump-light.py gi
node dev/bake/light-bake.mjs gi/gi_zero.json zero/assets/light-zero.bin '{"min":[-128,-6.4,-128],"size":[256,20.8,256],"n":[256,16,256]}' 6
node dev/bake/light-bake.mjs gi/gi_last.json zero/assets/light-port.bin '{"min":[-246,-5.2,-590],"size":[1000,24,1016],"n":[500,10,508]}' 4
```
JSON 參數的單引號在 Git Bash 可以直接用；PowerShell 可能會吃掉裡面的雙引號。前傳在 Mac 上約 19 秒，檔案約 2.1 MB。

接法在 `zero/main.js`：`lightVolume?.install({ gain: 1, floor: ... })`，原本燈位的強度乘 0.6，`handLight()` 讓手上的槍跟著房間變亮變暗。亮度都還沒看畫面調過。

## 4. 還要做的
- **前傳室內**：整體仍偏暗、偏平。貨架和箱子還是素色方塊，換成掃描模型：`PL.add('steel_frame_shelves_01', …)`，`cardboard_box_01` 取代 `P.shelf`。
- **槍與手**：跑 `zero/dev/guns-src/rifle.py` 產出 glb 並接進遊戲；其他槍；手的模型；換彈、後座、走路晃動的動作。
  `blender -b -P rifle.py -- <輸出資料夾>`，檢查用 `view.py`。
- **機甲動作**：`anim.js` 還沒動。要有重量感：重心轉移、腳踩實、起步與煞車的慣性、落地下沉、裝甲的細微晃動。
- **城市**：大樓外牆、車、樹、天空、爆炸與煙。
- **敵人**：子彈的光、士兵動作。
- **後製** `post.js`：調色與曝光。
- 最後三部整體檢查，才進 `main`。

檔案分工（要分頭做時照這個切，避免互撞）：
- 室內與光照：`zero/main.js`、`zero/kit.js`、`light-volume.mjs`、`dev/bake/`
- 槍與手：`zero/guns.js`、`hand-motion.mjs`、`zero/dev/guns-src/`
- 機甲：`mechs.js`、`mech-surface.mjs`、`chassis-art.mjs`、`campaign-mech.mjs`、`anim.js`
- 城市：`env.js`、`city-ground.mjs`、`city-facades.mjs`、`car-material.js`、`fx.js`

## 5. 規則
- 不動玩法數值、關卡、碰撞、命中判定、劇情、HUD 文字。匯出名稱、欄位、骨架名稱保留。
- 改 shader 保留 `#include` 標記，在它後面覆寫；`customProgramCacheKey` 要跟著變。曾經把 `#include <map_fragment>` 展開，害路面和磁磚編譯失敗。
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

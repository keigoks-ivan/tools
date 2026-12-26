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
截圖資料夾不要 commit。`shot.py` 在 Windows 用 `d3d11`，在 Mac 用 `metal`，會指定獨顯、一次拍兩張；同一頁第一次要編譯 shader 約 40 秒，之後約 10 秒。`HIDE=1` 可藏 HUD。自己另寫測試腳本時要照 `NOLOCK` 擋掉鎖滑鼠，不然 Windows 上會把使用者真的游標框住。

## 2. 目前狀態
`mech-art-mechs`、`mech-art-city`、`mech-art-guns` 都已合進 `mech-art-realism`，之後只在這個分支做。

在 Windows（RTX 3070 Ti、1600×900 截圖）確認過，主控台沒有錯誤：
- 前傳第 1–6 章、續作第 1–2 章都能開，烘焙光照有作用。前傳倍率 2.6、保底 .26；續作 1.8、.2。
- 本篇第 1、10 關正常。第 10 關不是全黑，draw call 和三角形跟 main 一樣。
- 主角機的分件改疏改淡，遠看不再像格子。敵機在展示間與實戰看過。
- `node --test` 656 項全過，跟 main 一樣。

還沒確認：
- 只看過截圖，沒有實際玩過整關。前傳與續作沒量 draw call；M1／M2 上的速度沒量。
- 第 10 關全黑是在 Mac 上看到的，Mac 還沒重拍。
- 僚機的實戰畫面沒看。
- 槍的 Blender 腳本沒跑，沒有產出模型。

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
- **前傳室內**：貨架、倒地販賣機、工廠機台已換成烘焙模型（`zero/dev/props-src/`）。還是方塊的有：櫃台、病床、店內玻璃隔間、修車場的車。
- **破壞**：前傳的道具都打得壞。掃描模型在 `zero/destruct.js` 的 `BRK` 登記耐久與破法；用 `Builder` 蓋的家具、燈管由 `kit.js` 的 `furniture()` 自動認出來（碰撞盒大小像家具、不是結構材質）。牆會破洞，但柱子、樓梯、平台、貨櫃、整片門板刻意打不壞，不然關卡路線會斷。
- **敵人判斷**：`zero/ai.js`＋`tactics.js`。掩體爛了或被繞側就換位、重傷後退、最多兩人搜索其他人壓制、會射玩家旁邊的油桶。血量、傷害、準度沒動。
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

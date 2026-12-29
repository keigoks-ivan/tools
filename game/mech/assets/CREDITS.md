# 素材來源

2026-10-01 共用場景素材由 `imagegen` 內建工具生成，並以 WebP 編碼供三款遊戲使用。住宅立面取代既有色彩貼圖，GPU 上限為 512²；四種建材共用一張 1024² 圖集。這些是生成材質，並非實地攝影。

| 生成素材 | 完整提示詞 |
|---|---|
| [field-surfaces-v1.webp](field-surfaces-v1.webp) | [四種建材](field-surfaces-v1.prompt.txt) |
| [city-brick-v2.webp](city-brick-v2.webp) | [紅磚住宅](city-brick-v2.prompt.txt) |
| [city-piers-v2.webp](city-piers-v2.webp) | [灰磚與磚柱住宅](city-piers-v2.prompt.txt) |
| [city-stone-v2.webp](city-stone-v2.webp) | [石材住宅](city-stone-v2.prompt.txt) |

第三關山麓住宅街使用一張 960 × 1280 的 WebP 圖集。十二個窗戶、店面及設備間取景由內建圖像工具生成，依遊戲門窗尺寸配置。 [街屋圖集](hillside-frontages-v1.webp) · [生成提示詞](hillside-frontages-v1.prompt.txt)

[field-foliage-v2.webp](field-foliage-v2.webp) 是既有 [field-foliage-v1.png](field-foliage-v1.png) 的 WebP 編碼版本，保留透明邊緣；[原生成提示詞](field-foliage-v1.prompt.txt)。

2026-10-04 [秋季六甲山林冠](kobe-autumn-forest-v1.webp) 由 `imagegen` 內建工具生成，並非實地航拍。[完整提示詞](kobe-autumn-forest-v1.prompt.txt)。供三款遊戲共用：512² WebP，RGB 為林冠色彩，A 為由明暗提取的細部高度，沒有另一張法線圖或遠山樹群。材質非同步載入，失敗時使用程序林冠。

| 檔案 | 來源 | 授權 |
|---|---|---|
| `mech_paint.jpg` | Poly Haven「Green Metal Rust」（Rob Tuytel）https://polyhaven.com/a/green_metal_rust ：1k diffuse／roughness／displacement 重新打包成一張（R 漆面明暗細節、G 粗糙度、B 鏽斑遮罩） | CC0 |

## 戰役配樂

遊戲內的原創樂譜使用 Versilian Studios 的 VSCO 2 Community Edition 錄音。共用音色檔收錄圓號、次中音長號、小號、大提琴與小提琴聲部、大提琴跳弓和定音鼓，經裁切並壓縮。授權為 CC0 1.0。[原作者及授權](https://versilian-studios.com/vsco-community/) · [原始錄音版本](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e)

2026-12-30 全部遊戲的配樂 `music/*.mp3`：樂曲為本專案原創，由 `dev/audio/saga.py`（本篇、前傳、續作）與 `dev/audio/duet.py`（回憶篇；主題與取樣器在 `score.py`、`orch.py`、女聲 `voice.py`、母帶 `forge.py`）編曲、演奏、混音。樂器錄音來自 Versilian Studios 的 [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) 與 [VCSL](https://github.com/sgossner/VCSL)（皆 CC0 1.0），電子低音與合唱人聲為自製合成。

## 音效

2026-12-27 `sfx/*.mp3` 由 `dev/audio/sfx.py` 把下列真實錄音裁切、變速、疊層、加上自製低頻與回音後做成，皆為 CC0：

- 槍聲：[The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library)，Ben Jaszczak、Brian Nelson、Kevin Heras、Matthew Nanney。
- 爆炸、撞擊、機械、腳步、風火：Craig Smith 整理的 USC 電影音效典藏「Sunset Editorial」與「Red Library」（[archive.org](https://archive.org/)），南加州大學電影藝術學院。

2026-12-26 市區地面與建物用的掃描圖集 `city-ground-v1.webp`（2048²，四格各 1024²），由 Poly Haven 的 CC0 貼圖拼成：左上 [concrete_pavement](https://polyhaven.com/a/concrete_pavement)、右上 [concrete_floor_worn_001](https://polyhaven.com/a/concrete_floor_worn_001)、左下 [asphalt_02](https://polyhaven.com/a/asphalt_02)、右下 [concrete_wall_006](https://polyhaven.com/a/concrete_wall_006)。

2026-12-26 行道樹貼圖 `street-trees-v1.webp`（1024²，欅、銀杏、樟、楓四種枝葉）為本專案自製：由 `dev/realism/tree_atlas.py` 在 Blender 建模算圖、`tree_pack.py` 打包，沒有使用外來素材。

2026-12-26 駕駛艙模型 `cockpit-cabin.glb`（儀表台、玻璃支架、扶手、控制台）、`cockpit-hands.glb`（手套、握把）、`cockpit-frame.glb`（座艙罩、側螢幕）為本專案自製：由 `dev/cockpit-src/` 的 Blender 腳本建模與烘焙貼圖，`pack.py` 壓縮，沒有使用外部素材。

2026-12-28 地面與草叢 `ground-meadow-c/n.webp`、`ground-floor-c.webp`、`ground-tufts.webp` 為本專案自製：由 `dev/ground-src/ground.py` 在 Blender 建模算圖、`pack.py` 打包，沒有使用外部素材。

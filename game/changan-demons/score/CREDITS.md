# 大唐鎮魂錄　遊戲配樂

封面、大地圖、各戰場、魔王和兩段結局共 18 首。曲江、太原、守城戰三首是本作原創編曲，其餘採用可商用的授權音樂，依各作者要求標示姓名。

| 場景 | 曲名 | 原作 | 作者 | 授權 |
| --- | --- | --- | --- | --- |
| 封面 | 長安夜引 | [Imperial China Cinematic](https://www.silvermansound.com/free-music/imperial-china-cinematic) | Shane Ivers (Silverman Sound Studios) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 大地圖 | 驛路 | [Eastern Thought](https://incompetech.com/music/royalty-free/music.html) | Kevin MacLeod | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 朱雀大街 | 朱雀踏火 | [Passage Of Arms](https://www.silvermansound.com/free-music/passage-of-arms) | Shane Ivers (Silverman Sound Studios) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 西市 | 百戲燈市 | [Views From Atop the Jade Kings Throne](https://opengameart.org/content/views-from-atop-the-jade-kings-throne) | HitCtrl | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| 平康坊 | 簾下狐燈 | [All The Tea In China](https://www.silvermansound.com/free-music/all-the-tea-in-china) | Shane Ivers (Silverman Sound Studios) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 曲江池 | 曲水聽蘆 | 原創編曲 | 大唐鎮魂錄 | 本作自用 |
| 丹鳳門 | 丹鳳鳴關 | [Mountain Emperor](https://incompetech.com/music/royalty-free/music.html) | Kevin MacLeod | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 含元殿 | 含元凌霄 | [The Fury](https://www.scottbuckley.com.au/library/the-fury/) | Scott Buckley | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 長安守城戰 | 三更烽火 | 原創編曲 | 大唐鎮魂錄 | 本作自用 |
| 千人斬 | 萬騎破曉 | [Goliath](https://www.scottbuckley.com.au/library/goliath/) | Scott Buckley | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 洛陽 | 洛水雙簿 | [The Victory Of Heroes](https://www.silvermansound.com/free-music/the-victory-of-heroes) | Shane Ivers (Silverman Sound Studios) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 太原 | 汾上三鼓 | 原創編曲 | 大唐鎮魂錄 | 本作自用 |
| 涼州 | 祁連過鈴 | [Tabuk](https://incompetech.com/music/royalty-free/music.html) | Kevin MacLeod | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 敦煌 | 沙上燈影 | [Ibn Al-Noor](https://incompetech.com/music/royalty-free/music.html) | Kevin MacLeod | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 西市、朱雀、平康、曲江、丹鳳、涼州的魔王 | 坊中之主 | [March of Midnight](https://www.scottbuckley.com.au/library/march-of-midnight/) | Scott Buckley | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 含元殿、洛陽、太原、敦煌的魔王 | 吞日 | [The Fury](https://www.scottbuckley.com.au/library/the-fury/) | Scott Buckley | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 勝利 | 長安無恙 | [Imperial China Cinematic](https://www.silvermansound.com/free-music/imperial-china-cinematic) | Shane Ivers (Silverman Sound Studios) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 戰敗 | 殘月 | [Death of a Ninja (Game Over)](https://opengameart.org/content/death-of-a-ninja-game-over) | Joth | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |

授權音樂都有改動：剪出其中一段，接成循環或加上淡入淡出，並統一音量。勝利曲與封面曲取自同一首作品的不同段落。

剪輯程式是 `game/scripts/audio/tang_loops.py`，每首的起訖秒數記在 `game/scripts/audio/tang-score.json`。需要 NumPy、SciPy 和 FFmpeg：

    python3 game/scripts/audio/tang_loops.py <放原始檔的資料夾> [曲目代號]

原創三首的管弦及打擊樂取樣來自 Versilian Studios 的 [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e)（CC0），由 `game/scripts/audio/changan.py` 輸出，取樣對照表在 `game/scripts/audio/changan-kit.json`。循環曲首尾各保留半秒供遊戲銜接，播放範圍記錄在 `tracks.js`。

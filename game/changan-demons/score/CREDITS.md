# 長安鎮妖錄　遊戲配樂

《長安夜引》是封面曲。六境、守城戰、千人斬和兩段結局各有獨立配樂。全套採用唐代奇幻題材的原創管弦編曲，未嘗試復原唐代樂曲或古樂器的實際音色。

《萬騎破曉》以 D 小調為主，低音提琴、大提琴、中提琴與兩部小提琴分奏和弦，圓號在句尾對答。勝利曲《長安無恙》以 D 大調收束，戰敗曲《殘月》則回到 D 小調。

| 場景 | 曲名 |
| --- | --- |
| 朱雀大街 | 朱雀踏歌 |
| 西市 | 百戲燈市 |
| 平康坊 | 簾下狐燈 |
| 曲江池 | 曲水聽蘆 |
| 丹鳳門 | 丹鳳鳴關 |
| 含元殿 | 含元凌霄 |
| 長安守城戰 | 三更烽火 |
| 千人斬 | 萬騎破曉 |
| 勝利 | 長安無恙 |
| 戰敗 | 殘月 |

管弦及打擊樂取樣來自 Versilian Studios 的 [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e)（CC0）。撥弦、鼓及其他合成聲部由配樂程式產生。

在專案根目錄執行 `python3 game/scripts/audio/changan.py /path/to/VSCO-2-CE` 可重新輸出。需要 NumPy、SciPy、FFmpeg 和 LAME。取樣對照表在 `game/scripts/audio/changan-kit.json`。循環曲首尾各保留半秒供遊戲銜接，播放範圍記錄在 `tracks.js`。

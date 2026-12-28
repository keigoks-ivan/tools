"""作曲、編曲與混音：每首輸出三層同步循環（calm 低張力／drive 推進／full 全力）或一條單層曲。
用法：python dev/audio/compose.py <取樣目錄> <取樣索引.json> <主題.json> <輸出目錄> [曲名…]
"""
import sys, os, json, re, subprocess, numpy as np
from scipy.signal import fftconvolve
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from orch import *
PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
Q = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'maj7': (0, 4, 7, 11), 'sus': (0, 5, 7), 'sus7': (0, 5, 7, 10), 'add9': (0, 4, 7, 14), 'madd9': (0, 3, 7, 14)}
def chord(s):
    m = re.match(r'([A-G])([#b]?)(.*)', s); r = (PC[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]]) % 12; return r, Q[m[3]]

RH = {4: {'call': [1.5, .5, 1, 1, 2.5, 1.5], 'march': [.75, .25, 1.5, 1.5, 3, 1], 'chase': [.5, 1, .5, 2, 2.5, 1.5], 'hymn': [2, 1.5, .5, 2, 1, 1]},
      3: {'call': [.5, .5, .5, 2.5, .5, 1.5], 'tide': [1.5, 1, .5, 1.5, .5, 1], 'drive': [.5, .5, 1.5, .5, 2, 1], 'hymn': [2, .5, .5, 1.5, 1, .5]}}
FAL_A = [[62, 1.5], [69, 2.5], [70, 1], [69, 1.5], [65, .5], [67, 1], [65, 1.5], [70, 1], [74, 1.5], [72, 2], [67, 1], [64, 1], [62, 1.5], [69, 1.5], [74, 1], [74, 1], [70, 1], [67, 2], [70, 1], [69, 1], [65, 1], [62, 1], [64, 1], [69, 2], [73, 1]]
FAL_B = [[74, 2], [70, 1], [77, 1], [77, 2], [72, 1], [69, 1], [70, 1.5], [74, 1.5], [79, 1], [77, 1], [74, 1], [69, 2], [75, 2], [79, 1], [82, 1], [77, 2], [74, 2], [76, 1.5], [73, 1.5], [69, 1], [81, 3], [None, 1]]
FAL_H = 'Dm Dm Bb C Dm Gm Bb A7 Bb F Gm Dm Eb Bb Asus A7'
# 重頭戲專用的主題：A＝短而硬的號角句，B＝拉開的大旋律
SET = {
 'siege': dict(H='Dm Bb F C Dm Gm Bb A Bb C Dm F Gm Bb Asus A7',
   A=[[62, 1.5], [69, .5], [74, 2], [72, 1], [70, 1], [65, 2], [69, 1.5], [72, .5], [77, 2], [76, 1.5], [74, .5], [72, 2], [74, 1.5], [69, .5], [62, 2], [70, 1], [67, 1], [74, 2], [77, 1.5], [74, .5], [70, 2], [73, 1], [76, 1], [69, 2]],
   B=[[74, 3], [77, 1], [79, 3], [76, 1], [81, 2.5], [79, .5], [77, 1], [77, 4], [82, 3], [79, 1], [77, 2], [74, 2], [74, 1], [76, 1], [79, 2], [81, 3], [None, 1]]),
 'blade': dict(H='Em C D Bm C G Am B C D Em G Am C Bsus B7',
   A=[[64, 0.5], [64, 0.5], [67, 1], [71, 2], [72, 1.5], [71, 0.5], [67, 2], [69, 0.5], [69, 0.5], [74, 1], [78, 2], [76, 1.5], [74, 0.5], [71, 2], [76, 1], [79, 1], [76, 1], [72, 1], [74, 2], [71, 1], [67, 1], [69, 1.5], [72, 0.5], [76, 1], [72, 1], [75, 2], [71, 1], [66, 1]],
   B=[[76, 3], [79, 1], [78, 3], [74, 1], [79, 2.5], [78, 0.5], [76, 1], [74, 4], [72, 1], [76, 1], [81, 2], [79, 3], [76, 1], [76, 2], [78, 2], [75, 3], [None, 1]]),
 'blaze': dict(H='Gm Eb Bb F Gm Cm Eb D Eb F Gm Bb Cm Eb Dsus D7',
   A=[[67, 0.5], [70, 0.5], [74, 1], [72, 0.5], [70, 0.5], [67, 1], [70, 1.5], [67, 0.5], [75, 2], [74, 0.5], [70, 0.5], [65, 1], [70, 1], [74, 1], [72, 2], [69, 2], [67, 0.5], [70, 0.5], [74, 1], [79, 2], [75, 1.5], [72, 0.5], [67, 2], [70, 1], [75, 1], [79, 1], [75, 1], [78, 2], [74, 1], [69, 1]],
   B=[[79, 3], [75, 1], [77, 3], [72, 1], [74, 2.5], [75, 0.5], [79, 1], [77, 4], [75, 1], [79, 1], [80, 2], [79, 3], [75, 1], [74, 2], [79, 2], [78, 3], [None, 1]]),
 'oath': dict(H='Cm Ab Eb Bb Cm Fm Ab G Ab Bb Cm Eb Fm Ab Gsus G7',
   A=[[67, 1.5], [72, 0.5], [75, 2], [72, 1.5], [70, 0.5], [68, 2], [70, 1], [75, 1], [79, 2], [77, 1.5], [74, 0.5], [70, 2], [72, 1], [75, 1], [79, 1], [75, 1], [80, 3], [77, 1], [75, 1.5], [72, 0.5], [68, 2], [71, 2], [74, 1], [67, 1]],
   B=[[80, 3], [79, 1], [77, 3], [74, 1], [79, 4], [82, 3], [79, 1], [77, 1], [80, 1], [82, 1], [80, 1], [79, 2.5], [77, 0.5], [75, 1], [74, 2], [72, 2], [71, 3], [None, 1]]),
 'shade': dict(H='Dm Eb Dm Cm Gm Eb Asus A7 Bb Gm Dm Eb Gm Bb Asus A7',
   A=[[62, 1], [None, 0.5], [63, 0.5], [62, 2], [None, 0.5], [67, 1.5], [63, 2], [62, 1], [None, 0.5], [69, 0.5], [70, 1], [69, 1], [None, 0.5], [67, 1.5], [63, 1], [60, 1], [62, 1], [None, 0.5], [70, 0.5], [69, 1], [67, 1], [None, 0.5], [70, 1], [67, 0.5], [63, 2], [64, 1.5], [62, 0.5], [57, 2], [61, 3], [None, 1]],
   B=[[74, 3], [70, 1], [74, 2], [79, 2], [77, 3], [74, 1], [75, 4], [79, 3], [74, 1], [77, 2], [74, 2], [74, 3], [76, 1], [73, 3], [None, 1]]),
 'breach': dict(H='Cm Cm Ab Bb Cm Eb Fm G Ab Bb Cm Eb Ab Bb Gsus G7',
   A=[[72, 0.5], [72, 0.5], [75, 0.5], [72, 0.5], [79, 1.5], [77, 0.5], [75, 0.5], [74, 0.5], [72, 1], [67, 2], [68, 0.5], [68, 0.5], [72, 0.5], [75, 0.5], [80, 2], [79, 0.5], [77, 0.5], [74, 1], [70, 2], [72, 0.5], [72, 0.5], [75, 0.5], [79, 0.5], [84, 2], [82, 0.5], [79, 0.5], [75, 1], [79, 2], [77, 1], [80, 1], [84, 1], [80, 1], [79, 3], [None, 1]],
   B=[[84, 3], [80, 1], [82, 3], [77, 1], [79, 2.5], [80, 0.5], [82, 1], [79, 4], [80, 2], [84, 2], [82, 2], [77, 1], [82, 1], [84, 3], [79, 1], [83, 3], [None, 1]]),
 'frost': dict(H='Am F Am G Dm F Esus E7 F Am C G Dm F Esus E7',
   A=[[69, 1], [None, 0.5], [76, 1.5], [None, 1], [72, 1.5], [71, 0.5], [69, 2], [None, 0.5], [69, 0.5], [71, 1], [72, 2], [74, 1.5], [71, 0.5], [67, 2], [None, 0.5], [69, 0.5], [74, 2], [72, 1], [72, 1], [69, 1], [65, 2], [64, 1.5], [69, 0.5], [71, 2], [68, 3], [None, 1]],
   B=[[77, 3], [76, 1], [76, 2], [72, 2], [79, 3], [76, 1], [74, 4], [77, 3], [74, 1], [81, 2], [77, 2], [76, 3], [74, 1], [80, 3], [None, 1]]),
 'pack': dict(H='Em Em C D Em G Am B C D Em G Am C Bsus B7',
   A=[[64, 0.75], [64, 0.25], [67, 1], [71, 2], [69, 0.75], [67, 0.25], [64, 1], [62, 1], [64, 1], [72, 1.5], [71, 0.5], [67, 2], [69, 0.75], [69, 0.25], [74, 1], [78, 2], [76, 1.5], [74, 0.5], [71, 2], [74, 1], [79, 1], [78, 1], [74, 1], [76, 1.5], [72, 0.5], [69, 2], [75, 3], [None, 1]],
   B=[[79, 3], [76, 1], [81, 3], [78, 1], [83, 2.5], [81, 0.5], [79, 1], [79, 4], [84, 3], [81, 1], [79, 2], [76, 2], [78, 2], [76, 2], [75, 3], [None, 1]]),
 'awake': dict(H='Dm Dm Bb C Dm F Gm A Bb C Dm F Gm Bb Asus A7',
   A=[[62, 1], [69, 1], [74, 2], [72, 0.5], [74, 0.5], [77, 1], [74, 2], [74, 1], [70, 1], [77, 2], [76, 1.5], [72, 0.5], [67, 2], [69, 1], [74, 1], [77, 1], [81, 1], [79, 1.5], [77, 0.5], [72, 2], [74, 1], [77, 1], [82, 2], [81, 3], [None, 1]],
   B=[[82, 3], [81, 1], [79, 3], [76, 1], [81, 2.5], [79, 0.5], [77, 1], [77, 4], [86, 3], [82, 1], [81, 2], [77, 2], [79, 2], [74, 2], [73, 3], [None, 1]]),
 'rush': dict(H='Dm Bb F C Dm Bb Gm A Bb C Dm F Bb C Dsus D',
   A=[[74, 0.5], [74, 0.5], [69, 1], [77, 2], [76, 0.5], [74, 0.5], [70, 1], [74, 2], [72, 0.5], [72, 0.5], [69, 1], [77, 1.5], [79, 0.5], [79, 2], [76, 1], [72, 1], [81, 1.5], [77, 0.5], [74, 2], [77, 0.5], [79, 0.5], [77, 1], [74, 2], [70, 1], [74, 1], [79, 1], [82, 1], [81, 3], [None, 1]],
   B=[[82, 3], [81, 1], [79, 3], [76, 1], [81, 2.5], [79, 0.5], [77, 1], [84, 4], [86, 3], [82, 1], [84, 2], [79, 2], [79, 2], [81, 2], [78, 3], [None, 1]]),
 'whale': dict(H='Cm Cm Ab Db Cm Eb Fm G Ab Bb Cm Fm Ab Db Gsus G7',
   A=[[60, 2], [63, 1], [67, 1], [72, 3], [70, 1], [68, 2], [63, 1], [60, 1], [61, 3], [65, 1], [67, 1.5], [72, 0.5], [75, 2], [79, 2], [75, 1], [70, 1], [72, 1.5], [68, 0.5], [77, 2], [74, 2], [71, 1], [None, 1]],
   B=[[75, 3], [72, 1], [77, 3], [74, 1], [79, 2.5], [77, 0.5], [75, 1], [80, 4], [84, 3], [80, 1], [85, 2], [80, 2], [79, 2], [84, 2], [83, 3], [None, 1]]),
 'barrage': dict(H='Em D C B Em G Am B7 C D Em C Am D Bsus B7',
   A=[[76, 0.75], [76, 0.25], [76, 1], [71, 1], [79, 1], [78, 0.75], [78, 0.25], [74, 1], [69, 2], [72, 0.75], [72, 0.25], [76, 1], [79, 2], [78, 1.5], [76, 0.5], [75, 2], [76, 1], [79, 1], [83, 2], [79, 1], [74, 1], [71, 2], [72, 1], [76, 1], [81, 1.5], [79, 0.5], [78, 3], [None, 1]],
   B=[[79, 3], [76, 1], [81, 3], [78, 1], [83, 2], [79, 1], [76, 1], [84, 4], [81, 3], [76, 1], [78, 2], [81, 2], [83, 2], [76, 2], [75, 3], [None, 1]]),
 'leap': dict(H='Gm Eb Bb F Gm Cm Eb D Eb F Gm Bb Cm Eb Dsus D7',
   A=[[67, 0.5], [70, 0.5], [74, 0.5], [79, 1.5], [77, 1], [75, 1.5], [74, 0.5], [70, 2], [74, 0.5], [77, 0.5], [82, 2], [81, 1], [79, 1], [77, 1], [72, 2], [79, 1.5], [82, 0.5], [86, 2], [84, 1], [79, 1], [75, 2], [79, 0.5], [82, 0.5], [87, 2], [86, 1], [81, 2], [78, 1], [None, 1]],
   B=[[82, 3], [79, 1], [84, 3], [81, 1], [86, 2.5], [84, 0.5], [82, 1], [82, 2], [77, 2], [84, 3], [87, 1], [82, 2], [79, 2], [81, 2], [79, 2], [78, 3], [None, 1]]),
 'beast': dict(H='Dm Eb Dm Eb Gm Bb Eb A Bb C Dm Gm Bb Eb Asus A7',
   A=[[62, 1], [62, 1], [69, 2], [70, 3], [67, 1], [65, 1], [69, 1], [74, 2], [75, 3], [70, 1], [74, 1.5], [70, 0.5], [67, 2], [77, 1.5], [74, 0.5], [70, 2], [75, 1], [79, 1], [82, 2], [81, 3], [None, 1]],
   B=[[82, 3], [77, 1], [79, 2], [84, 2], [86, 3], [81, 1], [82, 4], [86, 2], [89, 2], [87, 3], [82, 1], [81, 2], [86, 2], [85, 3], [None, 1]]),
}
BIG = ('titan', 'blade', 'blaze', 'oath', 'breach', 'pack', 'awake', 'rush', 'whale', 'barrage', 'leap', 'beast')   # 重頭戲的編制：加合唱、爬升音、下墜低頻
# 曲名: (主題來源, 每分鐘拍, 風格, 段落, 移調, 單層混合比或 None)
CUES = {
 'title': ('fal', 84, 'hymn', 'ABAB', 0, (1, .35, .75)), 'kitano': ('F:zHill', 76, 'calm', 'AB', 0, (1.2, 0, 0)),
 'tide': ('C:ravine', 118, 'heavy', 'ABAB', 2, None),
 'battle1': ('fal', 138, 'chase', 'ABAB', 0, None), 'final': ('fal', 156, 'war', 'ABABA', 2, None),
 'encircled': ('C:encircled', 134, 'chase', 'ABAB', 0, None), 'ridgeline': ('C:ridgeline', 108, 'march', 'ABA', 0, None),
 'ravine': ('C:ravine', 96, 'heavy', 'ABA', 0, None), 'blackDog': ('C:blackDog', 124, 'stealth', 'ABAB', 0, None),
 'supply': ('C:supply', 142, 'motor', 'ABAB', 0, None), 'airfield': ('C:airfield', 150, 'chase', 'ABAB', 0, None),
 'stronghold': ('C:stronghold', 114, 'heavy', 'ABAB', 0, None), 'intercept': ('C:intercept', 152, 'motor', 'ABAB', 0, None),
 'siege': ('S:siege', 112, 'titan', 'ABAB', 0, None),
 'blade': ('S:blade', 148, 'blade', 'ABAB', 0, None), 'blaze': ('S:blaze', 160, 'blaze', 'ABAB', 0, None), 'oath': ('S:oath', 132, 'oath', 'ABAB', 0, None),
 'nightHeron': ('C:nightHeron', 158, 'war', 'ABAB', 0, None),
 'zTheme': ('F:zTheme', 88, 'hymn', 'ABA', 0, (1, .3, .6)), 'zFall': ('F:zFall', 112, 'stealth', 'ABA', 0, None), 'zCord': ('F:zCord', 124, 'march', 'ABAB', 0, None),
 'zNorth': ('F:zNorth', 78, 'calm', 'AB', 0, (1.1, .15, 0)), 'zRoad': ('F:zRoad', 134, 'motor', 'ABAB', 0, None), 'zSortie': ('F:zSortie', 132, 'chase', 'ABAB', 0, None),
 'zHound': ('F:zHound', 118, 'heavy', 'ABAB', 0, None), 'zDuel': ('F:zDuel', 146, 'war', 'ABAB', 0, None),
 'lTheme': ('F:lTheme', 96, 'hymn', 'ABAB', 0, (1, .3, .65)), 'lCustoms': ('F:lCustoms', 116, 'stealth', 'ABAB', 0, None), 'lNight': ('S:shade', 100, 'ghost', 'ABAB', 0, None), 'lAlarm': ('S:breach', 154, 'breach', 'ABAB', 0, None), 'lCold': ('S:frost', 96, 'frost', 'ABAB', 0, None), 'lFreeze': ('S:pack', 140, 'pack', 'ABAB', 0, None), 'lOrders': ('F:lOrders', 126, 'march', 'ABAB', 0, None),
 'lBoot': ('S:awake', 136, 'awake', 'ABAB', 0, None), 'lBreak': ('F:lBreak', 142, 'chase', 'ABABA', 0, None), 'lConvoy': ('F:lConvoy', 128, 'heavy', 'ABABA', 0, None), 'lCaptain': ('F:lCaptain', 148, 'war', 'ABABA', 0, None),
 'lRush': ('S:rush', 156, 'rush', 'ABAB', 0, None), 'lWhale': ('S:whale', 122, 'whale', 'ABAB', 0, None), 'lBarrage': ('S:barrage', 148, 'barrage', 'ABAB', 0, None), 'lLeap': ('S:leap', 162, 'leap', 'ABAB', 0, None), 'lBeast': ('S:beast', 128, 'beast', 'ABAB', 0, None),
 'clear': ('sting:D Bb C D', 92, 'end', 'E', 0, (.5, .3, 1)), 'allclear': ('sting:Bb F Gm C Bb C D D', 88, 'end', 'E', 0, (.6, .3, 1)), 'fail': ('sting:Dm Bbmaj7 Gm Dm', 66, 'end', 'E', 0, (1, 0, .55)),
}
OST = {4: {'chase': [(0, 0, 1), (.5, 0, .5), (.75, 0, .55), (1, 7, .7), (1.5, 0, .95), (1.75, 0, .5), (2, 0, .6), (2.5, 12, .75), (3, 0, .95), (3.5, 7, .6), (3.75, 0, .5)],
           'motor': [(i * .25, (0, 0, 12, 0, 7, 0, 0, 12, 0, 0, 10, 0, 7, 0, 12, 7)[i], (1, .4, .6, .45)[i % 4]) for i in range(16)],
           'march': [(0, 0, 1), (.75, 0, .5), (1, 0, .75), (1.5, 7, .55), (2, 0, .95), (2.75, 0, .5), (3, 12, .75), (3.5, 7, .6)],
           'heavy': [(0, 0, 1), (.5, 0, .45), (1, 0, .6), (1.5, 0, .9), (2, 0, .5), (2.5, 7, .6), (3, 0, .9), (3.5, 0, .5)],
           'stealth': [(0, 0, .8), (.75, 0, .5), (1.5, 7, .7), (2.25, 0, .5), (3, 0, .75), (3.5, 10, .45)],
           'war': [(i * .25, (0, 0, 0, 7, 0, 0, 12, 0, 0, 7, 0, 0, 12, 0, 10, 7)[i], 1 if i in (0, 3, 6, 10, 12) else .5) for i in range(16)]},
       3: {k: [(i * .25, v[i], (1, .4, .6, .45, .55, .4)[i % 6]) for i in range(0, 12, 1 if k in ('war', 'chase') else 2)] for k, v in
           {'chase': (0, 0, 7, 0, 12, 0, 0, 0, 7, 0, 12, 7), 'march': (0, 0, 0, 0, 7, 0, 0, 0, 12, 0, 7, 0), 'stealth': (0, 0, 0, 0, 7, 0, 0, 0, 10, 0, 7, 0), 'heavy': (0, 0, 0, 0, 0, 0, 0, 0, 7, 0, 0, 0), 'war': (0, 0, 7, 0, 12, 7, 0, 0, 10, 0, 7, 12)}.items()}}
OST[4]['titan'] = [(0, 0, 1), (.25, 0, .5), (.5, 0, .55), (.75, 0, .95), (1, 0, .5), (1.25, 7, .6), (1.5, 0, .95), (1.75, 0, .5), (2, 12, .8), (2.25, 0, .5), (2.5, 0, .95), (2.75, 10, .6), (3, 0, .9), (3.25, 0, .5), (3.5, 7, .7), (3.75, 5, .6)]
OST[4]['blade'] = [(0, 0, 1), (.25, 0, .5), (.5, 0, .9), (1, 7, .6), (1.25, 0, .5), (1.5, 0, .95), (2, 0, .9), (2.25, 0, .5), (2.5, 12, .9), (3, 10, .7), (3.25, 7, .5), (3.5, 0, .95), (3.75, 0, .6)]
OST[4]['blaze'] = [(i * .25, (0, 0, 12, 0, 0, 7, 0, 12, 0, 0, 10, 0, 12, 0, 7, 5)[i], 1 if i in (0, 3, 6, 9, 12) else .5) for i in range(16)]
OST[4]['oath'] = [(0, 0, 1), (.5, 0, .5), (.75, 0, .9), (1.25, 7, .5), (1.5, 0, .95), (2, 0, .9), (2.25, 0, .5), (2.75, 12, .9), (3, 0, .5), (3.25, 7, .6), (3.5, 10, .95), (3.75, 7, .55)]
OST[4]['ghost'] = [(0, 0, .75), (.75, 0, .4), (1.5, 1, .6), (2.5, 0, .5), (3.25, 7, .55)]
OST[4]['frost'] = [(0, 0, .7), (1, 7, .4), (1.5, 12, .5), (2.5, 0, .5), (3.5, 2, .45)]
OST[4]['pack'] = [(0, 0, 1), (.25, 0, .5), (.5, 0, .55), (1, 0, .95), (1.5, 7, .6), (1.75, 0, .5), (2, 0, 1), (2.25, 0, .5), (2.5, 12, .75), (3, 0, .95), (3.25, 10, .6), (3.5, 7, .7), (3.75, 0, .5)]
OST[4]['awake'] = [(0, 0, 1), (.25, 0, .45), (.5, 12, .6), (.75, 0, .95), (1, 0, .5), (1.25, 7, .6), (1.5, 0, .95), (1.75, 12, .5), (2, 0, .9), (2.25, 0, .5), (2.5, 10, .7), (2.75, 0, .5), (3, 0, .95), (3.25, 7, .55), (3.5, 5, .7), (3.75, 7, .6)]
OST[4]['rush'] = [(i * .25, (0, 0, 12, 0, 7, 0, 12, 0, 0, 0, 10, 0, 7, 0, 12, 10)[i], 1 if i in (0, 3, 6, 8, 11, 14) else .5) for i in range(16)]
OST[4]['whale'] = [(0, 0, 1), (.5, 0, .5), (.75, 1, .8), (1, 0, .5), (1.5, 0, .95), (2, 0, .55), (2.25, 7, .5), (2.5, 8, .9), (3, 7, .6), (3.25, 0, .5), (3.5, 0, .95), (3.75, 1, .6)]
OST[4]['barrage'] = [(i * .25, (0, 0, 0, 12, 0, 0, 7, 0, 0, 0, 12, 0, 0, 7, 10, 7)[i], 1 if i in (0, 1, 2, 4, 8, 9, 10, 12) else .5) for i in range(16)]
OST[4]['leap'] = [(i * .25, (0, 12, 0, 7, 0, 12, 0, 0, 0, 10, 0, 7, 0, 12, 7, 5)[i], 1 if i in (0, 2, 5, 7, 10, 12, 15) else .5) for i in range(16)]
OST[4]['beast'] = [(0, 0, 1), (.25, 0, .5), (.5, 1, .8), (.75, 0, .5), (1, 0, .95), (1.5, 7, .6), (1.75, 0, .5), (2, 0, 1), (2.5, 1, .8), (2.75, 0, .5), (3, 12, .9), (3.25, 10, .6), (3.5, 7, .8), (3.75, 1, .6)]
OST[4]['breach'] = [(i * .25, (0, 0, 12, 0, 7, 0, 0, 12, 0, 10, 0, 0, 8, 0, 7, 0)[i], 1 if i in (0, 2, 5, 8, 10, 13) else .5) for i in range(16)]
OST[4]['hymn'] = OST[4]['end'] = OST[4]['calm'] = OST[4]['heavy']; OST[3]['hymn'] = OST[3]['heavy']; OST[3]['motor'] = OST[3]['chase']
# 大鼓型：(拍, 種類, 力度)；B＝大鼓齊奏 M＝中鼓 H＝高鼓 S＝響弦鼓 X＝金屬
DRUM = {4: {'chase': 'B0 M.75 M1 B1.5 S1 M2 H2.25 B2.5 S3 M3.25 H3.5 H3.75', 'motor': 'B0 S1 H1.25 M1.5 B2 H2.5 S3 M3.5 H3.75 X2.75', 'march': 'B0 S.5 S.75 M1 B2 S2.5 S2.75 M3 S3.5 S3.75',
            'heavy': 'B0 M1.5 B2 M3 M3.5 X2', 'stealth': 'B0 M2.25 M2.5 H3.5', 'war': 'B0 M.5 B.75 M1 S1 B1.5 H1.75 M2 B2.25 H2.5 S3 B3 M3.25 H3.5 H3.75', 'hymn': 'B0 M2 M3 M3.5', 'end': 'B0', 'calm': '',
            'titan': 'B0 M.5 B.75 H1.25 B1.5 S1 X1 M2 M2.25 B2.5 S3 X3 B3.25 M3.5 H3.75',
            'blade': 'B0 S.75 M1 B1.5 S1 M1.75 B2 H2.25 X2 B2.75 S3 X3 M3.25 H3.5 M3.75', 'blaze': 'B0 M.25 M.5 B.75 S1 X1 M1.5 B1.75 M2 B2.25 H2.5 S3 X3 B3 M3.25 H3.5 H3.75',
            'frost': 'K0 K1 K2 K3 B0 M2.5 X3.5', 'pack': 'B0 B.5 S1 X1 M1.5 M1.75 B2 B2.5 S3 X3 M3.25 H3.5 H3.75',
            'awake': 'B0 B.25 M.75 S1 X1 B1.5 M1.75 B2 H2.25 M2.5 S3 X3 B3.25 H3.5 M3.75',
            'ghost': 'K0 K.5 K1 K1.5 K2 K2.5 K3 K3.5 B0 B.75 M2.75', 'breach': 'B0 M.25 S.5 B.75 S1 X1 M1.25 B1.5 H1.75 M2 B2.25 S2.5 B2.75 S3 X3 M3.25 H3.5 H3.75',
            'rush': 'B0 H.25 M.5 B.75 S1 X1 H1.25 M1.5 B1.75 B2 H2.25 B2.5 S3 X3 M3.25 B3.5 H3.75', 'whale': 'B0 B.25 M1 B1.5 S2 X2 M2.75 B3 M3.5 M3.75',
            'barrage': 'B0 B.25 B.5 S1 X1 M1.5 M1.75 B2 B2.25 B2.5 S3 X3 S3.25 S3.5 M3.75', 'leap': 'B0 M.25 B.5 H.75 S1 X1 B1.25 M1.5 B1.75 M2 B2.5 H2.75 S3 X3 B3.25 M3.5 H3.75',
            'beast': 'B0 B.5 M.75 S1 X1 B1.75 B2 M2.25 B2.5 S3 X3 B3.25 M3.5 M3.75',
            'oath': 'B0 M.75 M1 B1.5 S1 H2 B2 M2.5 B3 S3 X3 M3.5 H3.75'},
        3: {'chase': 'B0 M.5 H1 B1.5 S1.5 M2 H2.25 M2.5', 'march': 'B0 S.5 M1 B1.5 S2 S2.25 M2.5', 'heavy': 'B0 M1 B1.5 M2.5 X1.5', 'stealth': 'B0 M1.5 H2.5', 'war': 'B0 M.25 M.5 B1 H1.25 S1.5 B1.5 M2 H2.25 M2.5 H2.75', 'hymn': 'B0 M1.5 M2.5'}}
def drums(p): return [(float(x[1:]), x[0]) for x in p.split()]

class Bus:
    def __init__(s, n): s.d = np.zeros((n, 2), np.float32); s.w = np.zeros((n, 2), np.float32)
    def add(s, x, t, g=1, pan=0, wet=.3, width=1):
        i = int(round(t * SR)); j = 0
        if i < 0: j = -i; i = 0
        n = min(len(x) - j, len(s.d) - i)
        if n <= 0: return
        y = x[j:j + n]
        if width != 1: m = y.mean(1, keepdims=True); y = m + (y - m) * width
        l, r = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414; y = y * np.array([l * g, r * g], np.float32)
        s.d[i:i + n] += y; s.w[i:i + n] += y * wet

# 合唱：每個音六個走音的聲帶，過「ah」的共振峰
def choir_note(m, d, vel, seed):
    r = np.random.default_rng(seed); n = int((d + .5) * SR); x = np.zeros((n, 2), np.float32); t = np.arange(n) / SR
    for i in range(6):
        f = mtof(m) * 2 ** (r.normal(0, 9) / 1200); vib = 1 + .0045 * np.sin(2 * np.pi * (r.uniform(4.6, 5.8) * t + r.random())) * np.minimum(1, t / .5)
        ph = np.cumsum(f * vib) / SR + r.random(); saw = 2 * (ph % 1) - 1; p = (i - 2.5) / 3.2; x[:, 0] += saw * np.sqrt((1 - p) / 2); x[:, 1] += saw * np.sqrt((1 + p) / 2)
    x += r.normal(0, .12, x.shape); y = np.zeros_like(x); up = 1.12 if m > 62 else 1
    for fc, bw, g in ((620 * up, 130, 1), (1060 * up, 150, .62), (2500, 260, .24), (3200, 320, .16)): y += g * sosfilt(butter(2, [fc - bw, fc + bw], 'band', fs=SR, output='sos'), x, axis=0)
    y += .35 * filt(x, 'low', 420); e = np.minimum(1, t / (.16 - .09 * vel)) * np.clip((d + .5 - t) / .5, 0, 1) ** 1.5
    return (y * e[:, None] * .12 * vel).astype(np.float32)
# 段落前的爬升與落點的下墜低頻
def riser(d, seed):
    n = int(d * SR); r = np.random.default_rng(seed); x = r.normal(0, 1, (n, 2)); u = np.linspace(0, 1, n); y = np.zeros((n, 2)); K = 24; w = n // K
    for k in range(K):
        a, b = max(0, k * w - w // 2), min(n, (k + 1) * w + w // 2); fc = 260 * 2 ** (4.6 * k / K); q = sosfilt(butter(2, [fc * .7, min(20000, fc * 1.5)], 'band', fs=SR, output='sos'), x[a:b], axis=0); y[a:b] += q * np.hanning(b - a)[:, None]
    f = 110 * 2 ** (2 * u ** 1.6); y += .35 * np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR))[:, None] * u[:, None]; y = filt(y, 'low', 7000); y *= (u ** 2.4)[:, None]; y[-300:] *= np.linspace(1, 0, 300)[:, None]
    return (y / max(1e-6, np.abs(y).max())).astype(np.float32)
def subdrop(d=1.6):
    t = np.arange(int(d * SR)) / SR; f = 28 + 62 * np.exp(-t / .22); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .55) * np.minimum(1, t / .004); return np.repeat(np.tanh(1.8 * x)[:, None], 2, 1).astype(np.float32)

class Piece:
    def __init__(s, O, TH, name):
        s.O = O; s.name = name; src, s.bpm, s.sty, form, s.tr, s.mixdown = CUES[name]; s.r = np.random.default_rng(seed_of(name)); s.bb = 4
        if src == 'fal': A, B, H = FAL_A, FAL_B, FAL_H.split()
        elif src[0] == 'S': c = SET[src[2:]]; A, B, H = c['A'], c['B'], c['H'].split()
        elif src[0] == 'C':
            c = TH['C'][src[2:]]; H = c['harmony'].split(); A = [n for p in c['theme'] for n in p]; B = None
        elif src[0] == 'F':
            t, _, st, H, tune, rep = TH['F'][src[2:]]; H = H.split(); s.bb = 3 if src[2] == 'l' else 4; R = RH[s.bb]; ra = R.get(st, R['call']); alt = R['call'] if ra is not R['call'] else R['hymn']
            z = lambda P, D: [[p, d] for p, d in zip(P, D)]; A = z(tune, ra) + z(rep, alt) + z(tune, ra) + z(rep[:4] + tune[4:], R['hymn']); B = z(rep, R['hymn']) + z([m + 3 for m in tune], alt) + z(rep, ra) + z(tune[::-1], R['hymn']); H = H[:8] + H[8:12] * 2
        else: H = src.split(':')[1].split(); A = B = []; s.sting = True
        if len(H) < 16 and s.sty != 'end': H = (H * 2)[:16]
        s.H = [chord(h) for h in H]; s.H = [((r + s.tr) % 12, q) for r, q in s.H]; s.scale = sorted({(r + i) % 12 for r, q in s.H for i in q})
        tr = lambda P: [[None if m is None else m + s.tr, d] for m, d in P]
        s.A = tr(A); s.B = tr(B) if B else None; s.form = form; s.bars = []
        if s.sty == 'end': s.bars = [('E', i) for i in range(len(H))]
        else:
            for k, f in enumerate(form): s.bars += [(f + str(k), i) for i in range(8)]
        s.spb = 60 / s.bpm; s.L = len(s.bars) * s.bb * s.spb; s.n = int(round(s.L * SR)); s.N = s.n + 8 * SR; s.hum = lambda k=.006: float(s.r.normal(0, k))
    def ch(s, sec, i): return s.H[i if sec[0] in 'AE' else 8 + i]
    def t(s, bar, beat=0): return (bar * s.bb + beat) * s.spb
    def bass(s, r, lo=31): return lo + (r - lo) % 12
    def fit(s, m, c, strong):
        """旋律音貼合和弦：重拍落和弦音，其餘落調內音。"""
        r, q = c; pcs = {(r + i) % 12 for i in q} if strong else set(s.scale) | {(r + i) % 12 for i in q}
        for d in (0, -1, 1, -2, 2, -3, 3):
            if (m + d) % 12 in pcs: return m + d
        return m
    def line(s, sec):
        """這一段八小節的旋律：[(拍, 音, 長)]。沒有另寫 B 段時，用主題的上三度回應、音值拉長。"""
        P = s.A
        if sec[0] == 'B': P = s.B or [[None if m is None else m + (5 if m < 70 else 0), d] for m, d in s.A[len(s.A) // 2:] + s.A[:len(s.A) // 2]]
        out = []; b = 0
        for m, d in P:
            if b >= 8 * s.bb - .01: break
            if m is not None: out.append((b, s.fit(m, s.ch(sec, min(7, int(b // s.bb))), b % 1 == 0 and d >= .75), min(d, 8 * s.bb - b)))
            b += d
        return out
    def pads(s, lo=55, hi=76):
        """四聲部平滑連接。"""
        import itertools
        prev = None; V = []
        for sec, i in s.bars:
            r, q = s.ch(sec, i); pc = [(r + x) % 12 for x in q]; pc = pc if len(pc) >= 4 else pc + [pc[0]]; best = None
            for p in itertools.permutations(pc[:4]):
                for st in range(lo, lo + 12):
                    if st % 12 != p[0]: continue
                    v = [st]
                    for x in p[1:]: v.append(v[-1] + ((x - v[-1]) % 12 or 12))
                    if v[-1] > hi and prev or v[-1] > hi + 9: continue
                    c = sum(abs(a - b) for a, b in zip(v, prev)) if prev else abs(v[0] - 58) + abs(v[-1] - 72); c += 3 * sum(b - a < 3 for a, b in zip(v, v[1:]))
                    if best is None or c < best[0]: best = (c, v)
            prev = best[1] if best else prev; V.append(prev)
        return V
    def sect(s, bus, k, m, t, d, vel, g, pan=0, n=3, wet=.35, spread=.25, octv=0):
        """一組樂手：每人用不同取樣、微走音、錯開幾毫秒、散開站位。"""
        for i in range(n):
            y, pre = s.O.note(k, m + octv, d, min(1, max(.05, vel + s.r.normal(0, .04))), det=s.r.normal(0, 5) if n > 1 else 0, pick=i)
            bus.add(y, t - pre + abs(s.r.normal(0, .007)) * (i > 0) + s.hum(.004), g / n ** .62, pan + (i - (n - 1) / 2) * spread, wet)
    # ── 鼓：每一下由好幾支真鼓疊成，再加一支下墜的低頻
    def drum(s, bus, kind, t, v, g=1):
        O = s.O; r = s.r; t += s.hum(.004)
        if kind == 'B':
            bus.add(O.hit('bass', .55 + .45 * v, ['bdrum_f', 'bdrum_ff', 'bdrum3_f', 'bdrum_muted_f'], -2, 3), t, 1.0 * v * g, r.uniform(-.1, .1), .3)
            bus.add(O.hit('mallet', .4 + .6 * v, ['_f', '_mf'], -7, 1.6), t + .003, .55 * v * g, -.25, .4); bus.add(O.hit('tenor_lower', .5 + .5 * v, ['_f'], -6, 1.6), t + .007, .5 * v * g, .28, .4)
            n = int(.55 * SR); x = np.arange(n) / SR; bus.add((np.sin(2 * np.pi * (43 * x + 1.7 * (1 - np.exp(-x / .028)))) * np.exp(-x / .2))[:, None].repeat(2, 1), t, .5 * v * g, 0, .02)
        elif kind == 'M':
            bus.add(O.hit('tenor_lower', .3 + .7 * v, ['_f', '_mf'], -3 + r.integers(-1, 2), 1.4), t, .62 * v * g, r.uniform(-.55, -.15), .4); bus.add(O.hit('sticks', .4 + .6 * v, ['_f', '_mf'], -4, 1), t + .005, .4 * v * g, r.uniform(.1, .5), .35)
        elif kind == 'H': bus.add(O.hit('tenor_higher', .3 + .7 * v, ['_f', '_mf'], r.integers(-2, 1), 1), t, .42 * v * g, r.uniform(.2, .65), .4)
        elif kind == 'S': bus.add(O.hit('Low', .4 + .6 * v, ['vl2', 'vl3', 'vl4'], -1, 1), t, .3 * v * g, .12, .4); bus.add(O.hit('drum3_marching', .3 + .7 * v, ['_f', '_mp'], -2, .6), t + .002, .24 * v * g, -.2, .4)
        elif kind == 'X': bus.add(O.hit('Brake Drum', .5 + .5 * v, ['Hammer', 'Susp_v3'], -5, 1.6), t, .16 * v * g, r.uniform(-.6, .6), .6); bus.add(O.hit('Anvil', .4 + .5 * v, None, -7, 1.6), t + .004, .12 * v * g, r.uniform(-.5, .5), .6)
        elif kind == 'C': bus.add(O.hit('clash', 1, ['fff_loose', 'ff_loose'], -1, 5), t, .34 * v * g, r.uniform(-.2, .2), .35)
        elif kind == 'G': bus.add(O.hit('Gong 1', .5 + .5 * v, ['_f', '_mf', 'fff'], -3, 7), t, .3 * v * g, 0, .5)
        elif kind == 'K': bus.add(O.hit('sticks', .25 + .4 * v, ['_mf', '_f'], 5, .25), t, .2 * v * g, r.uniform(.15, .5), .3)   # 秒針
        elif kind == 'T': pass
    def swell(s, bus, t_end, dur, g):
        """漸強鈸：真的滾奏，對齊到下一段的第一拍。"""
        x = s.O.load(next(q for q in s.O.idx if q.endswith('roll4_fff_long.wav'))); e = np.sqrt(np.convolve((x ** 2).mean(1), np.ones(2048) / 2048, 'same')); p = int(np.argmax(e)); n = int(dur * SR); y = x[max(0, p - n):p].copy()
        y *= (np.linspace(0, 1, len(y)) ** 2.6)[:, None]; y[-200:] *= np.linspace(1, 0, 200)[:, None]; bus.add(y * .5 / np.abs(y).max(), t_end - len(y) / SR, g, 0, .4)
    def timp(s, bus, m, t, v, g):
        while m < 40: m += 12
        while m > 52: m -= 12
        y, pre = s.O.note('timp', m, 2.2, v); bus.add(y, t - pre, g * 1.6, -.15, .45)
    def braam(s, bus, r, t, d, g):
        """低銅管齊奏＋過飽和鋸齒：段落落點。"""
        m = s.bass(r, 34); s.sect(bus, 'tbn', m, t, d, 1, .9 * g, -.1, 3); s.sect(bus, 'tuba', m, t, d, 1, .8 * g, .1, 2); s.sect(bus, 'tbn', m + 7, t, d, .95, .5 * g, .1, 2); s.sect(bus, 'horn', m + 12, t, d, 1, .5 * g, 0, 3)
        x = reese(m - 12 if m > 38 else m, d, (180, 1500), seed_of(s.name) % 99, 2.6); n = len(x); e = np.minimum(1, np.arange(n) / SR / .02) * np.exp(-np.arange(n) / SR / d * 1.7); e[-3000:] *= np.linspace(1, 0, 3000); bus.add(x * e[:, None], t, .34 * g, 0, .25)

    def calm(s):
        b = Bus(s.N); P = s.pads(); n = len(s.bars); i = 0; hymn = s.sty in ('hymn', 'calm', 'end')
        while i < n:                                            # 低音長音：同根音連成一弓
            sec, k = s.bars[i]; r, q = s.ch(sec, k); j = i + 1
            while j < n and j - i < 4 and s.ch(*s.bars[j])[0] == r: j += 1
            d = (j - i) * s.bb * s.spb; m = s.bass(r, 31); t = s.t(i)
            s.sect(b, 'cb', m, t, d + .15, .35, .5, .25, 2, .35); s.sect(b, 'vc', m + 12, t, d + .15, .3, .42, .3, 2, .4)
            if not hymn or s.name == 'fail': b.add(reese(m, d + .1, (90, 330 if sec[0] == 'A' else 480), i + 3) * np.minimum(1, np.minimum(np.arange(int((d + .1) * SR)), np.arange(int((d + .1) * SR))[::-1]) / SR / .12)[:, None], t, .22, 0, .1)
            i = j
        for i, (sec, k) in enumerate(s.bars):
            v = P[i]; d = s.bb * s.spb; hot = sec[0] == 'B'; vel = .26 + .1 * hot + .06 * (k / 7)
            s.sect(b, 'va', v[0], s.t(i), d + .25, vel, .30, .2, 2, .5); s.sect(b, 'va', v[1], s.t(i), d + .25, vel, .28, .05, 2, .5)
            s.sect(b, 'vnT' if hot and not hymn else 'vn', v[2], s.t(i), d + .25, vel, .27, -.35, 2, .55); s.sect(b, 'vn', v[3], s.t(i), d + .25, vel, .25, -.45, 2, .55)
        last = None
        for si in range(0, n, 8):                                # 主題的影子：獨奏樂器輪流
            if s.sty == 'end': break
            sec = s.bars[si][0]; w = int(sec[1:]) % 4; M = s.line(sec)
            for bt, m, d in M:
                t = s.t(si, bt)
                if w == 0: s.sect(b, 'horn', m - (12 if m > 72 else 0), t, d * s.spb * .96, .34, .5, -.25, 1, .7)
                elif w == 1: s.sect(b, 'solo', m + (0 if m > 66 else 12), t, d * s.spb * .98, .4, .3, -.2, 1, .6)
                elif w == 2: s.sect(b, 'vc', m - 12, t, d * s.spb * .98, .5, .55, .3, 2, .45)
                else: s.sect(b, 'pno', m + 12 if m < 74 else m, t, max(1, d * s.spb), .35, .32, -.1, 1, .7)
                if bt % s.bb == 0 and w != 3: s.sect(b, 'pno', m + 12 if m < 74 else m, t, 2.2, .3, .20, .2, 1, .8)
        if hymn:
            for i, (sec, k) in enumerate(s.bars):                # 豎琴分解和弦
                v = P[i]
                if s.name == 'fail': continue
                for q_, m in enumerate(([v[0] - 12] + v + v[::-1][1:3] + [v[1]])[:s.bb * 2]): s.sect(b, 'harp', m, s.t(i, q_ * .5), 1.8, .3, .2, .35, 1, .6)
        else:
            for i, (sec, k) in enumerate(s.bars):                # 心跳與暗處的脈衝
                r, q = s.ch(sec, k); m = s.bass(r, 31)
                if i % 2 == 0: s.drum(b, 'B', s.t(i), .34, .8); s.drum(b, 'B', s.t(i, 1 if s.bb == 4 else 1.5), .2, .7)
                for h in range(s.bb * 2):
                    b.add(pulse_note(m + 12, .16, .12, 1, 1.2), s.t(i, h * .5), .22 * (.8 if h % 2 else 1), (-.4, .4)[h % 2], .25)
                    if h % 2 or sec[0] == 'B': s.sect(b, 'vcS', m + 12, s.t(i, h * .5), .2, .15, .16, .3, 1, .5)
        return b

    def drive(s):
        b = Bus(s.N); O_ = OST[s.bb][s.sty if s.sty in OST[s.bb] else 'heavy']; D = drums(DRUM[s.bb].get(s.sty, 'B0')); duck = np.ones(s.N, np.float32); E = Bus(s.N); hymn = s.sty in ('hymn', 'calm', 'end')
        for i, (sec, k) in enumerate(s.bars):
            r, q = s.ch(sec, k); m = s.bass(r, 31); up = 60 + (r - 60) % 12; up = up - 12 if up > 66 else up; third = q[1]; B = sec[0] == 'B'
            for j, (bt, iv, a) in enumerate(O_):                 # 弦樂頑固音型：低弦＋中提＋小提疊八度
                t = s.t(i, bt); d = .22; a2 = a * (.8 + .2 * (k / 7))
                s.sect(b, 'vcS', m + 12 + iv, t, d, a2, .62, .3, 2, .28); s.sect(b, 'vaS', m + 24 + (iv if iv != 12 else third), t, d, a2 * .9, .42, .05, 2, .32)
                if a > .7: s.sect(b, 'cbS', m, t, d, a2, .7, .35, 1, .25)
                if B or s.sty in ('war', 'motor') + BIG: s.sect(b, 'vnS', m + 36 + (iv if iv in (0, 7) else third), t, d, a2 * .85, .34, -.4, 2, .35)
            if not hymn:
                for h in range(s.bb * 4):                        # 電子低音：十六分脈衝，濾波逐小節打開
                    ac = any(abs(bt - h * .25) < .01 and a > .85 for bt, _, a in O_); g = 1 if ac else (.62 if h % 2 == 0 else .42)
                    if s.sty in ('stealth', 'ghost', 'frost') and h % 2: continue
                    E.add(pulse_note(m if m >= 33 else m + 12, s.spb * .25 * .9, .25 + .45 * (k / 7) + .2 * ac, 1, 2.6), s.t(i, h * .25), .52 * g, 0, .05)
            for bt, kd in D:
                if kd == 'B':
                    x = int(s.t(i, bt) * SR); w = int(.16 * SR); duck[x:x + w] = np.minimum(duck[x:x + w], .35 + .65 * np.linspace(0, 1, w)[:len(duck[x:x + w])] ** 1.5)
                if k == 7 and bt >= s.bb - 1: continue
                s.drum(b, kd, s.t(i, bt), (.72 if kd == 'B' else .55) * (1 if bt == 0 else .86), .72)
            if k == 7 and s.sty != 'end':
                for h, kd in enumerate('MMHM'): s.drum(b, kd, s.t(i, s.bb - 1 + h * .25), .5 + .13 * h, .75)
        E.d *= duck[:, None]; b.d += E.d; b.w += E.w; return b

    def full(s):
        b = Bus(s.N); P = s.pads(58, 79); D = drums(DRUM[s.bb].get(s.sty, 'B0 M2')); n = len(s.bars); O_ = OST[s.bb][s.sty if s.sty in OST[s.bb] else 'heavy']; acc = [bt for bt, _, a in O_ if a > .85][:4]; hymn = s.sty in ('hymn', 'end')
        for i, (sec, k) in enumerate(s.bars):
            r, q = s.ch(sec, k); m = s.bass(r, 34); v = P[i]; d = s.bb * s.spb; B = sec[0] == 'B'; lift = .82 + .18 * k / 7; w = int(sec[1:] or 0) if len(sec) > 1 else 0
            if hymn or B:                                        # 銅管長和弦，逐漸增強
                s.sect(b, 'tbn', m + 12 if m < 40 else m, s.t(i), d * .97, .62 * lift, .6, .2, 3, .4); s.sect(b, 'tbn', (m + 12 if m < 40 else m) + 7, s.t(i), d * .97, .58 * lift, .42, .3, 2, .4); s.sect(b, 'tuba', m, s.t(i), d * .97, .62 * lift, .6, .1, 2, .35)
                for x in v[:3]: s.sect(b, 'horn', x - (12 if x > 70 else 0), s.t(i), d * .97, .55 * lift, .34, -.3, 2, .5)
            else:                                                # 銅管重音跟著頑固音型的重拍
                for bt in acc:
                    t = s.t(i, bt); s.sect(b, 'tbnS', m + 12 if m < 40 else m, t, .3, .95, .62, .2, 3, .35); s.sect(b, 'tubaS', m, t, .3, .95, .6, .1, 2, .3); s.sect(b, 'tbnS', (m + 12 if m < 40 else m) + 7, t, .3, .9, .4, .3, 2, .35)
                    if bt == 0 or s.sty in ('war', 'chase'):
                        for x in v[:3]: s.sect(b, 'hornS', x - (12 if x > 70 else 0), t, .3, .9, .3, -.3, 2, .45)
            for bt, kd in D:                                     # 戰鼓：比推進層再厚一層
                if k == 7 and bt >= s.bb - 1 and s.sty != 'end': continue
                if s.sty == 'end' and i not in (0, n - 1): continue
                if kd in 'BMX': s.drum(b, kd, s.t(i, bt), 1 if bt == 0 else .85, 1)
            if k == 7 and s.sty != 'end':
                R = 8 if s.sty in ('war', 'chase', 'motor') + BIG else 4
                for h in range(R): s.drum(b, 'BMHM'[h % 4] if h % 2 == 0 or R == 4 else 'M', s.t(i, s.bb - 1 + h / R), .55 + .45 * h / R, .8); s.timp(b, m + 7, s.t(i, s.bb - 1 + h / R), .5 + .5 * h / R, .30)
                s.swell(b, s.t(i + 1), 2 * s.bb * s.spb * .8, .55)
            if k % 2 == 0: s.timp(b, m, s.t(i), .85, .6)
            if s.sty in BIG:
                if k == 0: b.add(subdrop(), s.t(i), .9, 0, .05); s.drum(b, 'G', s.t(i), 1, .8)
                if k == 6: b.add(riser(2 * s.bb * s.spb, i), s.t(i), .20, 0, .35)
                if B:                                            # 大旋律段：合唱鋪滿，低銅管每小節砸一次
                    for j, x in enumerate(v): b.add(choir_note(x, d * .98, .7 + .3 * k / 7, i * 9 + j), s.t(i), 1.25, (j - 1.5) * .25, .6)
                    b.add(choir_note(m + 12 if m + 12 >= 45 else m + 24, d * .98, .9, i * 9 + 7), s.t(i), 1.15, 0, .5)
                    if k % 2 == 0 and k: s.braam(b, r, s.t(i), d * .9, .34)
                elif k % 2 == 1:                                 # 號角段：合唱只喊短句
                    for bt in (0, 1.5, 3):
                        for j, x in enumerate(v[:3]): b.add(choir_note(x, .26, 1, i * 9 + j + int(bt * 4)), s.t(i, bt), .8, (j - 1) * .3, .5)
            if k == 0: s.drum(b, 'C', s.t(i), 1, 1); (s.braam(b, r, s.t(i), d * 1.1, .55 if not hymn else .3) if s.name != 'clear' else None)
            if k == 4: s.drum(b, 'C', s.t(i), .6, .8)
            if s.sty == 'end' and i == n - 1: s.drum(b, 'G', s.t(i), .8, 1); s.drum(b, 'C', s.t(i), 1, .8)
        for si in range(0, n, 8):                                # 主旋律：法國號齊奏＋小提琴八度，後半加小號
            if s.sty == 'end': break
            sec = s.bars[si][0]; w = int(sec[1:]); late = si >= n / 2
            for bt, m, d in s.line(sec):
                t = s.t(si, bt); L = d * s.spb * .97; h = m - 12 if m > 77 else m; short = L < .32
                s.sect(b, 'hornS' if short else 'horn', h, t, L, .88, .78, -.3, 4, .5, .16)
                if not short: s.sect(b, 'hornS', h, t, .3, .9, .3, -.3, 2, .5)
                s.sect(b, 'tbnS' if short else 'tbn', h - 12, t, L, .72, .4, .25, 2, .4)
                s.sect(b, 'vnS' if short else 'vn', m + 12, t, L, .85, .5, -.45, 3, .45); s.sect(b, 'vaS' if short else 'va', m, t, L, .8, .36, .1, 2, .45)
                if late: s.sect(b, 'tptS' if short else 'tpt', m if m > 66 else m + 12, t, L, .75, .42, .2, 2, .5)
        if s.sty == 'end':
            T = {'clear': [(0, 62, 1), (1, 69, 1), (2, 74, 2), (4, 72, 1.5), (5.5, 74, .5), (6, 76, 2), (8, 78, 1), (9, 81, 7)] if False else [(0, 66, 1.5), (1.5, 69, .5), (2, 74, 2), (4, 74, 1.5), (5.5, 77, .5), (6, 74, 2), (8, 76, 1.5), (9.5, 79, .5), (10, 76, 2), (12, 78, 4)],
                 'allclear': [(0, 74, 3), (3, 70, 1), (4, 72, 3), (7, 69, 1), (8, 70, 2), (10, 74, 2), (12, 76, 3), (15, 72, 1), (16, 77, 2), (18, 74, 2), (20, 76, 2), (22, 79, 2), (24, 78, 8)], 'fail': [(0, 69, 3), (3, 65, 1), (4, 62, 4), (8, 67, 2), (10, 65, 2), (12, 62, 4)]}[s.name]
            for bt, m, d in T:
                if s.name == 'fail': s.sect(b, 'vc', m - 12, s.t(0, bt), d * s.spb, .55, .7, .2, 3, .5); s.sect(b, 'horn', m - 12, s.t(0, bt), d * s.spb, .35, .3, -.2, 2, .6)
                else:
                    s.sect(b, 'horn', m if m < 78 else m - 12, s.t(0, bt), d * s.spb * .98, .9, .8, -.3, 4, .5, .16); s.sect(b, 'vn', m + 12, s.t(0, bt), d * s.spb * .98, .85, .55, -.45, 3, .5); s.sect(b, 'tpt', m, s.t(0, bt), d * s.spb * .98, .7, .4, .2, 2, .5)
        return b

HALL = hall(2.6)
def finish(b, n, loop, target, big=False):
    x = b.d + .78 * np.stack([fftconvolve(b.w[:, c], HALL[:, c])[:len(b.d)] for c in range(2)], 1).astype(np.float32)
    if loop: y = x[:n].copy(); y[:len(x) - n] += x[n:]
    else: y = x
    y = np.vstack([y[-SR // 2:], y]) if loop else y; y = filt(y, 'high', 28); y += .5 * filt(y, 'high', 1300, 1) + .9 * filt(y, 'high', 3600, 1); y -= .22 * (filt(y, 'low', 420, 1) - filt(y, 'low', 170, 1)); y = y[SR // 2:] if loop else y
    y *= db(target + 2 - lufs(y)); y = glue(y, -16, 2.2, circ=loop); y *= db(target - lufs(y)); pk = db(-1.5); a = np.abs(y); k = .62 * pk
    return np.where(a > k, np.sign(y) * (k + (pk - k) * np.tanh((a - k) / (pk - k))), y)
def save(y, path, loop, kbps):
    """32 kHz MP3。循環曲前後各多錄 0.12 秒的同一段波形，解碼器多出的延遲就不會在接點留下空隙。"""
    from scipy.signal import resample_poly
    p = int(.12 * SR); y = np.vstack([y[-p:], y, y[:p * 2]]) if loop else y; z = resample_poly(y, 320, 441, axis=0)
    c = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '32000', '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-joint_stereo', '1', path], input=z.astype(np.float32).tobytes(), capture_output=True)
    if c.returncode: raise RuntimeError(c.stderr.decode()[-300:])
def make(a):
    name, root, idx, th, out, wav = a; import time; t0 = time.time(); O = Orch(root, idx); s = Piece(O, json.load(open(th, encoding='utf-8')), name); loop = s.sty != 'end'
    # 循環長度取 32 kHz 的整數取樣，三層與播放端的循環點才對得準
    L = round(s.L * 32000) / 32000; info = {'n': name, 'len': round(L, 6), 'bpm': s.bpm, 'bb': s.bb}
    if s.mixdown:
        g = s.mixdown; X = [f() if v else None for f, v in zip((s.calm, s.drive, s.full), g)]; b = X[0]; b.d *= g[0]; b.w *= g[0]
        for x, v in zip(X[1:], g[1:]):
            if x: b.d += x.d * v; b.w += x.w * v
        y = finish(b, s.n, loop, -17)
        if not loop: e = np.argmax(np.cumsum((y[::-1] ** 2).mean(1)) > 1e-3); y = y[:len(y) - e]; y[-SR:] *= np.linspace(1, 0, SR)[:, None] ** 2; info['len'] = len(y) / SR
        S = {'': y}
    else: S = {k: finish(f(), s.n, True, tg) for k, f, tg in (('-calm', s.calm, -23), ('-drive', s.drive, -19), ('-full', s.full, -17))}
    for k, y in S.items(): save(y, f'{out}/{name}{k}.mp3', loop, {'-calm': 56, '-drive': 72}.get(k, 80)); info['lufs' + k] = round(lufs(y), 1); info['pk' + k] = round(float(np.abs(y).max()), 2)
    if wav:
        from scipy.io import wavfile
        for k, y in S.items(): wavfile.write(f'{wav}/{name}{k}.wav', SR, y.astype(np.float32))
    info['bytes'] = sum(os.path.getsize(f'{out}/{name}{k}.mp3') for k in S); info['sec'] = round(time.time() - t0); return info
if __name__ == '__main__':
    root, idx, th, out = sys.argv[1:5]; W = os.environ.get('WAV'); names = sys.argv[5:] or list(CUES); os.makedirs(out, exist_ok=True)
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(min(4, len(names))) as ex:
        for i in ex.map(make, [(n, root, idx, th, out, W) for n in names]): print(json.dumps(i), flush=True)

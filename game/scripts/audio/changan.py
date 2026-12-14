"""Render the original Chang'an score from VSCO 2 CE (CC0) and modelled instruments.
Usage: python3 changan.py /path/to/VSCO-2-CE [cue ...]   (numpy, scipy, ffmpeg, lame)
The kit lists measured pitches and onset offsets in the 440300901dfe9275fd84e0b7763af1f8443ae62e release.
"""
from functools import lru_cache
from pathlib import Path
import hashlib
import json
import re
import subprocess
import sys
import warnings

import numpy as np
from scipy import signal, ndimage
from scipy.io import wavfile

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'changan-demons' / 'score'
KIT = json.loads((HERE / 'changan-kit.json').read_text())
SR = 44100
TAU = 2*np.pi
PAD = SR//2


def db(d):
    return 10**(d/20)


def window(t, attack, release):
    return np.minimum(t/attack, 1) * np.minimum((t[-1]-t)/release, 1)


def band(x, lo, hi):
    return signal.sosfilt(signal.butter(2, (lo, hi), 'bandpass', fs=SR, output='sos'), x, axis=0)


@lru_cache(maxsize=48)
def read(name):
    path = KIT[name][0]
    local = root / (name + '.wav')
    with warnings.catch_warnings():
        warnings.simplefilter('ignore', wavfile.WavFileWarning)
        rate, data = wavfile.read(local if local.exists() else root / path)
    return rate, data.astype('f').reshape(len(data), -1)[:, :2]


@lru_cache(maxsize=384)
def voice(inst, midi, length, scoop):
    # A gentle slide into the principal note, with the real player's vibrato intact.
    name = min((k for k in KIT if k.startswith(inst+'-')), key=lambda k: abs(KIT[k][1]-midi))
    _, key, start = KIT[name]
    rate, source = read(name)
    t = np.arange(round(length*SR))/SR
    bend = scoop*np.exp(-t*21)
    pos = rate*(start + np.cumsum(2**((midi-key+bend)/12))/SR)
    whole = pos.astype(int)
    h = np.searchsorted(whole, len(source)-1)
    i = whole[:h]
    y = source[i]+(pos[:h]-i)[:, None]*(source[i+1]-source[i])
    attack = min(length*.23, {'flute':.039, 'horn':.071, 'harp':.002}.get(inst, .092))
    out = band(y, 34 if inst in ('cello','bass') else 102, 9200)
    return (out*window(t[:h], attack, min(length*.37, .33))[:, None]).astype('f')


@lru_cache(maxsize=256)
def silk(midi, legato, hard):
    # Pluck point, inharmonicity and coupled strings. Alternate nail and flesh.
    t = np.arange(round((1.48 if legato else .71)*SR))/SR
    f = 440*2**((midi-69)/12)
    cents = (9+hard*6)*np.exp(-t*54) + (legato*29)*np.sin(27*t)*np.minimum(t*3.2,.49)
    phase = np.cumsum(f*2**(cents/1200))*TAU/SR
    x = np.zeros(len(t))
    for k in range(1, min(23, int(14000/f))):
        body = 1+.69*np.exp(-((k*f-970)/346)**2)
        amp = np.sin(k*np.pi*(.147 if hard else .207))*body/k**1.26
        p = k*phase*np.sqrt(1+.000092*k*k)
        x += amp*(np.sin(p)+.22*np.sin(1.0018*p+.25))*np.exp(-t*(2.6+.66*k)/(1+.61*legato))
    return (x*window(t,.0017,.12)).astype('f')


@lru_cache(maxsize=48)
def drum(symbol, alt):
    # Low skin, answering hand drum, rim and paired clappers.
    rng = np.random.default_rng(30+alt)
    f = {'D':57,'d':84,'t':129,'x':560,'k':921,'r':185}[symbol]*(.984+.019*alt)
    woody = f > 300
    t = np.arange(int(SR*(.14 if woody else 1.05)))/SR
    p = TAU*f*(t+.009*(1-np.exp(-t*68)))
    tone = np.sin(p)+.48*np.sin(1.46*p+.4)*np.exp(-11*t)+.34*np.sin(2.18*p)*np.exp(-19*t)
    click = band(rng.normal(size=len(t)), 780 if woody else 230, 6200)
    x = tone*np.exp(-t*(54 if woody else 5+f*.045))+.78*click*np.exp(-t*63)
    return (x*window(t,.0013,.042)).astype('f')


@lru_cache(maxsize=32)
def stroke(label, speed=1):
    rate, x = read(label)
    y = signal.resample_poly(x[:int(4.6*rate)], 441, round(rate*speed/100), axis=0)
    return band(y, 29, 12800)*window(np.arange(len(y))/SR,.001,.28)[:, None]


class Hall:
    def __init__(self, seconds, seed):
        self.n = round(SR*seconds)
        self.dry = np.zeros((self.n+SR*7,2), dtype='f')
        self.send = np.zeros_like(self.dry)
        self.rng = np.random.default_rng(seed)

    def put(self, at, x, dbs, pan=0, depth=.25):
        i = int(at*SR+.5)
        if x.ndim == 1:
            x = x[:,None]
        x = x[:len(self.dry)-i]
        e = np.add.reduceat((x*x).mean(1), np.arange(0,len(x),1764))
        gain = db(dbs+self.rng.uniform(-.62,.62))/max(1.e-8, np.sqrt(e.max()/1764))
        y = x*(gain*np.sqrt([1-pan,1+pan]))
        self.dry[i:i+len(y)] += y
        self.send[i:i+len(y)] += depth*y

    def note(self, at, inst, midi, dur, level, pan=0, depth=.27, bend=0):
        dur = round(max(.12,dur),3)
        start = max(0,at + self.rng.uniform(-.011,.011))
        if inst=='silk':
            self.put(start,silk(midi,dur>.45,self.rng.integers(2)),level,pan,depth)
            self.put(start+.004,voice('harp',midi,min(1.4,dur+.47),.0),level-5,pan*.72,depth)
        else:
            self.put(start,voice(inst,midi,dur,bend),level,pan,depth)

    def hit(self, at, mark, level):
        alt = int(self.rng.integers(3))
        self.put(at,drum(mark,alt),level,self.rng.uniform(-.28,.28) if mark!='D' else 0,.21)
        if mark in 'Ddt':
            name = {'D':'drum-bdrum_mp_1','d':'drum-bdrum_muted_mp_1','t':'mallet-mf'}[mark]
            self.put(max(0,at-.019),stroke(name,[.94,1,1.07][alt]),level-2,.09,.22)

    def bell(self, at, midi, level):
        t = np.arange(4*SR)/SR
        p = TAU*440*2**((midi-69)/12)*t
        y = sum(a*np.sin(r*p)*np.exp(-k*t) for r,a,k in
                [(1,1,1.6),(1.004,.28,1.9),(2.014,.32,2.2),(3.12,.24,3),(4.71,.13,6)])
        self.put(at,y*window(t,.002,.28),level,.31,.49)

    def mix(self, loop, decay):
        t = np.arange(round(decay*SR))/SR
        ir = np.zeros((len(t),2))
        for lo,hi,k in [(85,720,6.6),(650,4600,8.2),(4200,9300,13)]:
            y = band(self.rng.normal(size=ir.shape),lo,hi)
            ir += y*np.exp(-k*t/decay)[:,None]
        ir *= np.clip((t-.031)*48,0,1)[:,None]
        ir /= np.linalg.norm(ir,axis=0)
        for i in range(2):
            for j in range(10):
                ir[int((.029+j*.011+self.rng.uniform(0,.009))*SR),i] += .14*(-.9)**j
        wet = self.send*.57+self.send.mean(1,keepdims=True)*.43
        y = self.dry+signal.oaconvolve(wet,ir.astype('f'),axes=0)[:len(wet)]
        y = band(y,28,16800)
        if loop:
            y[:len(y)-self.n] += y[self.n:]
        y = y[:self.n]
        if not loop:
            y *= window(np.arange(len(y))/SR,.013,1.23)[:,None]
        return y


# Degrees 1..7 start on the local tonic. 8,9,a,b,c are in the upper octave.
# Each phrase is in sixteenths, '-' sustains and '.' rests. Two different
# lines trade places over the middle of each cue and meet in its reprise.
M = [0,2,4,5,7,9,11]
m = [0,2,3,5,7,8,10]
scores = {
    # title, tonic, mode, bpm, ensemble, rhythm, plucked ostinato, A and B
    'title': ('長安夜引',62,m,86,'silk flute violin flute',
      'D... .... ..t. ....','1... 5..8 ..3. 5...',
      '5--7 8--- --a9 8---|7--- 5-4- 3--- ....|4-5- 7--- 87-- 5-4-|3--- 2--- --.. 1-2-|'
      '3--- 5-7- 8--- 9---|a--- --98 7--- 5---|4--5 7-4- 3--- 2---|1--- ---- .... ....',
      'a--- 9-8- 7--- 5--7|8-9- a--- c--- ....|b-a- 8--- --7- 5---|7--- 9-8- 7--- ....|'
      '8--- 5-4- 5--- 3---|4-5- 7--- --87 4---|5--- 2--- 4-32 ....|1--- ---- .... 3-4-'),
    'zhuque': ('朱雀踏歌',62,m,113,'flute silk horn soar',
      'D..t ..x. d.t. .x.t','1.5. 81.5 .35. 8.5.',
      '1--3 45-- 5-7- 85--|3--- .13- 55-- 4-3-|4--5 7-8- 9-87 5---|8--- --.. 57-- 8-9-|'
      'a-9- 8--7 5--- ..34|5-4- 35-- 4--- 1-3-|2--3 45-- 7-5- 4-2-|1--- ---- ..1- 3-4-',
      '8-8- a--- c-a- 89a-|7--- 5-3- 5--7 8---|9--- b-a- 97-- 4-5-|8--- 5--- 3-4- 5---|'
      '4--5 87-- 5-4- 3-4-|5-3- 1--- 3-4- 5-7-|9--8 75-- 4-3- 2---|1--- --.. 1-3- 4-5-'),
    'market': ('百戲燈市',60,M,136,'silk flute silk flute silk',
      'd.x. .tk. d.xk .t..','1..5 .8.3 5..8 .5.3',
      '35.6 5-3- 2.12 3---|1.3. 5.68 6-5- ..3-|2.3. 56-- 5-2- 3.2.|1-3- 5--- 6.5. 3-1-|'
      '2--3 5-6- 9.86 5---|6.5. 3-2- 1-2- 3.5.|2.35 65.3 2--- .23.|1--- ..5. 3-2- 1---',
      '6.8. 9-a- 9-86 5-6-|8-6- 5.35 6--- ..56|9-8- 65-- 23.5 6.8.|6--- 35.6 8-6- 5---|'
      '2-3- 5--6 9-8- 6.5.|3.5. 65-3 2--3 5---|8.65 3--- 5.32 1.2.|3-2- 1--- .... .123'),
    'pingkang': ('簾下狐燈',64,m,85,'silk violin flute silk',
      'd..x ..k. .t..','1..5 8.3. .5..',
      '5--- .43- 4-5-|8--- -75- 3---|4-5- 7--- .87-|5--- 2--- ....|'
      '3--4 5.78 a---|8--- 5--3 1---|2-34 5--4 3-2-|1--- ---- ....',
      'a--- 8-7- 5-8-|7--5 3--- .34-|7--- 9--8 7-5-|8--- ---- 3-5-|'
      '4--- 1-3- 5-7-|8--9 a-98 5---|7--- 4--3 2---|1--- --.. .34-'),
    'qujiang': ('曲水聽蘆',60,M,94,'flute harp sus flute',
      'd... .x.. t...','1.5. 3.8. 5.3.',
      '3--- --56 5-3-|2--- 1-.. 6---|5--3 2-5- --.3|1--- ---- ..12|'
      '3--5 6-8- --65|3--- --21 3---|2--- 5-6- 5-2-|1--- ---- ....',
      '6--- --8- 9-a-|8--- .65- 3---|6--5 3-2- 1-3-|5--- --.. 3-5-|'
      '6--- 9--- 8-6-|5-3- 2--3 5---|6--5 3-2- 3---|1--- ---- ..12'),
    'daming': ('丹鳳鳴關',57,m,116,'horn cello silk horn',
      'D.t. d..D .xt. d.t.','1.1. .51. 8.5. 3.5.',
      '1--- 1-5- 4-35 1---|..1- 3--4 5--- --..|7--7 4-5- 7--- 9---|8--- 5--- 3--- ....|'
      '3-3- 16-- 5--- 3-1-|4--- ..5- 8-7- 5-4-|2--2 5--4 32-- ..5-|1--- ---- .... 1-2-',
      '3--- 5-8- a-98 75--|4--5 7-4- 8--- ..7-|5--- 3-1- 3--- 4-5-|7-7- 9--- 8-7- 5---|'
      '8--5 3-1- 3--- ..4-|5-5- 7--5 4-32 2---|1-3- 54-- 3-2- 4-3-|1--- --.. 5-4- 3-2-'),
    'hanyuan': ('含元凌霄',58,M,99,'soar flute horn violin',
      'D... ..t. d... .t..','1.5. 38.. 5.3. 8...',
      '1--- 3--- 5--6 8---|9--- ---- 8-6- 5---|6--8 a--- --98 6-5-|3--- ---- .... 5-3-|'
      '4--- 6-8- 6--- 5--3|1-2- 3--- 5--- --6-|9--- 8-6- 5--- 3-2-|1--- ---- ---- ....',
      'a--- c--- a--9 8-6-|8--6 4--- --.6 8---|5-6- 8--- a--- 8---|9--- --a9 5--- ....|'
      '6--- 5-3- 6--- 8-6-|4--- 6-9- 8--- 6---|5--6 98-- 6-5- 3-2-|1--- ---- .... 3-5-'),
    'thousand': ('萬騎破曉',62,m,152,'horn trem cello violin soar',
      'D.tt d.D. Dtd. t.Dt','151. 3.51 858. 315.',
      '1--1 5-4- 3--1 5---|4--5 8-7- 5-4- 3---|6--6 8-9- a--- 8-6-|5..5 45-- 3-2- 1---|'
      '8--- 7-58 a-98 5---|7-57 9--- 8--7 5-4-|3--5 4-3- 2-13 2---|1--- ---- 5-4- 3-2-',
      '6-58 a--- 9-8- 6-5-|7--- 97-- 5--7 8---|8-13 5--3 8--- a---|9-87 5-45 6--- 4---|'
      '3--3 5-8- a--9 8-5-|5--- 7-9- b--- 9-7-|8-75 4--3 2-32 5---|1--- ..1. 3-4- 5---'),
    'siege': ('三更烽火',59,m,141,'cello horn silk trem soar',
      'D.dt .Dt. D..d t.tt','1.51 .18. 51.5 .813',
      '1.15 4-31 ..1. 5---|3--1 3-5- 8-75 3-1-|1.15 4-31 ..3. 5-8-|7-7- 45-- 7-8- 9---|'
      '8--5 4-3- 1.13 4-5-|2--2 57-- 5-4- 32--|7-5- 4--5 7-8- 7-5-|1--- ..13 5-4- 3-2-',
      '4--- 8-7- 4--5 7---|a--a 98-- 7-5- 3---|9-9- b-9- 7--5 4-5-|8--- 5--- 1.35 8---|'
      '3--5 8--- a--9 8-5-|7--5 4-2- 5--- 4-2-|1.3. 54-3 1-5- 3-2-|1--- ---- .1.3 45--')
}


# Chord symbols are relative to the D minor / C major reference scores.
# Two symbols separated by > share a bar. Each row follows the tune it
# accompanies, even when the B melody returns in a different section.
changes = {
    'title': (
        'Dm9 F/C Gm9 Dm9 Bbmaj7 F/A Gm7>A7b13 Dm',
        'Bbmaj7 Fmaj7/C F/A Dm7 Gm9 Bbmaj7 Cadd9 A7sus4>A7',
        'Dm9 F/C Bbmaj7 Fmaj7 Gm6 Dm/F Em7b5>A7b13 Dmadd9'),
    'zhuque': (
        'Dm F Cadd9 Dm Bbmaj7 F/A Gm6>A7 Dm',
        'Bbmaj7 F/A Gm6 Dm/F Cadd9 F Am7>A7 Dm',
        'Dm9 F/C Gm9 Dm Bbmaj7 F/A A7sus4>A7 Dm'),
    'market': (
        'C6 Am7 Fmaj7 C/E Am7 Em7 Dm7>G7 C6',
        'Am7 Fadd9 C/E Dm9 Fmaj7 C/G Dm9>G7 C6',
        'Cadd9 G/B Am7 C/G Fadd9 C/E G7sus4>G7 C6'),
    'pingkang': (
        'Dm9 Bbmaj7 Cadd9 Am7 F/A Gm9 A7sus4>A7 Dm',
        'Bbmaj7 F/A Cadd9 Dm9 Gm9 Dm/F Am7>A7 Dmadd9',
        'Dmadd9 F/C Gm7 Am7 Bbmaj7 Dm/A Gm9>A7 Dm'),
    'qujiang': (
        'Cmaj7 Dm9 Fadd9 C/E Am7 Em7 Fadd9>G7 C6',
        'Fmaj7 C/E Dm9 Am7 Fadd9 Em7 Dm7>G Cadd9',
        'C6 G/B Am7 C/G Fmaj7 C/E G7sus4>G7 Cadd9'),
    'daming': (
        'Dm Dm/F Cadd9 Dm Bbmaj7 F/A Am7>A7 Dm',
        'F C/E Dm Am7 Dm/A Cadd9 Gm7>A7 Dm',
        'Dm9 F/A Cadd9 Dm Bbmaj7 F/C A7sus4>A7 Dm'),
    'hanyuan': (
        'Cadd9 G/B Am7 Em7/G Fmaj7 C/E Dm7>G7 C6',
        'Am7 Fadd9 C/G C/E Dm7 Fmaj7 G7sus4>G7 Cadd9',
        'C6 G Am7 Em7 Fadd9 C/G Dm7>G7 Cadd9'),
    'thousand': (
        'Dmadd9 Cadd9>F/C Bbmaj7 Gm7>Dm/A Dm Fmaj7/C Gm7>A7 Dm',
        'Bbmaj7 Cadd9 Dm Gm7 Bbmaj7 Cadd9 Gm7>A7 Dm',
        'Gm9 Am7 Bbmaj7 Cadd9 Dm9 C/E Gm7>A7 Dm/A',
        'Dm Bb C9sus4 Dm/F Bbmaj7 Fmaj7/C Gm7>A7 Dmadd9'),
    'siege': (
        'Dm Dm/F Bbmaj7 Cadd9 Dm Gm6 Cadd9>A7 Dm',
        'Gm7 Bbmaj7 Cadd9 Dm Dm/F C/E A7sus4>A7 Dm',
        'Bbmaj7 F/A Gm7 Cadd9 Dm Bbmaj7 Em7b5>A7 Dm/A',
        'Dm9 F/C Bbmaj7 Cadd9 Dm/F Gm6 A7sus4>A7 Dm'),
}

# Bass, low strings, viola, second and first violins. Spread the third
# and ninth across octaves, retaining common tones through inversions.
parts = {
    'D':      (38, 50, 57, 66, 74),
    'Dm':     (38, 50, 57, 65, 74),
    'Dm/F':   (41, 50, 57, 65, 74),
    'Dm/A':   (33, 50, 57, 65, 74),
    'Dmadd9': (38, 50, 57, 65, 76),
    'Dm7':    (38, 53, 60, 65, 69),
    'Dm9':    (38, 53, 60, 64, 69),
    'Em7':    (40, 52, 59, 67, 74),
    'Em7/G':  (43, 52, 59, 64, 74),
    'Em7b5':  (40, 52, 58, 67, 74),
    'F':      (41, 53, 60, 65, 69),
    'F/A':    (33, 53, 60, 65, 72),
    'F/C':    (36, 53, 57, 65, 72),
    'Fadd9':  (41, 53, 60, 67, 69),
    'Fmaj7':  (41, 53, 60, 64, 69),
    'G':      (31, 50, 59, 67, 74),
    'G/B':    (35, 50, 55, 67, 74),
    'G7sus4': (31, 50, 60, 65, 74),
    'G7':     (31, 50, 59, 65, 74),
    'Gm7':    (31, 50, 58, 65, 74),
    'Gm6':    (31, 50, 58, 64, 74),
    'Gm9':    (31, 50, 58, 65, 69),
    'Am7':    (33, 52, 60, 67, 69),
    'A7sus4': (33, 52, 62, 67, 69),
    'A7':     (33, 52, 61, 67, 69),
    'Bb':     (34, 53, 58, 65, 74),
    'Bbmaj7': (34, 53, 58, 69, 74),
    'C/E':    (40, 48, 55, 67, 72),
    'C/G':    (31, 48, 55, 64, 72),
    'C6':     (36, 48, 55, 64, 69),
    'Cadd9':  (36, 52, 55, 67, 74),
    'C9sus4': (36, 53, 58, 67, 74),
    'Fmaj7/C':(36, 53, 57, 64, 72),
    'A7b13':  (33, 53, 61, 67, 69),
    'Cmaj7':  (36, 52, 59, 67, 72),
}


def progression(key, section, last):
    chart = changes[key]
    if last:
        return chart[-1]
    if section==2:
        if len(chart)>3:
            return chart[2]
        return ' '.join(chart[1].split()[:4]+chart[0].split()[4:])
    return chart[section%2]


def line(text):
    steps = text.replace(' ','')
    for i,sym in enumerate(steps):
        if sym not in '.-':
            length = 1
            while i+length<len(steps) and steps[i+length]=='-':
                length += 1
            yield i, sym, length



def choir(bus, t, midi, length, level, pan):
    # Two distant vowel formants above the string section, no spoken text.
    n = np.arange(round(SR*length))/SR
    y = np.zeros(len(n))
    for _ in range(4):
        f = 440*2**((midi-69+bus.rng.uniform(-.22,.22))/12)
        ph = TAU*f*n+.12*np.sin(TAU*bus.rng.uniform(4,5.7)*n)+bus.rng.uniform(0,TAU)
        for k in range(1, min(16,int(4000/f))):
            tone = sum(g*np.exp(-((k*f-c)/w)**2) for c,w,g in [(720,160,1),(1130,180,.51),(2600,290,.17)])
            y += (tone+.14)*np.sin(k*ph)/np.sqrt(k)
    bus.put(t, y*window(n,.41,.48),level,pan,.61)


def compose(key):
    name, base, mode, bpm, leads, percussion, arp, a, b = scores[key]
    leads = leads.split()
    bars = len(leads)*8
    steps = len(arp.replace(' ',''))
    beat = 15/bpm
    bar = beat*steps
    bus = Hall(bar*bars,742+base+bpm)
    quiet = key in ('title','pingkang','qujiang')
    martial = key in ('daming','siege','thousand')
    grand = key in ('title','hanyuan','siege','daming','thousand')
    for row in changes[key]:
        assert len(row.split())==8 and all(token in parts for token in row.replace('>', ' ').split()), key
    for phrase in (a,b):
        assert len(phrase.split('|'))==8
        assert all(len(x.replace(' ',''))==steps for x in phrase.split('|')), key

    def pitch(n):
        v = int(n,16)-1 if isinstance(n,str) else n-1
        return base+12*(v//7)+mode[v%7]

    for j in range(bars):
        sec, k = divmod(j,8)
        last = j>=bars-8
        strong = last or (sec==1 and key not in ('pingkang','title')) or (k>=4 and not quiet)
        thin = sec==2 and k<4
        gain = (-4.5 if thin else .5 if last else -1.6 if strong else -3) + (.8 if k in (0,4) else 0)
        t = j*bar
        # Change the whole accompaniment together. Sixteenths 8 and 6
        # respectively are the midpoints of the four- and three-beat bars.
        symbols = progression(key,sec,last).split()[k].split('>')
        shift = base-(62 if mode==m else 60)
        span = steps//len(symbols)
        for index, symbol in enumerate(symbols):
            low, tenor, alto, inner, top = (n+shift for n in parts[symbol])
            if low<30:
                low += 12
            length = span*beat
            onset = t+index*length
            swell = gain + (1 if index else 0)
            bus.note(onset,'bass',low,length+.12,-19+swell,0,.15)
            bus.note(onset,'cello',tenor,length+.18,-19+swell,-.27,.24)
            bus.note(onset+.016,'viola',alto,length+.22,-18+swell,.35,.26)
            bus.note(onset+.027,'violin',inner,length+.19,-18.5+swell,-.44,.31)
            bus.note(onset+.043,'soar' if last else 'violin',top,length+.15,
                     (-20 if strong else -22)+swell,.42,.33)
            # A rolled chord at the start of each response. The low pluck
            # leads the beat of the string section, with the ninth ringing last.
            if k%2==0 or index or last:
                for r,n in enumerate((tenor,alto,inner,top)):
                    bus.note(onset+r*(.031 if quiet else .018),'silk' if r==1 else 'harp',
                             n,min(1.42,length),(-20 if quiet else -21)+swell,-.57+.33*r,.31)
            if grand and not thin and (strong or martial or k in (0,2,6)):
                # The paired horns pick up the inner voices on accented bars.
                for n,pan in ((tenor,-.39),(alto,.31)):
                    bus.note(onset,'horn',n,length*.92,-19.5+swell,pan,.33,.09)
                if strong and (last or k>=4):
                    choir(bus,onset,inner,length+.28,-26+swell,.38)
                    choir(bus,onset,alto,length+.31,-25+swell,-.41)
                if martial and (last or k%2==1):
                    for n in (alto,inner):
                        bus.note(onset+length*.75,'horn',n,length*.23,-21+swell,-.15,.24)
            if not thin and (martial or key=='zhuque' or (last and not quiet)):
                pulse = [0,3,6,8,10,13] if martial else [0,6,8,12]
                for q in pulse:
                    if q//span!=index:
                        continue
                    n = alto if q in (6,13) else tenor
                    bus.note(t+beat*q,'cello',n,beat*2.33,-22+gain,-.38,.19)
                    if martial and strong:
                        bus.note(t+beat*q,'viola',inner,beat*1.98,-24+gain,.41,.22)
                if k in (3,6,7) or (last and martial):
                    bus.note(onset,'trem',top,length+.17,-25+gain,.28,.39)
            # Pick notes from this inversion, including its colour tones.
            broken = {'1':tenor,'3':alto,'5':inner,'8':top}
            for q,sym,_ in line(arp):
                if q//span!=index or (thin and q%4!=0) or (q==0 and k%2==0):
                    continue
                n = broken[sym]
                instrument = 'harp' if (key=='qujiang' or (q+j)%3==2) else 'silk'
                vol = -21 if quiet or key=='market' else -25
                bus.note(t+q*beat,instrument,n,beat*3.96,vol+gain,-.48 if j%2 else .42,.33)
        # Bowed call, wind answer, then a widened octave doubling in the final strain.
        phrase = b if sec in (1,3) and not last else a
        if sec==2:
            phrase = b if k<4 else a
        lead = leads[sec]
        for i,sym,length in line(phrase.split('|')[k]):
            n = pitch(sym)
            when = t+i*beat
            dur = (length+.31)*beat
            level = -13+(.9 if length>2 else -.85)+gain*.39
            if lead in ('cello','horn'):
                n -= 12
            slide = -.62 if length>=3 and i>0 and lead in ('flute','sus','violin') else -.08
            bus.note(when,lead,n,dur,level,-.09,.32,slide)
            if length>1 and (last or (strong and grand) or lead in ('horn','trem')):
                octave = n+12 if n<63 else n
                bus.note(when+.015,'violin' if lead!='violin' else 'flute',octave,dur+.056,level-7,.27,.36)
                if grand and last:
                    bus.note(when,'horn',octave-12,dur+.087,level-6,-.28,.32)
            if lead in ('horn','cello','trem') or (last and i%4==0):
                bus.note(when,'silk',pitch(sym),dur,-19,.18,.29)
            if lead=='silk' and length>=4:
                for roll in range(3,2*length-1):
                    bus.note(when+roll*beat/2,'silk',n,.16,-25+roll*.34,.19,.31)
            if length>=3 and (i==0 or i>=8) and (j%2 or key=='qujiang'):
                bus.note(when+.019,'harp',pitch(sym)+12,.84,-24,.29,.38)
        if k in (0,4) and not martial:
            bus.bell(t,top+12,-28 if quiet else -31)
        # Air and bronze mark phrases rather than every downbeat.
        if k==0 and (not quiet or strong):
            bus.put(t,stroke('air-softmall_p',.91),-25 if grand else -29,.24,.48)
        if k==0:
            bus.put(t,stroke('bronze-gong_hit_p' if quiet else 'bronze-gong_hit_mf_3',.91),-27 if quiet else -22,-.2,.44)
        if k==7 or (k==3 and strong):
            whoosh = stroke('air-softmall_p')[:round(bar*.71*SR)][::-1]
            bus.put(t+bar*.29,whoosh*window(np.arange(len(whoosh))/SR,.54,.027)[:,None],-27 if quiet else -23,.28,.4)
        if thin and (not martial or k in (0,2)):
            continue
        for i,mark,_ in line(percussion):
            if martial and k==7 and i>=10:
                continue
            if quiet and not strong and i!=0:
                continue
            level = {'D':-13,'d':-17,'t':-20,'x':-26,'k':-27}[mark]
            accent = (1.3 if martial else .7 if not quiet else -5.5)
            bus.hit(t+beat*i,mark,level+gain+accent)
            if grand and mark=='D':
                bus.put(t+beat*i+.041,stroke('mallet-mf',.79),-14+gain,-.17,.31)
                bus.hit(t+beat*i+.024,'d',-17+gain)
        if strong and k in (1,5,7):
            for r in range(6):
                bus.hit(t+bar-(6-r)*beat*.5,'r' if r%2 else 't',-31+r*1.47+gain)
        if k==7 and not quiet:
            bus.put(t+bar*.5,stroke('drum-bdrum_roll-quietest',1.07)[:round(bar*.5*SR)]*
                    np.linspace(.01,1,round(bar*.5*SR))[:,None],-22,0,.24)
    return bus.mix(True,4.25 if grand or quiet else 2.95)


def ending(win):
    bus = Hall(7.4 if win else 6.6,919)
    # The victory fanfare turns the last D minor into D major. In the
    # defeat cue, A7 instead releases back to the minor tonic.
    chords = ['Dm','F/A','Gm9','D'] if win else ['Dm','Bbmaj7','A7','Dmadd9']
    for j,(mel,symbol) in enumerate(zip([62,69,74,78] if win else [69,65,64,62],chords)):
        t = [0,.47,.87,1.69][j]
        length = [.52,.49,.94,3.95][j]
        low,tenor,alto,inner,top = parts[symbol]
        for inst,n,level,pan in [('bass',low,-18,0),('cello',tenor,-18,-.27),
                                 ('viola',alto,-18,.31),('violin',inner,-19,-.45),
                                 ('soar',top,-20,.42),('horn',mel-12,-17,.12),
                                 ('violin',mel,-16,-.16),('silk',mel,-17,.29)]:
            bus.note(t,inst,n,length,level,pan,.38)
        if j==3:
            for i,n in enumerate((tenor,alto,inner,top,mel+12)):
                bus.note(t+i*(.085 if win else .14),'harp',n,2.9,-18,-.5+i*.23,.45)
            for n,pan in ((alto,-.27),(inner,.37)):
                choir(bus,t,n,4.2,-21 if win else -26,pan)
        if win or j==0:
            bus.hit(t,'D' if j in (0,3) else 'd',-16)
    bus.bell(2,81 if win else 62,-21)
    bus.put(1.58,stroke('bronze-gong_hit_p',1 if win else .82),-20,0,.43)
    return bus.mix(False,4.5)


def loudness(x):
    cmd = ['ffmpeg','-hide_banner','-nostats','-f','f32le','-ar',str(SR),'-ac','2','-i','-',
           '-af','ebur128=peak=true','-f','null','-']
    log = subprocess.run(cmd,input=x.astype('<f').tobytes(),capture_output=True,check=True).stderr.decode()
    summary = log.split('Summary:')[-1]
    return float(re.search(r'I:\s+([-\d.]+) LUFS',summary)[1]), float(re.search(r'Peak:\s+([-\d.]+) dBFS',summary)[1])


def master(x):
    # Stereo-linked, circular peak envelope across the wrap. Leave room for
    # transients in the separate combat effects bus.
    lufs,_ = loudness(x)
    for _ in range(2):
        x *= db(-16-lufs)
        peak = ndimage.maximum_filter1d(abs(x).max(axis=1),2205,mode='wrap')
        ceiling = np.minimum(1,db(-1.95)/np.maximum(1e-6,peak))
        x *= ndimage.uniform_filter1d(ceiling,1821,mode='wrap')[:,None]
        lufs,top = loudness(x)
    print('  LUFS',lufs,'dBTP',top,flush=True)
    return x


def build(keys):
    OUT.mkdir(exist_ok=True)
    manifest = OUT / 'tracks.js'
    prefix = 'export const score = '
    tracks = json.loads(manifest.read_text().removeprefix(prefix).rstrip(';\n')) if manifest.exists() else {}
    for key in keys:
        print('Rendering',key,flush=True)
        loop = key in scores
        signal = master(compose(key) if loop else ending(key=='victory'))
        info = {'file':'./score/'+key+'.mp3','loop':loop}
        if loop:
            info.update(title=scores[key][0],loopStart=.5,loopEnd=round(.5+len(signal)/SR,7))
            signal = np.concatenate((signal[-PAD:],signal,signal[:PAD]))
        else:
            info.update(title='長安無恙' if key=='victory' else '殘月',duration=round(len(signal)/SR,4))
        path = OUT / (key+'.mp3')
        data = np.rint(signal*32767).clip(-32767,32767).astype('<i2')
        subprocess.run(['lame','--silent','-r','--bitwidth','16','-s','44.1','-V','5','-q','0','--noreplaygain','-',str(path)],
                       input=data.tobytes(),check=True)
        info['hash'] = hashlib.sha256(path.read_bytes()).hexdigest()[:10]
        tracks[key] = info
        manifest.write_text(prefix+json.dumps(tracks,ensure_ascii=False,indent=2)+';\n')
    return tracks


if __name__ == '__main__':
    root = Path(sys.argv[1])
    build(sys.argv[2:] or [*scores,'victory','defeat'])

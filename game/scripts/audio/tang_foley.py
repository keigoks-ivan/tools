"""Build the battle sounds of game/changan-demons/foley from recorded sources.

    python3 game/scripts/audio/tang_foley.py <folder with the downloads>

tang-foley.json names every take: source file, where the useful part starts,
how long it runs, filters and layers. All takes go into one mono sprite headed
by a short marker, so the game can correct for the silence an mp3 decoder adds.
Long beds (crowd, hooves, wind, water) become separate loops.
"""
import hashlib, json, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'changan-demons' / 'foley'
RATE = 44100
cache = {}

def load(path):
    if path not in cache:
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', str(RATE), '-'],
                             check=True, capture_output=True).stdout
        cache[path] = np.frombuffer(raw, np.float32).astype(np.float64)
    return cache[path]

def band(x, lo=None, hi=None):
    if lo: x = sosfilt(butter(2, lo, 'high', fs=RATE, output='sos'), x)
    if hi: x = sosfilt(butter(2, hi, 'low', fs=RATE, output='sos'), x)
    return x

def pitch(x, rate):
    if rate == 1: return x
    n = int(round(1000 * rate))
    return resample_poly(x, 1000, n)

def shape(t, folder):
    """One take: cut, find the attack, filter, pitch, layer."""
    if 'layers' in t:
        parts = [(shape(l, folder) * l.get('gain', 1), int(l.get('delay', 0) * RATE)) for l in t['layers']]
        y = np.zeros(max(len(p) + d for p, d in parts))
        for p, d in parts: y[d:d + len(p)] += p
        return y / (np.abs(y).max() + 1e-9)
    x = load(folder / t['file'])
    a = int(t.get('at', 0) * RATE)
    x = x[a:a + int(t.get('window', 12) * RATE)].copy()
    x = band(x, t.get('lo', 28), t.get('hi'))
    env = np.abs(x); peak = env.max() + 1e-9
    if t.get('attack', True):
        first = int(np.argmax(env > peak * t.get('gate', .09)))
        x = x[max(0, first - int(t.get('lead', .004) * RATE)):]
    x = x[:int(t.get('len', 1) * RATE)]
    x = pitch(x, t.get('rate', 1))
    tail = min(len(x), int(t.get('fade', .12) * RATE)); head = min(len(x), int(t.get('rise', .0015) * RATE))
    x[-tail:] *= np.cos(np.linspace(0, np.pi / 2, tail)); x[:head] *= np.linspace(0, 1, head)
    if t.get('drive'): x = np.tanh(x / (np.abs(x).max() + 1e-9) * t['drive'])
    return x / (np.abs(x).max() + 1e-9)

def strength(x):
    """Loudest 120 ms, with the low end weighted down the way ears do."""
    y = band(x, 110); w = int(.12 * RATE)
    p = np.convolve(np.r_[y ** 2, np.zeros(w)], np.ones(w) / w, 'valid')
    return np.sqrt(p.max() + 1e-12)

def write(x, path, bitrate, channels=1):
    raw = path.with_suffix('.f32'); raw.write_bytes(x.astype(np.float32).tobytes())
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(channels), '-ar', str(RATE), '-i', str(raw),
                    '-c:a', 'libmp3lame', '-b:a', bitrate, '-map_metadata', '-1', str(path)], check=True)
    raw.unlink()
    return hashlib.sha256(path.read_bytes()).hexdigest()[:10]

def main():
    folder = Path(sys.argv[1])
    book = json.loads((Path(__file__).parent / 'tang-foley.json').read_text())
    OUT.mkdir(exist_ok=True)
    marker, mark = .05, int(.012 * RATE)
    t = np.arange(mark) / RATE
    head = np.zeros(int(.2 * RATE)); m = int(marker * RATE)
    head[m:m + mark] = .8 * np.sin(2 * np.pi * 2000 * t) * np.hanning(mark)
    chunks, at, sounds = [head], len(head), {}
    for name, entry in book['sounds'].items():
        takes = []
        for take in entry['takes']:
            x = shape(take, folder)
            x *= min(entry.get('level', .12) / strength(x) * take.get('gain', 1), .89)
            takes.append([round(at / RATE - marker, 5), round(len(x) / RATE, 4)])
            gap = np.zeros(int(.05 * RATE)); chunks += [x, gap]; at += len(x) + len(gap)
        sounds[name] = takes
    sprite = np.concatenate(chunks)
    kit = {'file': 'strikes.mp3', 'hash': write(sprite, OUT / 'strikes.mp3', '112k'), 'marker': marker, 'markerLen': .012, 'sounds': sounds, 'beds': {}}
    print(f'sprite {len(sprite) / RATE:.1f}s', {k: len(v) for k, v in sounds.items()})
    for name, b in book['beds'].items():
        y = None
        for layer in b['layers']:
            x = load(folder / layer['file'])[int(layer.get('at', 0) * RATE):]
            n, f = int(b['len'] * RATE), int(b.get('seam', 1.2) * RATE)
            while len(x) < n + f: x = np.concatenate([x[:-f], x[-f:] * np.linspace(1, 0, f) + x[:f] * np.linspace(0, 1, f), x[f:]])
            x = pitch(band(x[:int((n + f) * layer.get('rate', 1)) + 8], layer.get('lo', 40), layer.get('hi')), layer.get('rate', 1))[:n + f]
            w = np.linspace(0, np.pi / 2, f)
            loop = x[:n].copy(); loop[:f] = x[:f] * np.sin(w) + x[n:n + f] * np.cos(w)
            loop *= layer.get('gain', 1) * .1 / (np.sqrt((loop ** 2).mean()) + 1e-9)
            y = loop if y is None else y + loop
        peak = np.abs(y).max(); y *= min(b.get('level', .1) / (np.sqrt((y ** 2).mean()) + 1e-9), .9 / peak)
        pre = int(.25 * RATE); y = np.concatenate([y[-pre:], y, y[:pre]])
        digest = write(y, OUT / f'{name}.mp3', b.get('bitrate', '64k'))
        kit['beds'][name] = {'file': f'{name}.mp3', 'hash': digest, 'loopStart': .25, 'loopEnd': round(.25 + n / RATE, 6), 'gain': b.get('gain', 1)}
        print(name, round(n / RATE, 1), 's')
    (OUT / 'kit.js').write_text('export const kit=' + json.dumps(kit, separators=(',', ':')) + ';\n')

if __name__ == '__main__': main()

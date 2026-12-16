"""Cut licensed recordings into seamless loops for game/changan-demons/score.

    python3 game/scripts/audio/tang_loops.py <folder with the downloads> [piece ...]

The pieces, their sources and credits are listed in tang-score.json. For every
loop the tool searches the recording for two bars that sound alike, aligns them
on the waveform and bakes a short cross-fade into the seam. The file keeps half
a second either side of the loop so lossy encoding cannot be heard at the join.
Needs NumPy, SciPy and FFmpeg.
"""
import hashlib, json, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import fftconvolve

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'changan-demons' / 'score'
RATE = 44100
HOP = 1024

def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()

def features(x):
    mono = x.mean(1)
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(mono, (0, 4096)), 4096)[::HOP]
    mag = np.abs(np.fft.rfft(frames * np.hanning(4096), axis=1))
    freq = np.fft.rfftfreq(4096, 1 / RATE)
    edges = np.geomspace(45, 14000, 33)
    bands = np.stack([np.log1p(60 * mag[:, (freq >= a) & (freq < b)].mean(1)) for a, b in zip(edges, edges[1:])
                      if ((freq >= a) & (freq < b)).any()], 1)
    keep = (freq > 100) & (freq < 4200)
    pitch = (np.round(12 * np.log2(freq[keep] / 440)) % 12).astype(int)
    chroma = np.stack([mag[:, keep][:, pitch == p].sum(1) for p in range(12)], 1)
    chroma /= np.linalg.norm(chroma, axis=1, keepdims=True) + 1e-9
    flux = np.maximum(0, np.diff(bands, axis=0, prepend=bands[:1])).mean(1)
    def norm(m): return (m - m.mean(0)) / (m.std(0) + 1e-6)
    power = np.sqrt((frames ** 2).mean(1) + 1e-12)
    return np.hstack([norm(bands) / np.sqrt(bands.shape[1]), 1.7 * norm(chroma) / np.sqrt(12), .9 * norm(flux[:, None])]), power

def best_loop(x, shortest, longest, after=0, before=None, drive=.6):
    f, power = features(x)
    per = RATE / HOP
    limit = min(len(f), int((before or 1e9) * per))
    loud = 20 * np.log10(power + 1e-9)
    loud = (loud - np.median(loud)) / 6
    total = np.cumsum(np.r_[0, loud])
    span = int(7 * per)
    best = (1e9, 0, 0)
    for lag in range(int(shortest * per), min(int(longest * per), limit - span)):
        d = ((f[:limit - lag] - f[lag:limit]) ** 2).sum(1)
        c = np.cumsum(np.r_[0, d])
        if len(c) <= span: continue
        windowed = (c[span:] - c[:-span]) / span         # the seam sits mid-window
        mids = np.arange(len(windowed)) + span // 2
        ok = mids >= after * per
        if not ok.any(): continue
        energy = (total[mids + lag] - total[mids]) / lag
        score = np.where(ok, windowed - drive * energy, 1e9)
        i = int(score.argmin())
        if score[i] < best[0]: best = (float(score[i]), int(mids[i]), int(mids[i] + lag), float(windowed[i]))
    _, a, b, distance = best
    # Frame accuracy is 23 ms. Slide the end until the waveforms agree.
    a, b = a * HOP, b * HOP
    mono = x.mean(1); reach = int(.06 * RATE); w = int(.5 * RATE)
    ref = mono[a - w // 2:a + w // 2]; hay = mono[b - w // 2 - reach:b + w // 2 + reach]
    if len(ref) == w and len(hay) == w + 2 * reach:
        corr = fftconvolve(hay, ref[::-1], mode='valid')
        energy = np.sqrt(np.convolve(hay ** 2, np.ones(w), 'valid') * (ref ** 2).sum()) + 1e-9
        b += int((corr / energy).argmax()) - reach
        match = float((corr / energy).max())
    else: match = 0
    return a, b, distance, match

def loudness(path):
    out = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr.split('Summary:')[-1]
    pick = lambda key: float(out.split(key)[1].split()[0])
    return pick('I:'), pick('Peak:')

def encode(x, path, target, bitrate):
    raw = path.with_suffix('.f32')
    def run(gain, limit=True):
        x2 = (x * 10 ** (gain / 20)).astype(np.float32); raw.write_bytes(x2.tobytes())
        chain = 'alimiter=limit=0.84:attack=4:release=80:level=false' if limit else 'anull'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-i', str(raw), '-af', chain,
                        '-c:a', 'libmp3lame', '-b:a', bitrate, '-map_metadata', '-1', str(path)], check=True)
    run(0); level, _ = loudness(path); run(target - level); raw.unlink()
    return loudness(path)

def main():
    source = Path(sys.argv[1]); only = set(sys.argv[2:])
    book = json.loads((Path(__file__).parent / 'tang-score.json').read_text())
    listing = OUT / 'tracks.js'; text = listing.read_text()
    sheet = json.loads(text[text.index('{'):text.rindex('}') + 1])
    for name, piece in book.items():
        if only and name not in only: continue
        x = decode(source / piece['source'])
        target, bitrate = piece.get('lufs', -16), piece.get('bitrate', '128k')
        path = OUT / f'{name}.mp3'
        if piece.get('cut'):
            a, b = (int(t * RATE) for t in piece['cut'])
            y = x[a:b].copy()
            fin, fout = int(piece.get('fadeIn', .01) * RATE), int(piece.get('fadeOut', 1.2) * RATE)
            y[:fin] *= np.linspace(0, 1, fin)[:, None]; y[-fout:] *= np.linspace(1, 0, fout)[:, None] ** 1.6
            entry = {'loop': False, 'duration': round(len(y) / RATE, 3)}
            note = ''
        else:
            if piece.get('loop'):                      # chosen by ear between two phrase openings
                a, b = (int(t * RATE) for t in piece['loop']); pre = int(.5 * RATE)
                if piece.get('breath'):                # let the phrase ring out before starting over
                    tail, lap = int(2.2 * RATE), int(1.15 * RATE)
                    body = np.vstack([x[a:b + tail - lap]]).copy()
                    body[-tail:] *= np.cos(np.linspace(0, np.pi / 2, tail))[:, None] ** 1.5
                    head = x[a:a + lap].copy(); head[:130] *= np.linspace(0, 1, 130)[:, None]
                    ring = body[-lap:].copy(); body = body[:-lap]; body[:lap] = head + ring
                else:
                    body = x[a:b].copy(); fade = int(.02 * RATE)
                    body[:fade] = body[:fade] * np.linspace(0, 1, fade)[:, None] + x[b:b + fade] * np.linspace(1, 0, fade)[:, None]
                y = np.vstack([body[-pre:], body, body[:pre]])
                level = encode(y, path, target, bitrate)
                sheet[name] = {'file': f'./score/{name}.mp3', 'loop': True, 'loopStart': .5, 'loopEnd': round(.5 + len(body) / RATE, 7),
                               'hash': hashlib.sha256(path.read_bytes()).hexdigest()[:10]}
                print(f'{name:10} {len(y) / RATE:6.1f}s {path.stat().st_size / 1e6:.2f}MB LUFS {level[0]:.1f} peak {level[1]:.1f}', flush=True)
                continue
            a, b, distance, match = best_loop(x, *piece.get('length', [60, 115]), after=piece.get('after', 4),
                                              before=piece.get('before'), drive=piece.get('drive', .6))
            # Passages that do not line up note for note get a longer, equal-power fade.
            pre, fade = int(.5 * RATE), int(piece.get('seam', .09 if match > .5 else .7) * RATE)
            body = x[a:b].copy()
            w = np.linspace(0, 1, fade)[:, None]
            body[-fade:] = body[-fade:] * np.sqrt(1 - w) + x[a - fade:a] * np.sqrt(w) if match < .5 else body[-fade:] * (1 - w) + x[a - fade:a] * w
            y = np.vstack([body[-pre:], body, body[:pre]])
            entry = {'loop': True, 'loopStart': .5, 'loopEnd': round(.5 + (b - a) / RATE, 7)}
            note = f'{a / RATE:.1f}-{b / RATE:.1f}s spectral distance {distance:.2f} waveform match {match:.2f}'
        level = encode(y, path, target, bitrate)
        sheet[name] = {'file': f'./score/{name}.mp3', **entry, 'hash': hashlib.sha256(path.read_bytes()).hexdigest()[:10]}
        print(f'{name:10} {len(y) / RATE:6.1f}s {path.stat().st_size / 1e6:.2f}MB LUFS {level[0]:.1f} peak {level[1]:.1f} {note}', flush=True)
    # The lord of each field has his own piece, entered when he takes the stage.
    lords = {**{k: 'lord' for k in ('market', 'zhuque', 'pingkang', 'qujiang', 'daming', 'liangzhou')}, **{k: 'throne' for k in ('hanyuan', 'luoyang', 'taiyuan', 'dunhuang')}}
    tracks = {k: {**{q: v for q, v in sheet[k].items() if q != 'boss'}, 'title': book[k]['title'] if k in book else sheet[k]['title'], **({'boss': lords[k]} if k in lords else {}),
                  **({q: book[k][q] for q in ('work', 'by', 'page', 'licence')} if k in book else {})} for k in sheet}
    listing.write_text('export const score = ' + json.dumps(tracks, ensure_ascii=False, indent=2) + ';\n')

if __name__ == '__main__': main()

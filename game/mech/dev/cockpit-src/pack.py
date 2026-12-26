# pack.py 來源資料夾：把 Blender 匯出的座艙模型壓小後放進 assets/（頂點量化 KHR_mesh_quantization、貼圖重編碼）
import io, json, os, struct, sys
import numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets')
Q = {'col': 78, 'nor': 76, 'orm': 50}
TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def pack(name):
    d = open(os.path.join(sys.argv[1], name + '.glb'), 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); bin_ = d[28 + n:]
    blob = bytearray(); views, acc = [], []
    def view(b, target=None, stride=None):
        while len(blob) % 4: blob.append(0)
        v = {'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b)}
        if target: v['target'] = target
        if stride: v['byteStride'] = stride
        blob.extend(b); views.append(v); return len(views) - 1
    def read(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.frombuffer(bin_, TYPES[a['componentType']], a['count'] * NC[a['type']], o).reshape(a['count'], -1)
    def put(arr, ct, ty, norm=False, target=34962, ext=False):
        a = {'bufferView': view(arr.tobytes(), target, arr.strides[0] if target == 34962 else None), 'componentType': ct, 'count': len(arr), 'type': ty}
        if norm: a['normalized'] = True
        if ext: a['min'], a['max'] = arr[:, :3].min(0).tolist(), arr[:, :3].max(0).tolist()
        acc.append(a); return len(acc) - 1
    pad = lambda a: np.concatenate([a, np.zeros((len(a), 4 - a.shape[1]), a.dtype)], 1)
    for node in j['nodes']:
        if 'mesh' not in node: continue
        assert not any(k in node for k in ('translation', 'rotation', 'scale', 'matrix')), node['name']
        prims = j['meshes'][node['mesh']]['primitives']; P = [read(p['attributes']['POSITION']) for p in prims]
        lo, hi = np.min([p.min(0) for p in P], 0), np.max([p.max(0) for p in P], 0); c = (lo + hi) / 2; s = float((hi - lo).max() / 2) / 32767
        node['translation'], node['scale'] = c.tolist(), [s] * 3
        for p, pos in zip(prims, P):
            A = p['attributes']; new = {'POSITION': put(pad(np.round((pos - c) / s).astype(np.int16)), 5122, 'VEC3', ext=True)}
            nr = read(A['NORMAL']); new['NORMAL'] = put(pad(np.round(nr * 127).astype(np.int8)), 5120, 'VEC3', True)
            if 'TEXCOORD_0' in A: new['TEXCOORD_0'] = put(np.round(np.clip(read(A['TEXCOORD_0']), 0, 1) * 65535).astype(np.uint16), 5123, 'VEC2', True)
            if 'COLOR_0' in A: k = read(A['COLOR_0']); new['COLOR_0'] = put((k / (65535 if k.dtype == np.uint16 else 255) * 255).round().astype(np.uint8), 5121, 'VEC4', True)
            ix = read(p['indices']); p['indices'] = put(ix.astype(np.uint16 if ix.max() < 65535 else np.uint32), 5123 if ix.max() < 65535 else 5125, 'SCALAR', target=34963); p['attributes'] = new
    for im in j.get('images', []):
        v = j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); b = io.BytesIO(); Image.open(io.BytesIO(bin_[o:o + v['byteLength']])).convert('RGB').save(b, 'WEBP', quality=Q[im['name'][:3]], method=6); im['bufferView'] = view(b.getvalue())
    while len(blob) % 4: blob.append(0)
    j.update(accessors=acc, bufferViews=views, buffers=[{'byteLength': len(blob)}])
    for k in ('extensionsUsed', 'extensionsRequired'): j[k] = sorted(set(j.get(k, [])) | {'KHR_mesh_quantization'})
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(blob)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob)
    open(os.path.join(OUT, 'cockpit-' + name + '.glb'), 'wb').write(out); print(name, len(d) // 1024, '->', len(out) // 1024, 'KB'); return len(out)
print('total', sum(map(pack, ('cabin', 'hands', 'frame'))) // 1024, 'KB')

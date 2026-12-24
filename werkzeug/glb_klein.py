# Verkleinert .glb-Dateien fürs Netz: Punkte auf 1 mm gerundet, Normalen 8 Bit, Texturkoordinaten 16 Bit. Der Server packt sie zusätzlich (gzip).
#   python3 werkzeug/glb_klein.py datei.glb ...
import json, struct, sys, numpy as np
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)
def klein(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bin_ = b[28 + n:]
    if 'KHR_mesh_quantization' in j.get('extensionsRequired', []): return len(b), len(b)
    role = {}
    for m in j['meshes']:
        for p in m['primitives']:
            for k, a in p['attributes'].items(): role[a] = k
    out, views = bytearray(), []
    def put(raw, **k):
        while len(out) % 4: out.append(0)
        views.append(dict(buffer=0, byteOffset=len(out), byteLength=len(raw), **k)); out.extend(raw); return len(views) - 1
    for i, a in enumerate(j['accessors']):
        v = j['bufferViews'][a['bufferView']]; c = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); assert v.get('byteStride') in (None, c * np.dtype(CT[a['componentType']]).itemsize)
        d = np.frombuffer(bin_, CT[a['componentType']], a['count'] * c, o).reshape(-1, c); r = role.get(i); a.pop('byteOffset', None)
        if r == 'POSITION': d = (np.round(d * 1024) / 1024).astype(np.float32); a['min'], a['max'] = d.min(0).tolist(), d.max(0).tolist(); a['bufferView'] = put(d.tobytes(), target=34962)
        elif r == 'NORMAL': q = np.zeros((len(d), 4), np.int8); q[:, :3] = np.round(d * 127); a.update(componentType=5120, normalized=True, bufferView=put(q.tobytes(), target=34962, byteStride=4)); a.pop('min', 0); a.pop('max', 0)
        elif r and r.startswith('TEXCOORD') and d.min() >= 0 and d.max() <= 1: a.update(componentType=5123, normalized=True, bufferView=put(np.round(d * 65535).astype(np.uint16).tobytes(), target=34962)); a.pop('min', 0); a.pop('max', 0)
        elif r is None: d = d.astype(np.uint16) if d.max() < 65535 and a['componentType'] == 5125 else d; a['componentType'] = {np.dtype(np.uint16): 5123, np.dtype(np.uint32): 5125, np.dtype(np.uint8): 5121}[d.dtype]; a['bufferView'] = put(d.tobytes(), target=34963)
        else: a['bufferView'] = put(d.tobytes(), target=34962)
    for im in j.get('images', []): v = j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); im['bufferView'] = put(bin_[o:o + v['byteLength']])
    j['bufferViews'] = views; j['buffers'] = [dict(byteLength=len(out))]
    for k in ('extensionsUsed', 'extensionsRequired'): j[k] = sorted(set(j.get(k, [])) | {'KHR_mesh_quantization'})
    while len(out) % 4: out.append(0)
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(out)) + struct.pack('<I4s', len(t), b'JSON') + t + struct.pack('<I4s', len(out), b'BIN\0') + out); return len(b), 28 + len(t) + len(out)
if __name__ == '__main__':
    for f in sys.argv[1:]: print(f.split('/')[-1], '%d -> %d KB' % tuple(x // 1000 for x in klein(f)))

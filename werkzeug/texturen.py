# Erzeugt alle Oberflächen-Texturen des Spiels selbst (keine fremden Bilder, keine Lizenzfragen). Alle kachelbar.
#   python3 werkzeug/texturen.py [name ...]      ->  public/assets/tex/*.webp   (_c = Farbe, _n = Normalen)
import numpy as np, cv2, math, sys, os, cairocffi as cairo
from scipy.spatial import cKDTree
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), '../public/assets/tex/'); R = np.random.default_rng(7)

def noise(n, beta=1.0, lo=1, hi=None, seed=0):          # periodisches Rauschen über den Frequenzraum, Werte ~0..1
    r = np.random.default_rng(seed); f = np.fft.fft2(r.normal(size=(n, n))); k = np.hypot(*np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n))
    a = np.where((k >= lo) & (k <= (hi or n)), 1 / np.maximum(k, 1) ** beta, 0); x = np.fft.ifft2(f * a).real
    x = (x - x.mean()) / x.std(); return np.clip(x * 0.2 + 0.5, 0, 1)
def normal(h, s):                                        # Höhenbild -> Normalen (OpenGL-Richtung)
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    n = np.dstack([-dx, dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return n * 0.5 + 0.5
def save(name, a, q=84):
    a = np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8); Image.fromarray(a).save(OUT + name + '.webp', quality=q, method=6)
def col(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
def mix(a, b, t): t = np.asarray(t)[..., None]; return a * (1 - t) + b * t
def blur(x, s): k = int(s * 3) * 2 + 1; p = k; y = np.pad(x, [(p, p), (p, p)] + [(0, 0)] * (x.ndim - 2), 'wrap'); return cv2.GaussianBlur(y.astype(np.float32), (k, k), s)[p:-p, p:-p]
def voro(n, m, seed):
    p = np.random.default_rng(seed).random((m, 2)) * n; t = cKDTree(p, boxsize=n); y, x = np.mgrid[0:n, 0:n]
    d, i = t.query(np.c_[x.ravel(), y.ravel()], k=2); return d[:, 0].reshape(n, n), d[:, 1].reshape(n, n), i[:, 0].reshape(n, n)

def asphalt():
    n = 1024; d1, d2, i = voro(n, 26000, 1); st = np.clip((d2 - d1) / 3, 0, 1); val = np.random.default_rng(2).random(26000)[i]
    h = st * (0.4 + 0.6 * val) + noise(n, 0.4, 60, seed=3) * 0.3
    c = np.repeat((0.375 + 0.095 * (val - 0.5) * st + 0.05 * (noise(n, 1.2, 2, 40, 4) - 0.5) - 0.05 * (1 - st))[..., None], 3, 2) * np.array([1.0, 1.0, 1.035])
    c += ((val > 0.965) * st * 0.12)[..., None] * np.array([1, .97, .9])                       # helle Splittkörner
    w = noise(n, 1.6, 2, 60, 9); w2 = noise(n, 1.6, 2, 60, 10); crack = np.exp(-(np.abs(w - 0.5) / 0.0035) ** 2) * (w2 > 0.62); crack = blur(crack, 0.7)
    c *= (1 - 0.45 * crack)[..., None]; h -= crack * 0.9
    save('asphalt_c', c); save('asphalt_n', normal(blur(h, 0.6), 0.9), 80)

def bricks(n, nx, ny, joint, seed, bond=0.5, rnd=0.0):   # Läuferverband: Kachel-Koordinaten, Nummer je Stein, Fugenabstand
    y, x = np.mgrid[0:n, 0:n].astype(np.float32); wob = (noise(n, 1, 4, 80, seed) - 0.5) * 3; wob2 = (noise(n, 1, 4, 80, seed + 1) - 0.5) * 3
    bh = n / ny; bw = n / nx; row = np.floor(((y + wob) % n) / bh); xx = (x + wob2 + (row % 2) * bw * bond) % n; cx = np.floor(xx / bw)
    fy = (y + wob) % bh; fx = xx % bw; e = np.minimum(np.minimum(fx, bw - fx), np.minimum(fy, bh - fy)); ident = (row * nx + cx).astype(int) % (nx * ny)
    return np.clip((e - joint / 2) / 3.0, 0, 1), ident

def pflaster():
    n = 1024; m, i = bricks(n, 10, 20, 5, 20); r = np.random.default_rng(5); k = r.random(200)[i]; t = r.random(200)[i]
    c = mix(col('#8f6257'), col('#a87a69'), k); c = mix(c, col('#7e6a66'), (t > 0.72) * 0.8); c = mix(c, col('#b39282'), (t < 0.12) * 0.7)
    g = noise(n, 0.5, 40, seed=21); c = c * (0.82 + 0.36 * g)[..., None] * (0.9 + 0.2 * noise(n, 1.5, 1, 12, 22))[..., None]
    c = mix(col('#5e5852') * np.ones((n, n, 3)) * (0.8 + 0.4 * g)[..., None], c, m); h = m * (0.85 + 0.15 * k) + g * 0.12
    save('pflaster_c', c); save('pflaster_n', normal(blur(h, 1.0), 3.0), 80)

def klinker():
    n = 1024; m, i = bricks(n, 8, 26, 9, 30); r = np.random.default_rng(6); k = r.random(208)[i]; t = r.random(208)[i]; g = noise(n, 0.6, 30, seed=31)
    v = 0.70 + 0.24 * k - 0.22 * (t > 0.86) + 0.22 * (g - 0.5); c = v[..., None] * (np.array([1, .97, .95]) + (t - 0.5)[..., None] * np.array([.06, -.02, -.05]))
    c = mix(np.ones((n, n, 3)) * 0.80 * (0.85 + 0.3 * g)[..., None], c, m); h = m + g * 0.25
    save('klinker_c', c); save('klinker_n', normal(blur(h, 1.0), 2.6), 80)

def putz():
    n = 512; g = noise(n, 0.45, 20, seed=40); b = noise(n, 1.6, 1, 14, 41); c = np.repeat((0.90 + 0.10 * (g - 0.5) + 0.05 * (b - 0.5))[..., None], 3, 2)
    save('putz_c', c); save('putz_n', normal(blur(g, 0.8), 2.2), 80)

def dach():                                              # Dachpfannen: 8 x 6 Stück je Kachel, S-Welle, untere Kante überlappt
    n = 1024; nx, ny = 8, 6; y, x = np.mgrid[0:n, 0:n] / n; u = x * nx; v = y * ny; row = np.floor(v); fu = u % 1; fv = v % 1
    wave = 0.5 + 0.5 * np.cos((fu - 0.32) * 2 * np.pi); wave = np.where(fu > 0.86, wave * 0.5, wave); h = wave * 0.55 + fv * 0.62
    ident = (row * nx + np.floor(u)).astype(int); r = np.random.default_rng(8); k = r.random(nx * ny)[ident]; g = noise(n, 0.7, 20, seed=50); b = noise(n, 1.6, 1, 16, 51)
    shade = 0.62 + 0.30 * wave; shade *= 1 - 0.5 * np.exp(-((1 - fv) / 0.03) ** 2) - 0.42 * np.exp(-(fv / 0.08) ** 2) - 0.35 * np.exp(-(((fu - 0.86)) / 0.02) ** 2)
    c = (shade * (0.86 + 0.22 * k) * (0.86 + 0.28 * g) * (0.88 + 0.24 * b))[..., None] * np.array([1, .985, .97])
    save('dach_c', np.clip(c * 1.12, 0, 1)); save('dach_n', normal(blur(h + g * 0.05, 1.4), 7), 82)

def leaf_path(g, s, kind):                               # Blatt, Stiel bei (0,0), Spitze nach oben (−y), Länge s
    g.new_path()
    if kind == 'platane':
        P = [(0, 0), (.16, -.10), (.46, -.12), (.34, -.30), (.60, -.52), (.30, -.52), (.20, -.72), (0, -1)]
        g.move_to(0, 0)
        for x, y in P[1:]: g.line_to(x * s, y * s)
        for x, y in P[-2:0:-1]: g.line_to(-x * s, y * s)
    else:
        g.move_to(0, 0); g.curve_to(.42 * s, -.25 * s, .36 * s, -.75 * s, 0, -s); g.curve_to(-.36 * s, -.75 * s, -.42 * s, -.25 * s, 0, 0)
    g.close_path()
def draw_leaf(g, x, y, ang, s, c, kind, sq=1.0):
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(sq, 1); leaf_path(g, s, kind)
    gr = cairo.LinearGradient(-s * .5, 0, s * .5, -s * .3); gr.add_color_stop_rgb(0, *np.clip(c * 0.86, 0, 1)); gr.add_color_stop_rgb(.5, *np.clip(c, 0, 1)); gr.add_color_stop_rgb(.51, *np.clip(c * 1.13, 0, 1)); gr.add_color_stop_rgb(1, *np.clip(c * 1.02, 0, 1))
    g.set_source(gr); g.fill(); g.set_line_width(max(.7, s * .025)); g.set_source_rgba(*np.clip(c * 1.35, 0, 1), .6); g.move_to(0, 0); g.line_to(0, -s * .92)
    for q in (.3, .5): g.move_to(0, -s * q * .7); g.line_to(s * .3, -s * (q * .7 + .22)); g.move_to(0, -s * q * .7); g.line_to(-s * .3, -s * (q * .7 + .22))
    g.stroke(); g.restore()
def surf(n, m=None): sf = cairo.ImageSurface(cairo.FORMAT_ARGB32, n, m or n); return sf, cairo.Context(sf)
def arr(sf):
    a = np.ndarray((sf.get_height(), sf.get_width(), 4), np.uint8, sf.get_data()).astype(np.float32) / 255; a = a[..., [2, 1, 0, 3]].copy(); a[..., :3] /= np.maximum(a[..., 3:], 1e-3); return a

def laub():                                              # 2 x 2 Zweigbüschel mit Durchsicht: Platane, Laubbaum, Busch, Blütenbusch
    N = 1024; sf, g = surf(N); r = np.random.default_rng(11); H = N // 2
    for q, (kind, cols, cnt, size) in enumerate([('platane', ['#557a2e', '#6b8f37', '#7f9f42', '#466a28'], 105, 92), ('oval', ['#47742b', '#5c8a33', '#739f3e', '#3b6325'], 190, 62), ('oval', ['#3a6127', '#4b762e', '#5d8a38', '#2f5220'], 210, 54), ('oval', ['#41692b', '#527d33', '#638e3b', '#365a25'], 200, 52)]):
        ox, oy = (q % 2) * H, (q // 2) * H; g.save(); g.rectangle(ox, oy, H, H); g.clip()
        for j in range(cnt):
            f = j / cnt; rad = (1 - f * 0.45) * (H * 0.40) * math.sqrt(r.random()); a = r.random() * 6.283; x = ox + H / 2 + math.cos(a) * rad; y = oy + H / 2 + math.sin(a) * rad
            c = col(cols[r.integers(4)]) * (0.50 + 0.62 * f) * (0.92 + .16 * r.random()); s = size * (.7 + .5 * r.random()); da = a + math.pi / 2 + r.normal() * (.5 + 2.2 * f)
            draw_leaf(g, x, y, da, min(s, H * .46 - rad if H * .46 - rad > 30 else s * .5), c, kind, .7 + .3 * r.random())
        if q == 3:
            for j in range(15):                           # Hortensien-Bälle
                a = r.random() * 6.283; rad = H * .33 * math.sqrt(r.random()); X, Y = ox + H / 2 + math.cos(a) * rad, oy + H / 2 + math.sin(a) * rad; b = col(['#d9679c', '#e889b4', '#c9558c', '#eab0cc'][r.integers(4)])
                for k in range(60):
                    a2 = r.random() * 6.283; r2 = 30 * math.sqrt(r.random()); px, py = X + math.cos(a2) * r2, Y + math.sin(a2) * r2; cc = np.clip(b * (.78 + .4 * r.random() - .25 * (py - Y) / 30), 0, 1)
                    for p in range(4): g.arc(px + math.cos(p * 1.57 + k) * 3, py + math.sin(p * 1.57 + k) * 3, 3.1, 0, 7); g.set_source_rgb(*cc); g.fill()
        g.restore()
    a = arr(sf); rgb = a[..., :3] * (a[..., 3:] > .5); al = (a[..., 3] > .5).astype(np.float32)     # Farbe in die Durchsicht hineinziehen (keine schwarzen Ränder)
    acc = rgb.copy(); w = al.copy()
    for s in (2, 5, 12, 30, 60): b = cv2.GaussianBlur(rgb, (0, 0), s); bw = cv2.GaussianBlur(al, (0, 0), s); fill = b / np.maximum(bw, 1e-4)[..., None]; use = (w < .5) & (bw > .02); acc[use] = fill[use]; w[use] = 1
    acc[w < .5] = col('#4c7526'); Image.fromarray((np.dstack([acc, np.maximum(a[..., 3], .16)]) * 255).clip(0, 255).astype(np.uint8)).save(OUT + 'laub.webp', quality=86, method=6, exact=True, alpha_quality=90)

def hecke():
    n = 512; sf, g = surf(n); g.set_source_rgb(*col('#20391a')); g.paint(); r = np.random.default_rng(12); cols = ['#3f6a2a', '#4f7d31', '#61903a', '#345a24']
    for j in range(3000):
        f = j / 3000; c = col(cols[r.integers(4)]) * (.55 + .6 * f); x, y, a, s = r.random() * n, r.random() * n, r.random() * 6.283, 20 + 12 * r.random()
        for dx in (-n, 0, n):
            for dy in (-n, 0, n):
                if -40 < x + dx < n + 40 and -40 < y + dy < n + 40: draw_leaf(g, x + dx, y + dy, a, s, c, 'oval', .8)
    c = arr(sf)[..., :3]; save('hecke_c', c); save('hecke_n', normal(blur(c.mean(2), 1), 5), 80)

def gras():
    n = 1024; sf, g = surf(n); g.set_source_rgb(*col('#476b2b')); g.paint(); r = np.random.default_rng(13); g.set_line_cap(cairo.LINE_CAP_ROUND); cl = noise(n, 1.4, 1, 20, 60); cols = [col(x) for x in ('#5d8a33', '#6f9d3c', '#82ad48', '#4e7a2d', '#93b45a')]
    for j in range(60000):
        x, y = r.random() * n, r.random() * n; f = j / 60000; c = np.clip(cols[r.integers(5)] * (.62 + .45 * f) * (.75 + .5 * cl[int(y), int(x)]), 0, 1); a = r.normal() * 1.1; l = 9 + 9 * r.random(); g.set_source_rgb(*c); g.set_line_width(1.5)
        for dx in (0, -n if x > n / 2 else n):
            for dy in (0, -n if y > n / 2 else n):
                if -20 < x + dx < n + 20 and -20 < y + dy < n + 20: g.move_to(x + dx, y + dy); g.line_to(x + dx + math.sin(a) * l, y + dy - math.cos(a) * l); g.stroke()
    save('gras_c', arr(sf)[..., :3], 80)

def rinde():
    n = 512; a = noise(n, 1.3, 2, 40, 70); i = np.digitize(a, [.40, .52, .62]); pal = np.array([col('#6b5d49'), col('#8b7c62'), col('#a99c80'), col('#c4b99c')]); c = pal[i]; g = noise(n, .8, 10, seed=71)   # Platane: abblätternde Rinde
    c = blur(c, 1.2) * (.8 + .4 * g)[..., None]; save('rinde_c', c); save('rinde_n', normal(blur(i / 3 + g * .3, 1.2), 3), 80)

def fenster():                                           # Atlas 4 x 2 Felder: 6 Fenster, 2 Türen.  Alphakanal = Glas (glänzend)
    F = 512; W, Hh = 4 * F, 2 * F; sf, g = surf(W, Hh); r = np.random.default_rng(14); mask = np.zeros((Hh, W), np.float32)
    def glass(x, y, w, h, warm=False):
        gr = cairo.LinearGradient(x, y, x + w * .4, y + h); gr.add_color_stop_rgb(0, *col('#7d9cb5')); gr.add_color_stop_rgb(.45, *col('#3d5367')); gr.add_color_stop_rgb(1, *col('#1b2835')); g.rectangle(x, y, w, h); g.set_source(gr); g.fill()
        g.save(); g.rectangle(x, y, w, h); g.clip(); g.set_source_rgba(1, 1, 1, .10); g.move_to(x + w * .1, y + h); g.line_to(x + w * .62, y); g.line_to(x + w * .86, y); g.line_to(x + w * .34, y + h); g.fill(); g.restore(); mask[int(y):int(y + h), int(x):int(x + w)] = 1
    def frame(x, y, w, h, t, c='#f2f1ec', parts=1, sill=True):
        g.rectangle(x, y, w, h); g.set_source_rgb(*(col(c) * .55)); g.fill(); g.rectangle(x + 5, y + 5, w - 10, h - 10); g.set_source_rgb(*col(c)); g.fill(); pw = (w - t) / parts
        for k in range(parts): X = x + t + k * pw; g.rectangle(X - 3, y + t - 3, pw - t + 6, h - 2 * t + 6); g.set_source_rgb(*(col(c) * .62)); g.fill(); glass(X, y + t, pw - t, h - 2 * t)
    def curtain(x, y, w, h, sides=True):
        for s in ((x, 1), (x + w, -1)):
            for k in range(6): X = s[0] + s[1] * k * w * .035; v = .86 - .12 * (k % 2); g.set_source_rgba(v, v, v * .97, .85); g.rectangle(min(X, X + s[1] * w * .035), y, w * .035, h); g.fill()
    def cell(k): return (k % 4) * F, (k // 4) * F
    g.set_source_rgb(.8, .8, .78); g.paint()
    x, y = cell(0); frame(x, y, F, F, 34, parts=2); curtain(x + 36, y + 36, 200, F - 72); curtain(x + F / 2 + 20, y + 36, 200, F - 72)
    x, y = cell(1); frame(x, y, F, F, 34, parts=2); [(g.rectangle(x + 34, y + 34 + k * 17, F - 68, 15), g.set_source_rgb(*(col('#d9d7cf') * (1 if k % 2 else .93))), g.fill()) for k in range(11)]; mask[y + 34:y + 34 + 187, x + 34:x + F - 34] = 0    # Rollladen halb
    x, y = cell(2); frame(x, y, F, F, 34, parts=1); g.rectangle(x + F / 2 - 9, y + 34, 18, F - 68); g.rectangle(x + 34, y + F * .36, F - 68, 16); g.set_source_rgb(*col('#f2f1ec')); g.fill(); mask[y:y + F, x + F // 2 - 9:x + F // 2 + 9] = 0
    x, y = cell(3); frame(x, y, F, F, 34, parts=2); curtain(x + 36, y + 36, 200, F - 72)       # mit Blumenkasten
    g.rectangle(x + 14, y + F - 84, F - 28, 84); g.set_source_rgb(*col('#7b4a35')); g.fill(); mask[y + F - 150:y + F, x:x + F] = 0
    for j in range(520): a, b = r.random(), r.random(); g.arc(x + 20 + a * (F - 40), y + F - 150 + b * 88, 5 + 6 * r.random(), 0, 7); g.set_source_rgb(*(col(['#4d7a30', '#3d6627', '#e2589a', '#f08ab8', '#d9443f', '#5f8f3a'][r.integers(6)]) * (.75 + .4 * r.random())).clip(0, 1)); g.fill()
    x, y = cell(4); frame(x, y, F, F, 26, '#2f5f66', parts=3)                                    # Schule: petrolfarbenes Fensterband
    g.rectangle(x, y + F * .30, F, 14); g.set_source_rgb(*col('#2f5f66')); g.fill(); mask[int(y + F * .30):int(y + F * .30) + 14, x:x + F] = 0
    x, y = cell(5); frame(x, y, F, F, 24, '#3b4046', parts=2); curtain(x + 26, y + 26, 215, F - 52)   # modern, anthrazit
    for k, (c1, c2) in ((6, ('#6b3f2a', '#8a5638')), (7, ('#38505c', '#4b6875'))):                # Haustüren mit Seitenlicht
        x, y = cell(k); g.rectangle(x, y, F, F); g.set_source_rgb(*col('#ece9e2')); g.fill(); g.rectangle(x + 24, y + 24, 320, F - 24); g.set_source_rgb(*col(c1)); g.fill()
        for q in range(4): g.rectangle(x + 54, y + 60 + q * 112, 260, 92); g.set_source_rgb(*col(c2)); g.fill()
        glass(x + 110, y + 70, 148, 180); glass(x + 368, y + 24, 120, F - 40); g.rectangle(x + 296, y + 240, 14, 90); g.set_source_rgb(.85, .85, .87); g.fill()
    a = arr(sf)[..., :3]; Image.fromarray((np.dstack([a, .5 + mask * .5]) * 255).clip(0, 255).astype(np.uint8)).save(OUT + 'fenster.webp', quality=84, method=6, exact=True)

ALL = dict(asphalt=asphalt, pflaster=pflaster, klinker=klinker, putz=putz, dach=dach, laub=laub, hecke=hecke, gras=gras, rinde=rinde, fenster=fenster)
if __name__ == '__main__':
    for k in (sys.argv[1:] or ALL): ALL[k](); print(k, flush=True)

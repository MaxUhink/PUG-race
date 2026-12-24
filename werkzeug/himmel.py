# Wandelt die Rohdaten von himmel.c in ein Bild:  ./himmel > h.raw && python3 himmel.py h.raw
import numpy as np, sys, os
from PIL import Image
a = np.fromfile(sys.argv[1], np.float32).reshape(1024, 4096, 3); b = np.clip((1 - np.exp(-a * 1.25)) * 1.05, 0, 1) ** (1 / 1.9)
b = b + np.random.default_rng(1).normal(size=b.shape[:2])[..., None] * .003
Image.fromarray((np.clip(b, 0, 1) * 255).astype(np.uint8)).save(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/assets/tex/himmel.webp'), quality=88, method=6)

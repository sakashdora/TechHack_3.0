"""Tone-maps a render and saves it as WebP with transparency: finish.py <folder> <scene> <width> <output.webp> [exposure]"""
import json, sys
import numpy as np
from PIL import Image
folder, scene, width, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
exposure = float(sys.argv[5]) if len(sys.argv) > 5 else 1.0
size = json.load(open(f'{folder}/{scene}.json'))
a = np.fromfile(f'{folder}/{scene}.f32', dtype=np.float32).reshape(size['H'], size['W'], 4)[::-1]
alpha = np.clip(a[..., 3:], 0, 1)
x = np.maximum(a[..., :3] / np.maximum(alpha, 1e-3), 0) * exposure
x = np.clip(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2)
im = Image.fromarray((np.concatenate([x * alpha, alpha], -1) * 255 + .5).astype(np.uint8), 'RGBA')
im = im.resize((width, round(width * size['H'] / size['W'])), Image.LANCZOS)
b = np.asarray(im).astype(np.float32)
b[..., :3] = np.clip(b[..., :3] / np.maximum(b[..., 3:] / 255, 1 / 255), 0, 255)
Image.fromarray(b.astype(np.uint8), 'RGBA').save(out, quality=84, alpha_quality=90, method=6)

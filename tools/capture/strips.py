# Side-by-side strips to look at: the captured page on the left, the Figma render on the right, a red line between,
# cut into strips short enough to read.
#   python3 strips.py <folder to write into> out/<set> [...]
# Uses the same <screen>.png and <screen>.figma.png pairs as diff.py. Strips are named <set>-<screen>-<n>.png.
import glob, os, sys
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
dest, folders = sys.argv[1], sys.argv[2:]
os.makedirs(dest, exist_ok=True)

for folder in folders:
    for render in sorted(glob.glob(f'{folder}/*.figma.png')):
        a = Image.open(render.replace('.figma.png', '.png')).convert('RGB')
        b = Image.open(render).convert('RGB')
        w, h = a.size
        scale = min(1, 1300 / (w * 2 + 20))  # keep each strip about 1300px wide
        strip = int(720 / scale)
        for i, y in enumerate(range(0, h, strip)):
            rows = min(strip, h - y)
            pair = Image.new('RGB', (w * 2 + 20, rows), 'red')
            pair.paste(a.crop((0, y, w, y + rows)), (0, 0))
            pair.paste(b.crop((0, y, w, y + rows)), (w + 20, 0))
            pair = pair.resize((int(pair.width * scale), int(pair.height * scale)), Image.LANCZOS)
            pair.save(f'{dest}/{os.path.basename(folder)}-{os.path.basename(render)[:-10]}-{i}.png')

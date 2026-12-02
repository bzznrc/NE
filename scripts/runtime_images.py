"""One physical-file contract for art compilation and Python inspection tools.

No existence-based fallback: the static runtime format map selects one file.
Source/provenance PNGs and review PNGs keep their original names and pixels.
"""
from pathlib import Path
import json
import re
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


def format_map():
    text = (ROOT / 'src/content/runtimeImageFormats.ts').read_text(encoding='utf-8')
    return json.loads(re.search(r'RUNTIME_IMAGE_FORMATS:[^=]+?=\s*(\{[\s\S]*?\});', text)[1])


def runtime_path(path):
    path = Path(path)
    try:
        logical = path.resolve().relative_to(ROOT / 'public').as_posix()
    except ValueError:
        return path
    return ROOT / 'public' / format_map().get(logical, logical)


def save_runtime_image(image, path, **png_options):
    destination = runtime_path(path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    if destination.suffix.lower() == '.webp':
        rgba = image.convert('RGBA')
        if destination.exists():
            previous = Image.open(destination).convert('RGBA')
            if previous.size == rgba.size and previous.tobytes() == rgba.tobytes():
                return destination
        rgba.save(destination, format='WEBP', lossless=True, quality=100, method=6, exact=True)
        decoded = Image.open(destination).convert('RGBA')
        if decoded.size != rgba.size or decoded.tobytes() != rgba.tobytes():
            raise ValueError(f'Lossless image verification failed: {destination}')
    else:
        image.save(destination, **png_options)
    return destination

"""Compile selected environment paintings; no AI or network calls.

Use --castle-only for the shared full-room / close-up Castle master. Runtime
format selection is the same explicit contract used by both game hosts.
"""
from pathlib import Path
import argparse
from PIL import Image
from runtime_images import save_runtime_image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'art-source/environments'
PLACES = ROOT / 'public/assets/places'


def write(image, destination):
    result = save_runtime_image(image.convert('RGB'), destination, optimize=True)
    print(f'Wrote {result.relative_to(ROOT)}')


def compile_castle():
    # One painting supplies the full room and ActivityStage's exact source crop
    # [411,330,880,495]. Do not create a second independently interpreted wall.
    image = Image.open(SOURCE / 'castle-interior-sparse-v2.png').convert('RGB')
    if image.size != (1672, 941):
        raise ValueError(f'Castle master dimensions changed: {image.size}')
    write(image, PLACES / 'castle-interior.png')


def compile_all():
    source = SOURCE / 'places-master.png'
    if not source.exists():
        raise SystemExit(f'Missing environment source: {source}')
    image = Image.open(source).convert('RGB')
    w, h = image.size
    for name, box in {
        'windsor-town': (0, 0, w // 2, h // 2),
        'long-walk': (w // 2, 0, w, h // 2),
        'turin-square': (0, h // 2, w // 2, h),
        'turin-home': (w // 2, h // 2, w, h),
    }.items():
        write(image.crop(box).resize((1672, 941), Image.Resampling.NEAREST), PLACES / f'{name}.png')
    image = Image.open(SOURCE / 'london-plates-v07.png').convert('RGB')
    w, h = image.size
    for name, box in {
        'olympic-way': (0, 0, w // 2, h // 2),
        'vonder-apartment': (w // 2 + 1, 0, w, h // 2),
        'vonder-common': (0, h // 2 + 1, w // 2, h),
    }.items():
        write(image.crop(box).resize((1672, 941), Image.Resampling.NEAREST), PLACES / f'{name}.png')
    for name, filename in [('turin-home', 'turin-glass-table-v07.png'),
                           ('castle-garden', 'castle-garden-v07.png')]:
        write(Image.open(SOURCE / filename).resize((1672, 941), Image.Resampling.NEAREST), PLACES / f'{name}.png')
    compile_castle()
    write(Image.open(SOURCE / 'modena-backdrop-repaired-v1.png'),
          ROOT / 'public/assets/modena/pomposa-backdrop.png')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--castle-only', action='store_true')
    options = parser.parse_args()
    compile_castle() if options.castle_only else compile_all()

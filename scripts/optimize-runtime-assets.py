"""Measure and select lossless runtime encodings; never touch source artwork.

Candidates are decoded and compared byte-for-byte in RGBA, including alpha.
Only a smaller verified file is selected. Original runtime PNGs are byte-verified
into the local archive before retirement; source photos/provenance are untouched.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
from io import BytesIO
import argparse
import hashlib
import json
import shutil
import time
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'public'
REVIEW = ROOT / 'tests/results/visual-asset-pass'
CANDIDATES = ROOT / '.tools/asset-optimization/candidates'
ARCHIVE = ROOT / '.tools/archive/visual-asset-pass-2026-12-02/runtime-png'


def sha(data):
    return hashlib.sha256(data).hexdigest()


def candidate(logical):
    start = time.monotonic()
    source = PUBLIC / logical
    original = source.read_bytes()
    image = Image.open(source).convert('RGBA')
    rgba = image.tobytes()
    target = CANDIDATES / Path(logical).with_suffix('.webp')
    cache = target.with_suffix('.json')
    if target.exists() and cache.exists() and json.loads(cache.read_text())['source_sha256'] == sha(original):
        return json.loads(cache.read_text())
    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target, format='WEBP', lossless=True, quality=100, method=6, exact=True)
    encoded = target.read_bytes()
    decoded = Image.open(target).convert('RGBA')
    exact = decoded.size == image.size and decoded.tobytes() == rgba
    selected = exact and len(encoded) < len(original)
    record = {'logical_file': logical, 'source_sha256': sha(original), 'width': image.width, 'height': image.height,
              'decoded_bytes': len(rgba), 'rgba_sha256': sha(rgba), 'png_bytes': len(original),
              'webp_bytes': len(encoded), 'pixel_exact': exact, 'selected_format': 'webp' if selected else 'png',
              'saved_bytes': len(original) - len(encoded) if selected else 0,
              'seconds': round(time.monotonic() - start, 2)}
    cache.write_text(json.dumps(record, indent=2))
    print(f"{record['selected_format']:4} {record['saved_bytes']:9,} saved / {logical}", flush=True)
    return record


def archive_and_remove(source):
    source = source.resolve()
    if not source.is_relative_to(PUBLIC / 'assets'):
        raise ValueError(f'Unapproved runtime retirement path: {source}')
    target = (ARCHIVE / source.relative_to(PUBLIC)).resolve()
    if not target.is_relative_to(ARCHIVE):
        raise ValueError(f'Archive escapes its root: {target}')
    target.parent.mkdir(parents=True, exist_ok=True)
    if target.exists() and target.read_bytes() != source.read_bytes():
        target = target.with_name(target.stem + '-' + sha(source.read_bytes())[:12] + target.suffix)
    if not target.exists():
        shutil.copy2(source, target)
    if sha(source.read_bytes()) != sha(target.read_bytes()):
        raise ValueError(f'Archive verification failed: {source}')
    source.unlink()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--inventory', default='tests/results/visual-asset-pass/current-usage.json')
    parser.add_argument('--jobs', type=int, default=3)
    parser.add_argument('--apply', action='store_true')
    args = parser.parse_args()
    usage = json.loads((ROOT / args.inventory).read_text())
    files = sorted(set(usage['assets'].values()))
    if any(not logical.endswith('.png') for logical in files):
        raise ValueError('Measure the PNG staging manifest before changing physical formats.')
    REVIEW.mkdir(parents=True, exist_ok=True)
    records = []
    with ThreadPoolExecutor(max_workers=args.jobs) as executor:
        futures = {executor.submit(candidate, logical): logical for logical in files}
        for future in as_completed(futures):
            records.append(future.result())
    records.sort(key=lambda item: item['logical_file'])
    report = {'lossless': True, 'rgba_exact': all(item['pixel_exact'] for item in records), 'files': records,
              'before_bytes': sum(item['png_bytes'] for item in records),
              'after_bytes': sum(item['png_bytes'] - item['saved_bytes'] for item in records),
              'saved_bytes': sum(item['saved_bytes'] for item in records)}
    (REVIEW / 'encoding-comparison.json').write_text(json.dumps(report, indent=2))
    if args.apply:
        mapping = {}
        for item in records:
            source = PUBLIC / item['logical_file']
            if sha(source.read_bytes()) != item['source_sha256']:
                raise ValueError(f'Source changed since candidate encoding: {source}; remeasure before applying.')
            if item['selected_format'] != 'webp':
                continue
            physical = str(Path(item['logical_file']).with_suffix('.webp')).replace('\\', '/')
            target = PUBLIC / physical
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(CANDIDATES / physical, target)
            if sha(Image.open(target).convert('RGBA').tobytes()) != item['rgba_sha256']:
                raise ValueError(f'Published pixel verification failed: {target}')
            mapping[item['logical_file']] = physical
        module = ROOT / 'src/content/runtimeImageFormats.ts'
        module.write_text('/** Physical file choices only; generated after exact RGBA verification. */\n'
                          + 'export const RUNTIME_IMAGE_FORMATS: Readonly<Record<string, string>> = '
                          + json.dumps(mapping, indent=2) + ';\n'
                          + 'export const runtimeImagePath = (logicalPath: string): string => RUNTIME_IMAGE_FORMATS[logicalPath] ?? logicalPath;\n')
        for logical in mapping:
            archive_and_remove(PUBLIC / logical)
    print(json.dumps({key: value for key, value in report.items() if key != 'files'}, indent=2))


if __name__ == '__main__':
    main()

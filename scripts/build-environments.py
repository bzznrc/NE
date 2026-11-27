"""Deterministically split the retained art sheet. No AI or network calls."""
from pathlib import Path
import shutil
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
source=ROOT/'art-source/environments/places-master.png'
if not source.exists():
    raise SystemExit(f'Missing environment source: {source}')
im=Image.open(source).convert('RGB');w,h=im.size
regions={
 'windsor-town':(0,0,w//2,h//2),
 'long-walk':(w//2,0,w,h//2),
 'turin-square':(0,h//2,w//2,h),
 'turin-home':(w//2,h//2,w,h),
}
for name,box in regions.items():
    out=ROOT/'public/assets/places'/f'{name}.png'
    out.parent.mkdir(parents=True,exist_ok=True)
    im.crop(box).resize((1672,941),Image.Resampling.NEAREST).save(out,optimize=True)
    print(f'Wrote {out.relative_to(ROOT)}')
# v0.7 assets: scenery ONLY. No characters, interface labels or dialogue baked in.
new=Image.open(ROOT/'art-source/environments/london-plates-v07.png').convert('RGB');w,h=new.size
for name,box in {
 'olympic-way':(0,0,w//2,h//2),
 'vonder-apartment':(w//2+1,0,w,h//2),
 'vonder-common':(0,h//2+1,w//2,h),
 'castle-interior':(w//2+1,h//2+1,w,h),
}.items():
 new.crop(box).resize((1672,941),Image.Resampling.NEAREST).save(ROOT/'public/assets/places'/f'{name}.png',optimize=True)
for name,source in [('turin-home','turin-glass-table-v07.png'),('castle-garden','castle-garden-v07.png')]:
 Image.open(ROOT/'art-source/environments'/source).convert('RGB').resize((1672,941),Image.Resampling.NEAREST).save(ROOT/'public/assets/places'/f'{name}.png',optimize=True)
print('Built six clean v0.7 plates, including the replacement Turin interior.')
# Current Castle pair shares one registered central illustration. The full hall
# source includes a downsample of the dedicated native-resolution close-up at
# (411,330,880,495). Copy these final authored sources intact; never regenerate a
# different wall for the activity camera or restore the old floating rope loops.
for name, source in [('castle-interior', 'castle-interior-registered-v1.png'),
                     ('castle-closeup', 'castle-closeup-v1.png')]:
 shutil.copyfile(ROOT/'art-source/environments'/source,
                 ROOT/'public/assets/places'/f'{name}.png')
print('Copied the registered Castle hall and native-resolution close-up.')

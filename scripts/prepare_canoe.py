"""Shared local repair of painted paddle remnants in the isolated canoe hull.

The source still contains paddles. Runtime paddles are independent rigid props;
their complete source shafts/blades must be removed before applying the retained
craft/occupant alpha. The original short inpaint mask left duplicate lower blades.
"""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np


def remove_painted_paddles(boat):
    pixels = np.array(boat.convert('RGB'))
    mask_image = Image.new('L',boat.size)
    draw = ImageDraw.Draw(mask_image)
    # Begin below the hands; preserve fingers and the existing fixed grip points.
    draw.line([(218,86),(276,184)],fill=255,width=20)
    draw.polygon([(231,122),(248,122),(288,174),(280,186),(250,184),(231,146)],fill=255)
    draw.line([(360,83),(409,166)],fill=255,width=22)
    draw.polygon([(365,100),(381,95),(425,145),(423,174),(390,173),(367,123)],fill=255)
    mask=np.array(mask_image)>0
    # Hull paint follows horizontal bands. Fill the narrow missing source strips
    # from the same row's neighboring hull colors, rather than blurring the boat.
    # The full editable mask stays deterministic and needs only Pillow + NumPy.
    for y in range(boat.height):
        indices=np.flatnonzero(mask[y])
        if not len(indices):
            continue
        splits=np.split(indices,np.where(np.diff(indices)>1)[0]+1)
        for run in splits:
            left=max(0,int(run[0])-2);right=min(boat.width-1,int(run[-1])+2)
            a=pixels[y,left].astype(float);b=pixels[y,right].astype(float)
            for x in run:
                t=(int(x)-left)/max(1,right-left)
                pixels[y,x]=np.clip(a*(1-t)+b*t,0,255).astype(np.uint8)
    return Image.fromarray(pixels).convert('RGBA')


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    output = root / 'public/assets/japan/canoe.png'
    backup = root / 'art-source/japan/canoe-v09-original.png'
    if not backup.exists():
        backup.write_bytes(output.read_bytes())
    alpha = Image.open(output).convert('RGBA').getchannel('A')
    source = Image.open(root / 'art-source/japan/canoe-study.png').convert('RGBA')
    repaired = remove_painted_paddles(source)
    repaired.putalpha(alpha)
    repaired.save(output, optimize=True)
    print('Repaired source paddle remnants; retained complete craft/occupant alpha.')

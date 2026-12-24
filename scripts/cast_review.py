"""Compare silhouettes in units of one 400-pixel adult, independent of atlas density.
Widths count ink, never the gap between the feet or an arm and the waist.
The diagnostic sheet uses one projection for visual comparisons across settings.
"""
from functools import lru_cache
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageDraw
import numpy as np
from runtime_images import runtime_path

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'public/assets/characters'


@lru_cache(None)
def sheet(key):
    return Image.open(runtime_path(ASSETS / (key + '.png'))).convert('RGBA')


def poses(compiler, data):
    for who, height in compiler.HEIGHT.items():
        for outfit in compiler.RUNTIME_OUTFITS:
            key = who if outfit == 'everyday' else who + '-' + outfit
            yield from atlas(compiler, key, height * compiler.D)
    w, h = compiler.CELL
    for i, who in enumerate(('nur', 'enrico')):
        cell = sheet('quiet-seats').crop((i*w, 0, (i+1)*w, h))
        yield who+' Concon House', 'quiet-seats', cell, compiler.HEIGHT[who] * compiler.D, 'seat'
    for name in ['enrico-turin-walk', 'enrico-timelapse']:
        assert sheet(name).width == data['stages'] * compiler.W * compiler.D
        yield from atlas(compiler, name, compiler.HEIGHT['enrico'] * compiler.D)
    for label, key, box, adult, kind in data['samples']:
        x, y, w, h = (box[k] for k in ('x', 'y', 'w', 'h'))
        image = sheet(key).crop((x, y, x + w, y + h))
        # Naru and the high chair are in the same painting. Only the left
        # adult participates in the adult rule. Check the child separately.
        if kind == 'family':
            yield label+' child', key, image.crop((380, 0, w, h)), adult, 'child'
            image = image.crop((0, 0, 325, h))
        yield label, key, image, adult, kind
    for key, who, box, adult in [
        ('meal-nur','Eat', (0,0,410,724), 201/compiler.HEAD_TO_HEIGHT),
        ('meal-nur','Translate', (410,0,865,724), 201/compiler.HEAD_TO_HEIGHT),
        ('meal-enrico','Drink', (0,0,420,724), 215/compiler.HEAD_TO_HEIGHT),
        ('couch-high-five','Nur victory', (0,0,494,872), 240/compiler.HEAD_TO_HEIGHT),
        ('couch-high-five','Enrico victory', (494,0,975,872), 240/compiler.HEAD_TO_HEIGHT*222/196),
    ]:
        yield who,key,sheet(key).crop(box),adult,'seat'
    # Separate the paddlers above the gunwale. Both use the boat's single
    # scale. Board poses use their head-registered standing equivalents.
    boat = sheet('../japan/canoe')
    for who,x1,x2 in [('nur',202,563),('enrico',591,940)]:
        yield who+' canoe','canoe',boat.crop((x1,0,x2,272)),boat.width/500*compiler.HEIGHT[who],'boat'
    for who,key,h,chin in [('Nur','nur-surf',130,36.5),('Enrico','enrico-windsurf',113,34.5)]:
        board = sheet('../final-places/'+key)
        yield who+' board',key,board,board.height/h*chin/compiler.HEAD_TO_HEIGHT,'board'


def atlas(compiler, key, height):
    image = sheet(key)
    w, h = compiler.W*compiler.D, compiler.H*compiler.D
    assert image.width % w == 0 and image.height == h
    for i in range(image.width//w):
        kind = 'floor'
        if key != 'enrico-timelapse' and i != 0:
            kind = 'stride' if i < 5 else 'seat' if i == 5 else 'wall'
        yield f'{key} {i}', key, image.crop((i*w,0,(i+1)*w,h)), height, kind


def metrics(image, adult, *, boat=False, sofa=False):
    visible = np.asarray(image.getchannel('A')) > 150
    y = np.where(visible)[0]
    start, stop = y.min(), y.max()+1
    body = visible[start:stop]
    # The game's common dark outline must survive the final raster step.
    # Inspect the outer 0.6% of adult height, independent of resolution.
    interior = visible.copy()
    radius = max(1, round(.006 * adult))
    for axis in (0, 1):
        for delta in (-radius, radius):
            interior &= np.roll(visible, delta, axis=axis)
    if boat:
        # The crop ends at the gunwale. Its horizontal cut is not an outline.
        interior[-radius:] = True
    rim = np.asarray(image)[visible & ~interior, :3].astype(int)
    outline = round(100 * (rim.mean(axis=1) < 103).mean())

    def width(a, b):
        band = body[round(adult*a):round(adult*b)]
        return round(float(np.median(band.sum(axis=1))) * 400/adult) if len(band) else 0
    return dict(outline=outline, height=round((stop-start)*400/adult), head=width(.08,.15),
                shoulders=width(.35,.44), torso=width(.46,.59),
                thighs=width(.63,.77), shins=width(.77,.89), shoes=width((stop-start)/adult-.08,(stop-start)/adult-.02) if sofa else width(.90,.98))


# Arms, hats, a long dress or a crouch change the silhouette. Use common
# bounds by pose, never an approved width for a specific actor. Numbers are
# multipliers of the mean of the two standing protagonists at equal height.
BOUNDS = {
    'floor': dict(height=(.96,1.04), head=(.79,1.31), shoulders=(.84,1.9),
                  torso=(.61,1.34), thighs=(.87,1.18), shins=(.73,1.23), shoes=(.71,1.32)),
    'stride': dict(height=(.99,1.01), head=(.8,1.31), shoulders=(.84,1.4),
                   torso=(.85,1.24), thighs=(.87,1.18), shins=(.67,1.23), shoes=(.48,1.23)),
    'costume': dict(height=(.96,1.04), head=(.7,1.35), shoulders=(.84,1.9),
                    torso=(.83,1.38), thighs=(.87,1.5), shins=(.73,1.7), shoes=(.61,1.25)),
    'sofa': dict(height=(.86,.98), head=(.8,1.2), shoulders=(.88,1.5),
                 torso=(.8,1.35), thighs=(.86,1.22), shins=(.77,1.18), shoes=(.67,1.18)),
    # Raised knees and the chair perspective foreshorten the shins, the
    # reaching arm adds its width to the torso in the meal and high-five art.
    'seat': dict(height=(.84,1.1), head=(.8,1.48), shoulders=(.85,1.75),
                 torso=(.76,1.9), thighs=(.86,2.1), shins=(.75,1.26)),
    'wall': dict(height=(.74,1), head=(.76,1.49), shoulders=(.7,1.6),
                 torso=(.75,1.8), thighs=(.72,1.2)),
    'boat': dict(height=(.46,.57), head=(.85,1.32), shoulders=(1.35,2.03), torso=(1,1.63)),
    'board': dict(height=(.9,1.04), head=(.85,1.3), shoulders=(1.48,2.6),
                  torso=(.74,1.4), thighs=(.86,1.25), shins=(.76,1.2)),
    'child': dict(height=(.56,.65), head=(.76,.98), shoulders=(.72,1.06), torso=(.4,.55)),
}


def violations(row, ref, kind):
    failed = [f'{part} {row[part]} outside {round(low*ref[part])}..{round(high*ref[part])}'
              for part, (low, high) in BOUNDS[kind].items()
              if not low*ref[part] <= row[part] <= high*ref[part]]
    if row['outline'] < .89 * ref['outline']:
        failed.append('missing dark pixel outline')
    return failed


def review(compiler, check):
    output = ROOT / 'tests/results/cast'
    output.mkdir(parents=True, exist_ok=True)
    data = json.loads(subprocess.check_output(['node', 'scripts/cast-samples.mjs'], cwd=ROOT))
    records = list(poses(compiler, data))
    measured = {name:metrics(image,adult,boat=kind=='boat',sofa=kind=='sofa') for name,_,image,adult,kind in records}
    ref = {k:(v+measured['enrico 0'][k])/2 for k,v in measured['nur 0'].items()}
    assert len(measured) == len(records)
    expected = {p.stem for p in ASSETS.iterdir() if p.suffix in ('.png','.webp') and not p.stem.startswith('tmp')}
    check('Cast comparison covers every runtime body sheet', expected == {r[1] for r in records} - {'canoe','nur-surf','enrico-windsurf'})
    for name,key,image,adult,kind in records:
        m = measured[name]
        group = {'family': 'seat'}.get(kind, kind)
        failures = violations(m, ref, group)
        check(f'{name} / {kind} matches Nur and Enrico' + (' — '+', '.join(failures) if failures else ''), not failures)
        # Crossing strides overlap the shins, but standing feet and calves
        # stay comparable with either lead's shoes at an ordinary stop.
        if kind == 'floor':
            check(name+' standing shins and shoes', m['shins'] >= .82*ref['shins'] and m['shoes'] >= .73*ref['shoes'])
        if key in ['story-poses','supporting-friso']:
            bounds = image.getchannel('A').point(lambda a: 255 if a>150 else 0).getbbox()
            check(name+' stays within the cell and on the sole line',
                  abs(bounds[3]-416)<=2 and bounds[0]>0 and bounds[2]<image.width)
    # All ink is from the approved originals. Quantising to a palette here
    # used to discard the warm edge tones in portrait and finger details.
    for name,key,image,adult,kind in records:
        pixels = np.asarray(image).astype(int)
        r,g,b,a = pixels.transpose(2,0,1)
        warm = (r > g+15) & (g > b+5) & (a > 180)
        check(name+' retains warm colours in the native drawing', warm.sum() > .001 * adult**2)
    # A saturated-red matte rule used to punch holes through the red fringe.
    # This strip runs inside the skirt, away from her gloves and the hem.
    dress = next(r[2] for r in records if r[0] == 'Sophie')
    check('Sophie keeps opaque red fabric across the skirt',
          dress.getchannel('A').crop((114, 245, 153, 314)).getextrema()[0] >= 250)
    # A thin torso and legs used to pass on head width + height alone.
    # Require the shared comparison to reject that regression independently.
    thin = dict(measured['enrico 0'], torso=72, thighs=64, shins=58)
    check('A normal head on the former narrow dinner build fails all three width checks',
          len(violations(thin,ref,'floor')) == 3)
    # A raised arm changes the shoulder band, but the hips and calves should
    # not suddenly get wider or narrower when the hands go to the ears.
    for before,after in [('Friso 0','Friso ears'),('Ale','Ale ears'),
                         ('nur 0','Nur party'),('enrico 0','Enrico party'),('nur 0','Nur ears'),
                         ('enrico-timelapse 4','Enrico ears')]:
        check(after+' keeps the same build as '+before,
              all(abs(measured[before][k]-measured[after][k]) <= 13 for k in ('thighs','shins')) and
              abs(measured[before]['head']-measured[after]['head']) <= 20)
    (output/'proportions.json').write_text(json.dumps({'reference':ref, 'poses':measured}, indent=2))
    # Keep one normalized adult size for inspection of all pose contacts.
    # Both lineups display physical height, viewed at a shared floor depth.
    cast_heights = data['castHeights']
    comparison_scale = 254 / max(cast_heights.values())
    for filename, rows in [('all-poses',records), ('cast-lineup',[
            next(r for r in records if r[0]==name) for name in [
                'nur 0','enrico 0','Friso 0','Ale','Ollie','Fede',
                'Nur ears','Enrico ears','Friso ears','Ale ears','Enrico belay','Alessia',
                'nur-active 0','enrico-active 0','Flora 0','Namrata 0','Yingruo 0','Nur waiting',
                'Yugo 0','Eat','Natsumi 0','Drink','Nur party','Enrico party']])]:
        cols = 6 if filename == 'cast-lineup' else 9
        w,h = (225,300) if cols==6 else (154,205)
        gallery = Image.new('RGB',(cols*w,((len(rows)+cols-1)//cols)*h),'#ccc6b8')
        draw = ImageDraw.Draw(gallery)
        for i,(name,_,image,adult,kind) in enumerate(rows):
            x,y = (i%cols)*w,(i//cols)*h
            draw.line((x,y+h-30,x+w,y+h-30),fill='#938779')
            body = image.crop(image.getchannel('A').point(lambda a: 255 if a>100 else 0).getbbox())
            k = (h-46)/adult
            if filename == 'cast-lineup':
                person = {'Eat': 'Nur', 'Drink': 'Enrico'}.get(name, name.split()[0].split('-')[0].capitalize())
                k = cast_heights[person] * comparison_scale / adult
            body = body.resize((round(body.width*k),round(body.height*k)),Image.Resampling.LANCZOS)
            gallery.paste(body, (x+(w-body.width)//2,y+h-30-body.height),body)
            label = name if filename == 'all-poses' else name.removesuffix(' 0').replace('-active',' climbing')
            label = {'Eat': 'Nur eating', 'Drink': 'Enrico drinking'}.get(label, label)
            draw.text((x+w//2,y+h-15),label[0].upper()+label[1:],fill='#332a24',anchor='mm')
        gallery.save(output/(filename+'.png'))
    # For the group comparison use the same floor depth, retaining the
    # individual heights. Both rows follow the author's photo key.
    rows = [
        ['Aeneias','Candice','Lily','Lisa','Jonathan','Paul','Alina','Mathilde','Vasilis','Shradha'],
        ['James','Sophie','Ollie','Nur party','Alessia party','Enrico party','Fede','Pat'],
    ]
    heights = data['partyHeights']
    check('Nur and Fede stand at the same height', heights['Nur party'] == heights['Fede'] == compiler.HEIGHT["nur"])
    check('Group comparison contains all 18 party members', set(heights) == set(rows[0] + rows[1]))
    gallery = Image.new('RGB', (1800, 692), '#f3e8d6')
    draw = ImageDraw.Draw(gallery)
    for row, names in enumerate(rows):
        baseline = 302 + row * 342
        draw.line((28,baseline,1772,baseline),fill='#b5a28a',width=2)
        for i, name in enumerate(names):
            _,_,image,adult,_ = next(r for r in records if r[0]==name)
            body = image.crop(image.getchannel('A').point(lambda a: 255 if a>100 else 0).getbbox())
            k = heights[name] * 1.2 / adult
            body = body.resize((round(body.width*k),round(body.height*k)),Image.Resampling.LANCZOS)
            x = 900 + (2*i+1-len(names))*89
            gallery.paste(body, (x-body.width//2,baseline-body.height),body)
            label = name.removesuffix(' party')
            draw.text((x,baseline+19),label,fill='#38241e',anchor='mm',font_size=19)
    gallery.save(output/'party-lineup.png')
    sheet.cache_clear()

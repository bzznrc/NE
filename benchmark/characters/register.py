"""Register preview-only source sheets with NE's existing whole-pose compiler.
Run from the root after extracting the release with preview.mjs.
"""
from pathlib import Path
import importlib.util
from PIL import Image

HERE = Path(__file__).resolve().parent
SOURCE = HERE / 'source'
ART = HERE / 'art'
ART.mkdir(exist_ok=True)
LIVE = Path('tests/results/ne-art-benchmark/live/public/assets/characters')
spec = importlib.util.spec_from_file_location('cast', 'scripts/build-cast.py')
cast = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cast)
assert (cast.W, cast.H, cast.D, cast.PIVOT) == (176, 256, 2, (88, 246))


def source(name):
    im = Image.open(SOURCE / (name + '.png')).convert('RGBA')
    # Some transparent exports have an almost invisible alpha 1–9 fog well
    # outside the contour. Keep real edge coverage and all RGB unchanged.
    im.putalpha(im.getchannel('A').point(lambda a: 0 if a < 10 else a))
    return im


def bounds(im, level=127):
    return im.getchannel('A').point(lambda a: 255 if a > level else 0).getbbox()


def register(sheet, rect, cell_size, scale, pin, anchor):
    # One uniform premultiplied-alpha reduction, from the original render.
    x, y, r, b = rect
    size = (round(scale*(r-x)), round(scale*(b-y)))
    sprite = sheet.crop(rect).resize(size, Image.Resampling.LANCZOS)
    px, py = round(anchor[0]-(pin[0]-x)*scale), round(anchor[1]-(pin[1]-y)*scale)
    l, t, right, bottom = bounds(sprite)
    assert px+l >= 0 and py+t >= 0 and px+right <= cell_size[0] and py+bottom <= cell_size[1]
    result = Image.new('RGBA', cell_size)
    result.alpha_composite(sprite, (px,py))
    return result


def pack_cast():
    master, poses = source('standing'), source('contact')
    cell = (352,512)
    # All measurements here are in native master pixels. The two hips, cuff
    # just below both hands and complete leg split belong to this drawing.
    records = {
        'enrico': (444, (0,0,600,1254), (391,1177), 859, (338,463),
                   [(426,821),(408,887),(390,957),(373,1031),(375,1095),(390,1132),(392,1197)],
                   (0,0,600,595), (316,434), .735),
        'nur': (392, (600,0,1254,1254), (868,1177), 864, (805,921),
                [(882,818),(873,895),(856,969),(845,1035),(846,1099),(866,1143),(868,1197)],
                (600,0,1254,595), (830,430), .687),
    }
    for who, (h, region, feet, cuff, hips, seam, seat, pelvis, chair_scale) in records.items():
        raw = master.crop(region)
        left, top, right, bottom = bounds(raw)
        raw.crop((left-6,top-6,right+6,bottom+6)).save(ART / (who+'-master.png'))
        s = h / (bottom-top)
        stand = register(master, region, cell, s, feet, (176,492))
        seated = register(poses, seat, cell, chair_scale, pelvis, (176,372))
        seated.save(ART / (who+'-seated.png'))
        phone = poses.crop((region[0],595,region[2],1254))
        l,t,r,b = bounds(phone)
        phone.crop((l-5,t-5,r+5,b+5)).save(ART / (who+'-phone.png'))
        def point(x,y):
            return 88+(x-feet[0])*s/2, 246+(y-feet[1])*s/2
        hem = point(0,cuff+6)[1]
        cast.WALKING_HEMS[who]['everyday'] = [(0,hem),(176,hem)]
        cast.LEG_DIVIDERS[who]['everyday'] = [point(x,y) for x,y in seam] + [(89,256)]
        cast.WALKING_HIPS[who]['everyday'] = [point(x,cuff) for x in hips]
        cast.WALKING_ROOT_UNDERLAP[(who,'everyday')] = 4
        # Use the existing four swinging frames and rest source unchanged.
        walk = cast.compile_atlas(stand, who, 'everyday', standing_only=True)
        atlas = Image.new('RGBA',(2112,512))
        atlas.paste(walk)
        atlas.paste(seated,(1760,0))
        atlas.save(ART / (who+'.png'))
        for index in range(6):
            frame = atlas.crop((352*index,0,352*(index+1),512))
            l,t,r,b = bounds(frame)
            print(who, index, (l,t,r,b))
            assert 0 < l < r < 352 and 0 < t < b < 512
            if index < 5:
                assert abs(b-492) <= 1
            if not index:
                assert abs(b-t-h) <= 1

def guests():
    # Keep identifiers, facing and world anchors of the V3 party.
    slots = [0,1,2,3,4,5,6,7,8,9,10,25,26,27,28,29]
    party = Image.new('RGBA',(1280,2592))
    for group in range(2):
        im = source('party'+str(group))
        for i in range(8):
            x0,y0 = round(i%4*im.width/4), i//4*576
            rect = x0, y0, x0+341, y0+576
            l,t,r,b = bounds(im.crop(rect))
            height = 390 if slots[group*8+i] == 28 else 400  # Fede shares Nur's standing height.
            scale = height / (b-t)
            sheet = register(im, rect, (256,432), scale, (x0+(l+r)/2,y0+b),(128,416))
            index = slots[group*8+i]
            party.paste(sheet,(index%5*256,index//5*432))
            assert abs(bounds(sheet)[3]-416)<=1
    party.save(ART/'storyPoses.png')

    # Match the positions of the mug, seat, toddler tray and the back stool.
    # Preserve the non-benchmark action columns and their tool contacts.
    # Match the chair-scale projections of the leads in their two dinner cues.
    # The script uses 215/201px head registrations for these denser originals.
    table = source('table')
    mug = register(table,(0,0,850,887),(420,724),.803,(431,661),(129,527))
    mug.save(ART/'mealEnrico.png')
    sushi = register(table,(850,0,1774,887),(410,724),.748,(1180,655),(175,527))
    nur_seat = Image.open(LIVE/'meal-nur.webp').convert('RGBA')
    nur_seat.paste(sushi,(0,0))
    nur_seat.save(ART/'mealNur.png')
    meal = source('restaurant')
    for key, name, rect, scale, hip, target in [
            ('mealYugo','meal-yugo',(0,0,590,962),.8,(199,620),(150,494)),
            ('mealFamily','meal-family',(590,0,1635,962),.801,(764,604),(125,486))]:
        sheet = Image.open(LIVE/(name+'.webp')).convert('RGBA')
        first = register(meal,rect,(860,800),scale,hip,target)
        sheet.paste(first,(0,0))
        sheet.save(ART/(key+'.png'))


def expressions():
    # Optical gutters between heads. Separate busts avoid stretching them
    # to the same width and preserve the original curls and glasses.
    im = source('emotion')
    cuts = [0,373,719,1061,1411,1774]
    for who, top, bottom in [('enrico',0,403),('nur',445,843)]:
        sheet = Image.new('RGBA',(5*360,400))
        for i,(l,r) in enumerate(zip(cuts,cuts[1:])):
            crop = im.crop((l,top,r,bottom))
            x,y,right,base = bounds(crop)
            sheet.alpha_composite(crop,(i*360+180-round((x+right)/2),400-base))
        sheet.save(ART/(who+'-expressions.png'))
        # Dialogue draws a fixed 82px portrait with nearest sampling.
        sheet.crop((360,0,720,400)).resize((82,91),Image.Resampling.LANCZOS).save(ART/(who+'Portrait.png'))


if __name__ == '__main__':
    pack_cast()
    guests()
    expressions()

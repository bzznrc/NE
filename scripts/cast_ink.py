"""Shared character ink, applied by build-cast before packing the runtime artwork."""
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

NARRATIVE = Path(__file__).resolve().parents[1] / 'art-source/narrative'

# Source rectangles inside the features. Preserve each drawing's glasses,
# nose, cheeks, chin, hair, head angle and native silhouette.
DETAILS = {
    'nur': (331, 299, 396, 327),
    'enrico': (332, 823, 404, 850),
    'joy': (800, 293, 879, 336),
    'laugh': (798, 812, 884, 859),
    'quiet': (1293, 827, 1363, 850),
    'listening': (1305, 304, 1353, 326),
    'iris': (296, 730, 347, 763),
}


@lru_cache(None)
def reference(key):
    with Image.open(NARRATIVE / 'expressions6.png') as sheet:
        return sheet.crop(DETAILS[key]).convert('RGB')


# At a 400-pixel adult scale a pupil is two or three steps across.
# The corners, lower lip and cheek shadow are drawn separately.
MARKS = {
    'eye': ('..::::::', '.:oo###.', ':ooo###.', '.ooo###.', '..oo###.', '.....::.'),
    'far': ('.::.', 'o##:', 'o##:', 'o##:', 'o##.', '..:.'),
    'soft': ('............','............','.........:..','..:::..:::..','...::::::...','....++++....','............'),
    'bright': ('............','............','..:......:..','..::oooo::..','..::::::::..','....++++....','............'),
}


def pixel_mark(key, skin, w, h):
    mark = MARKS[key]
    swatch = {'.':skin, '#':(61,35,31), ':':(85,45,33), 'o':(255,235,203),
              '+':skin * [.91,.78,.74]}
    return Image.fromarray(np.uint8([[swatch[s] for s in row] for row in mark])).resize((w,h),0)


def detail(image, key, cx, cy, width, height, reverse=False, angle=0):
    """Ink the features in local skin colour. Never replace a head or lens."""
    w, h = round(width), round(height)
    x, y = round(cx-w/2), round(cy-h/2)
    original = image.crop((x, y, x+w, y+h))
    base = np.asarray(original)[:, :, :3].astype(np.float32)
    r, g, b = base.transpose(2, 0, 1)
    cheek = base[(r > 143) & (r > g+32) & (g > b+18) & (g > 95)]
    skin = np.percentile(cheek, 70, axis=0) if len(cheek) else np.percentile(base.reshape(-1, 3), 85, axis=0)
    if key in MARKS:
        feature = pixel_mark(key, skin, w, h)
    else:
        feature = reference(key).resize((w, h), Image.Resampling.LANCZOS)
        pixels = np.array(feature, dtype=np.float32)
        red, green = pixels[:, :, 0], pixels[:, :, 1]
        strength = np.clip((red-136)/80, 0, 1) * np.clip((226-green)/25, 0, 1)
        pixels += strength[:, :, None] * (skin - [255, 190, 143])
        feature = Image.fromarray(np.clip(pixels, 0, 255).astype('uint8'))
    if reverse:
        feature = feature.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    v, u = np.mgrid[:h, :w]
    edge = np.maximum(abs((u+.5)/w-.5), abs((v+.5)/h-.5))
    mask = Image.fromarray((np.clip((.5-edge)*10, 0, 1)*255).astype('uint8'))
    if angle:
        feature = feature.rotate(angle, resample=Image.Resampling.BICUBIC)
        mask = mask.rotate(angle, resample=Image.Resampling.BILINEAR)
    mask = Image.fromarray(np.where((base[:, :, 0] < 60) & (edge > .34), 0, np.asarray(mask)).astype('uint8'))
    result = Image.composite(feature, original.convert('RGB'), mask)
    result.putalpha(original.getchannel('A'))
    image.paste(result, (x, y))


def expression(image, profile, name):
    """The same face at the scale and inclination of each complete drawing."""
    for who in ('nur', 'enrico'):
        for i, (x, y, size, *flags) in enumerate(profile[who]):
            reverse = 'left' in flags
            k = size / 160
            if who == 'enrico':
                u, v = profile['mouth'][i]
                if reverse:
                    u = 160-u
                for a, b, w in profile['iris'][i]:
                    detail(image, 'iris', x+a*k, y+b*k, w*k, w*.65*k, reverse)
            else:
                u, v = profile['smile'][i]
            key = who
            if name in ('couch-high-five', 'water'):
                key = 'joy' if who == 'nur' else 'laugh'
            elif name in ('enrico-reading-pair', 'nur-facepalm') or (name == 'seated' and not i):
                key = 'listening' if who == 'nur' else 'quiet'
            # The reading pose and high five have a slight tilt towards the other person.
            angle = {'couch-high-five': 9 if not reverse else -6, 'enrico-reading-pair': -5}.get(name, 0)
            w = (24 if who == 'nur' else 30)
            h = 11
            if key in ('joy', 'laugh'):
                w, h = (25, 13) if name == 'water' else (29, 15)
            detail(image, key, x+u*k, y+(v+1)*k, w*k, h*k, reverse, angle)


# Small breaks in the brows, a stepped lower lip and two widths of pupil
# give the crowd the same scale of expression as the family at Harukoma.
# Each tuple is a local position in a 256 x 432 whole-body story cell.
# Keep the laughs, closed eyes, moustaches and quieter listening poses.
PARTY = {
    # cell: (near eye, far eye, mouth). A missing feature keeps its original acting.
     0: ((130, 76), (158, 75), None),                     # Ollie
     1: ((131, 92), (161, 88), (151, 114, 'soft')),        # Sophie
     2: ((142, 81), (170, 77), None),                     # Paul
     4: ((129, 83), (156, 80), None),                     # Lily
     5: ((135, 77), (161, 74), (150, 101, 'soft')),     # Candice
     6: ((135, 78), (164, 76), (150, 102, 'bright')),     # Aeneias
     8: ((132, 74), (159, 72), None),                     # Vasilis
     9: ((133, 69), (159, 67), (148, 92, 'soft')),         # Lisa
    26: (None, None, (147, 100, 'bright')),               # James
    27: ((130, 70), (157, 67), (144, 94, 'bright')),       # Alessia
    28: ((133, 73), (159, 68), (150, 96, 'soft')),        # Fede
    30: (None, None, (150, 98, 'bright')),      # Nur
    31: (None, None, (149, 103, 'soft')),       # Enrico
}


def party_features(poses):
    for cell, (near, far, smile) in PARTY.items():
        x, y = cell % 5 * 256, cell // 5 * 432
        if smile:
            u, v, key = smile
            detail(poses, key, x+u, y+v, 33, 17)
        if near:
            detail(poses, 'eye', x+near[0], y+near[1], 19, 13)
            detail(poses, 'far', x+far[0], y+far[1], 10, 12)
    return finish(poses)

# Small ramps drawn from the Osaka table. Warm outlines, light on cheeks
# and ochre leather carry between rooms. Costumes keep their own hues.
SWATCHES = """
352326 482c2a 58322a 543939 6b4236 84513c 995b42 b67450 d68b55 e99e61
ad6549 ca7956 dc946a efa574 ffc694 ffd4a0 fde6cc
80492c 9a6139 b67b47 d59951 edb466 f7cf80 ffe6ac
57313b 733436 93443a ac4637 cd5540 e67750 e9947b
493240 69414d 865467 9f6678 c98487 e4ac97
513333 63443c 70524a 876456 9f7860 b99072 d9ac8b edc6a9
39323c 544e56 736369 887671 a48d7b bfa795 d5bba4 e9d2be f8e7d0 fff1dc
312535 433746 423f54 53566b 5e6069 636d88 8190a4 acb5be cfd1c5
363d3e 384f4f 4d6661 6c8173 93a48b 484332 615539 7d704a 958451 bda562
""".split()


@lru_cache(None)
def palette():
    result = Image.new('P', (1, 1))
    result.putpalette(bytes.fromhex(''.join(SWATCHES + [SWATCHES[0]] * (256 - len(SWATCHES)))))
    return result


def finish(image, step=2.5):
    """Use one pixel grid per source density. Keep the original contact mask."""
    small = tuple(round(n/step) for n in image.size)
    # Use only solid paint to select the colour for a tile. The clean-up
    # of fringe pixels should have no bearing on the artist's interior ink.
    bitmap = image.copy()
    bitmap.putalpha(image.getchannel('A').point(lambda a: 255 if a >= 192 else 0))
    reduced = bitmap.resize(small, Image.Resampling.BOX).convert('RGB')
    # Lift the darkest line work towards the brown ink on the Osaka faces.
    rgb = np.array(reduced, dtype=np.float32)
    middle = np.asarray(bitmap.resize(small, Image.Resampling.NEAREST))
    rgb += .56 * (middle[:, :, :3]-rgb) * (middle[:, :, 3:4]>0)
    value = rgb.mean(axis=2)
    rgb += np.clip(1-value/105, 0, 1)[:, :, None] * [27, 14, 8]
    rgb += np.clip((value-98)/80, 0, 1)[:, :, None]*[3, 5, 6]
    # Rejoin fine broken contours without a hard black edge.
    rgb -= (np.clip((140-value)/75,0,1)*np.clip((value-33)/55,0,1)*13)[:,:,None]
    # Use a narrow brown ramp for hair, towards the warm Osaka outlines.
    red, _, blue = rgb.transpose(2,0,1)
    warm = (red > blue + 10) & (value < 70)
    rgb[warm & (value < 28)] = [53,35,38]
    rgb[warm & (value >= 28) & (value < 42)] = [72,44,42]
    rgb[warm & (value >= 42) & (value < 55)] = [84,56,51]
    rgb[warm & (value >= 55)] = [103,66,52]
    tile = Image.fromarray(rgb.clip(0,255).astype('uint8'))
    paint = tile.quantize(palette=palette(), dither=Image.Dither.NONE).convert('RGB')
    # A single isolated value change often comes from texture rather than
    # a drawn detail. Merge it with nearby cloth without smearing a strong
    # edge, a dark pupil, the rim of a glass or a contrasting button.
    pixels = np.array(paint)
    surrounding = np.asarray(paint.filter(ImageFilter.MedianFilter(3)))
    quiet = abs(pixels.astype('int16') - surrounding).max(axis=2) < 26
    pixels[quiet] = surrounding[quiet]
    paint = Image.fromarray(pixels).quantize(palette=palette(), dither=Image.Dither.NONE).convert('RGB')
    result = paint.resize(image.size, Image.Resampling.NEAREST)
    alpha = image.getchannel('A')
    result.paste((0,0,0), mask=alpha.point(lambda a: 255 if not a else 0))
    result.putalpha(alpha)
    return result


# Harukoma is the palette reference. The family and its portraits keep
# every original pixel. Other sheets are registered to their own density.
def guests(image, name):
    if name in ('meal-yugo', 'meal-family', 'meal-family-steal'):
        return image
    if name == 'supporting-namrata':
        # The two belayers use the 400 px standing grid beside the 720 px
        # climbing illustrations on the same sheet.
        for x, y, w in [(521,214,44), (1787,214,44), (2029,104,23), (156,117,25)]:
            detail(image, 'bright' if x == 156 else 'soft', x, y, w, w*.5, x == 2029)
        for start, end, step in [(0,256,2.5), (256,1928,4.5), (1928,2172,2.5)]:
            box = (start, 0, end, image.height)
            image.paste(finish(image.crop(box), step), box)
        return image
    if name == 'cones5':
        detail(image, 'nur', 124, 155, 25, 11)
        detail(image, 'enrico', 330, 138, 29, 12)
    return finish(image, 5 if name.startswith(('supporting', 'couch')) else 4.5 if name.startswith('meal') else 3)


def tailoring(master, who, outfit):
    """Ink the folds, seams and sole edges in the original 352 x 512 rest
    drawing. The intact garment and shoes then move with the normal gait.
    """
    if outfit == 'water':
        return finish(master)
    # The ink is a value change, so the existing fabric colour and small
    # embellishments show through. Coordinates are local to the same floor
    # cell in all three outfits.
    layer = Image.new('L', master.size, 128)
    pen = ImageDraw.Draw(layer)

    def fold(*points, tone=-30):
        pen.polygon(points, fill=128 + tone)

    def seam(*points, tone=-27):
        pen.line(points, fill=128 + tone, width=2)

    nur = who == 'nur'
    if outfit == 'everyday':
        if nur:
            fold((151,259),(175,251),(194,243),(179,257),(159,262))
            fold((167,275),(203,254),(199,263))
            fold((147,272),(147,256),(157,241),(153,271), tone=13)
            seam((162,209),(169,219),(182,225),(189,225),tone=15)
            seam((151,298),(149,303),(142,310))
            seam((191,298),(189,314),(184,321))
            seam((183,296),(182,311))
            fold((146,324),(181,323),(162,327))
            fold((184,321),(204,310),(194,321),(188,331))
            seam((123,433),(135,380),(136,347))
            for x in (119,178):
                seam((x,432),(x+15,434),(x+29,433))
                seam((x+1,430),(x+18,431),tone=12)
        else:
            seam((125,197),(138,199),(148,207),(156,219),tone=-36)
            seam((139,181),(152,190),(167,195),(185,195),(190,190),tone=-31)
            fold((122,245),(132,232),(121,239))
            fold((143,241),(152,247),(160,255),(152,243))
            fold((160,253),(170,243),(175,223),(175,242),(169,255),(159,260),tone=-44)
            fold((160,280),(176,274),(197,248),(185,273),(163,287))
            fold((171,299),(198,288),(210,275),(202,294),(193,298),tone=-31)
            seam((161,308),(181,308),(208,313),(219,310))
            seam((141,179),(146,184),(159,189),(177,191))
            seam((145,351),(138,390),(135,422),(138,449))
            seam((147,351),(142,379),(141,391),tone=21)
            seam((158,340),(173,333),(180,323))
            seam((205,322),(204,332),(195,341))
            fold((157,349),(178,342),(186,343),(173,349))
            fold((184,368),(169,358),(156,357),(173,363))
            fold((195,346),(211,339),(200,350))
            seam((139,454),(154,452),(170,449))
            seam((198,453),(223,449))
            seam((215,362),(210,408),(211,427),tone=14)
    elif outfit == 'city':
        if nur:
            seam((144,223),(153,229),(164,244))
            seam((149,219),(157,224),(163,232),tone=19)
            fold((118,279),(140,272),(130,279))
            seam((119,297),(136,297))
            seam((150,295),(160,295))
            seam((130,360),(123,415),(122,434))
        else:
            seam((136,198),(146,206),(152,217),tone=17)
            seam((135,196),(147,202),(153,211))
            fold((113,286),(118,277),(135,269),(120,287))
            seam((173,237),(174,314),tone=17)
            seam((129,366),(119,416),(118,439))
            fold((148,343),(161,340),(170,332),(165,342))
    else:
        # Keep buckle, harness straps, lace crossings and rubber toes clear.
        dx, dy = (0,0) if nur else (-16,-5)
        for pts in [[(150,269),(171,265),(189,256),(177,267)],
                    [(159,282),(183,274),(204,263),(193,276)]]:
            fold(*[(x+dx,y+dy) for x,y in pts],tone=-18)
        seam((191+dx,221+dy),(203+dx,233+dy),(206+dx,243+dy),tone=19)
    if outfit != 'active':
        # The toe boxes vary but their existing foot pins never move.
        shoes = [(112,466),(180,464)] if nur else (
            [(135,469),(201,465)] if outfit=='everyday' else [(115,468),(182,465)])
        for x, y in shoes:
            seam((x+1,y+10),(x+24,y+13),(x+48,y+13),tone=-34)
            seam((x+22,y+11),(x+24,y+8),(x+32,y+4),tone=-38)
            for i in range(3):
                seam((x+13+i*5,y+1+i*2),(x+18+i*5,y-2+i*2),(x+25+i*5,y-2+i*2),tone=-46)
    px = np.array(master)
    change = np.asarray(layer).astype(np.int16)-128
    change[(px[:,:,3]<230) | (px[:,:,:3].max(axis=2)<53)] = 0
    px[:,:,:3] = np.clip(px[:,:,:3]+change[:,:,None],0,255)
    body = finish(Image.fromarray(px))
    if (nur and outfit == 'city') or (not nur and outfit == 'active'):
        # The blue-grey jacket and navy cap need cool shadows even in warm
        # light. Use the existing navy swatches on the garment ink only.
        pixels = np.array(body)
        cloth = pixels[207:320] if nur else pixels[:106]
        red, green, blue, alpha = cloth.astype('int16').transpose(2,0,1)
        shadow = (red < 100) & (alpha > 0) & (red > blue + (8 if nur else 0))
        cloth[shadow, :3] = [57,50,60] if nur else [49,37,53]
        body = Image.fromarray(pixels)
    if outfit == 'active':
        # Tiny alternating laces already have their own light and dark ramp.
        body.paste(master.crop((0, 448, master.width, master.height)), (0, 448))
    return body

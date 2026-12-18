"""Register the two complete belay stances in the margins of Namrata's sheet."""
from pathlib import Path
from PIL import Image

SOURCE = Path(__file__).resolve().parents[1] / 'art-source/characters/likeness'


def with_belayer(sheet):
    # Namrata occupies x=294..1924. Keep every contact and source pixel
    # intact. The upright 400px drawings share the story cast's y=416 sole.
    assert sheet.size == (2172, 724)
    result = sheet.copy()
    for name, rect, x in [('enrico-belay-v5', (274, 138, 860, 1456), 56),
                          ('supporting-alessia', (186, 105, 750, 1420), 1947)]:
        with Image.open(SOURCE / (name + '.png')) as source:
            body = source.crop(rect).convert('RGBA')
        body.putalpha(body.getchannel('A').point(lambda a: 0 if a < 64 else a))
        width = round(body.width * 400 / body.height)
        body = body.resize((width, 400), Image.Resampling.LANCZOS)
        body.putalpha(body.getchannel('A').point(lambda a: 0 if a < 64 else a))
        result.paste(body, (x, 16))
    return result

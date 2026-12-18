"""Keep the original hall and clips, replacing just the three active drops."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

SOURCE = Path(__file__).resolve().parents[1] / 'art-source/environments/castle-active-routes.png'


def active_routes(hall):
    # Match the authored plate pixel for pixel outside these narrow columns.
    # All unused routes stay rigged. Preserve the third metal clip since the
    # cleaned plate also lifted the green route's hardware.
    mask = Image.new('L', hall.size)
    draw = ImageDraw.Draw(mask)
    for left, top, right in [(694, 201, 766), (861, 193, 936), (1125, 235, 1196)]:
        draw.rectangle((left, top, right, 766), 255)
    mask = mask.filter(ImageFilter.GaussianBlur(2))
    with Image.open(SOURCE) as empty:
        return Image.composite(empty.convert(hall.mode), hall, mask)

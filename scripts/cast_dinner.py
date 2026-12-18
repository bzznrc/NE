"""Turin dinner poses, calibrated in the same 400-pixel adult cells as Vonder."""
from PIL import Image, ImageOps


def register_dinner(directory, poses, register_pose):
    """Keep the original crop, stance and facing together across the shout."""
    dinner = Image.open(directory / 'turin5.png').convert('RGBA')
    reactions = Image.open(directory / 'reaction5.png').convert('RGBA')
    stirring = Image.open(directory / 'stir5.png').convert('RGBA')
    chef = Image.new('RGBA', (768, 432))

    # Each row has one camera scale. Full sprites face left toward the stove
    # and room, except Friso's response and the two direction-aware players.
    def facing_left(sheet, index, row, start, end, feet, adult):
        body = ImageOps.mirror(row.crop((start, 0, end, row.height)))
        register_pose(sheet, index, body, (0, 0, *body.size), end - feet, adult)

    facing_left(chef, 0, dinner, 0, 450, 294, 681)
    # The extended arm and spoon require their own complete drawing. The
    # sole is offset in this cell to leave room for the spoon on the left.
    register_pose(chef, 1, stirring, (0, 0, *stirring.size), 624, 1395, 183)
    register_pose(chef, 2, dinner, (975, 0, 1470, 793), 1217, 681)
    facing_left(poses, 11, dinner, 1470, 1983, 1699, 681)

    # Keep the canonical adult height through the reaction. Both dinner
    # guests share a scale, as in the standing row. The player poses use
    # their own registered scales, including Enrico's full hair and beard.
    register_pose(poses, 12, reactions, (0, 0, 450, 793), 296, 671)
    register_pose(poses, 13, reactions, (450, 0, 975, 793), 779, 699)
    facing_left(poses, 14, reactions, 975, 1470, 1233, 687)
    facing_left(poses, 15, reactions, 1470, 1983, 1711, 687)
    return chef

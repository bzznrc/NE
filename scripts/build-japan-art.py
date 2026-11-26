"""Deterministic extraction of Japan scenery and clean, isolated seated props.
No uploaded personal photographs are included. The editable polygons are retained.
"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter
import numpy as np
from prepare_canoe import remove_painted_paddles
R=Path(__file__).resolve().parents[1]; A=R/'art-source/japan'; O=R/'public/assets/japan';O.mkdir(exist_ok=True)
S=Image.open(A/'background-plates.png').convert('RGB')
boxes={'tokyo-night':(0,0,832,464),'osaka-sushi':(837,0,1672,464),'toya-lake':(0,472,832,941),'toya-farm':(837,472,1672,941)}
for name,box in boxes.items():
 im=S.crop(box).resize((1672,941),Image.Resampling.LANCZOS);im.save(O/(name+'.png'),optimize=True)
# Extract just the seated friends' upper bodies. Tables hide their cut edges.
f=Image.open(A/'seated-study.png').convert('RGBA')
# Coordinates measured on the source study (original image origin 837,0).
def isolated(im,points,box,name):
 m=Image.new('L',im.size);ImageDraw.Draw(m).polygon(points,fill=255)
 out=im.copy();out.putalpha(m);out=out.crop(box);out.save(O/(name+'.png'),optimize=True)
 return out
# Yugo: cream shirt, dark short hair. Nothing from the restaurant travels with him.
yugo=isolated(f,[(386,151),(402,144),(408,140),(413,145),(423,141),(425,146),(440,150),(446,158),(451,166),(448,181),(452,194),(452,215),(450,227),(444,234),(470,238),(482,243),(490,256),(505,286),(509,293),(505,298),(515,327),(518,340),(485,344),(483,337),(455,336),(450,345),(400,346),(382,349),(343,353),(338,343),(338,314),(337,309),(341,287),(347,264),(357,252),(371,245),(394,235),(394,225),(384,224),(376,215),(372,204),(374,198),(378,197),(376,189),(368,178),(368,169),(372,161)],(334,137,522,357),'yugo-seated')
# Natsumi and Naru are a single seated care vignette, not walking sprites.
family=isolated(f,[(532,280),(532,248),(537,221),(541,199),(552,181),(569,169),(589,163),(606,166),(622,175),(635,191),(642,211),(645,231),(651,244),(657,256),(657,263),(661,276),(663,256),(676,248),(691,241),(710,240),(730,246),(743,258),(750,275),(753,290),(750,302),(738,311),(735,321),(736,337),(735,353),(729,359),(711,362),(679,361),(660,358),(649,351),(649,346),(635,349),(617,347),(589,352),(566,359),(548,358),(541,351),(540,338),(537,323),(530,316),(526,310),(530,288)],(524,158,756,365),'natsumi-naru')
# Export real portrait assets from the above art instead of letter placeholders.
for name,im,box in [('yugo',yugo,(30,0,136,135)),('natsumi',family,(5,0,140,145)),('naru',family,(126,75,232,207))]:
 face=im.crop(box);plate=Image.new('RGBA',(182,197),'#67443c')
 face.thumbnail((178,191),Image.Resampling.LANCZOS);plate.alpha_composite(face,((182-face.width)//2,197-face.height));plate.save(O/(name+'-portrait.png'))
# Restore the foreground table, drinks and highchair over the independently drawn seated people.
room=Image.open(O/'osaka-sushi.png').convert('RGBA');mask=Image.new('L',room.size);d=ImageDraw.Draw(mask)
d.polygon([(695,596),(834,596),(834,579),(860,575),(872,585),(895,587),(908,568),(937,567),(948,574),(948,594),(1110,593),(1110,572),(1121,567),(1152,570),(1157,594),(1405,594),(1423,627),(1529,627),(1619,941),(690,941)],fill=255)
# Preserve the baby's tray/rim, not an opaque rectangle over the family.
d.polygon([(1345,652),(1366,647),(1389,661),(1488,675),(1513,666),(1523,682),(1481,701),(1361,680),(1345,671)],fill=255)
room.putalpha(mask);room.save(O/'sushi-table-front.png',optimize=True)
# Canoe: separately masked craft, occupants and paddles. Outside is transparent.
boat=Image.open(A/'canoe-study.png').convert('RGBA');m=Image.new('L',boat.size);d=ImageDraw.Draw(m)
# Hull excluding painted water and splash edges.
d.polygon([(35,98),(43,94),(94,105),(146,113),(219,117),(310,110),(382,96),(442,76),(449,82),(448,126),(440,137),(415,142),(356,149),(294,153),(234,159),(164,164),(101,166),(37,163),(31,152),(31,131)],fill=255)
# Both occupants (with no lake/sky pixels inside the silhouettes).
d.polygon([(122,102),(121,83),(129,63),(142,55),(142,52),(126,48),(117,42),(117,29),(123,25),(120,18),(126,12),(141,11),(155,4),(173,4),(184,10),(191,26),(189,43),(182,54),(170,58),(169,63),(182,72),(194,62),(201,52),(208,53),(214,59),(214,67),(208,74),(194,84),(180,93),(169,91),(168,103),(199,101),(212,105),(219,117),(122,116)],fill=255)
d.polygon([(245,109),(241,86),(246,67),(258,50),(266,48),(257,42),(251,30),(252,16),(260,5),(275,0),(287,0),(302,5),(304,18),(307,26),(303,40),(295,47),(282,53),(291,60),(302,65),(318,53),(332,40),(339,42),(347,48),(346,55),(335,62),(323,71),(310,81),(299,85),(289,81),(287,100),(312,96),(326,98),(334,110)],fill=255)
# Remove paddle shafts crossing the hull; redraw them as independent rotating parts.
base=remove_painted_paddles(boat);base.putalpha(m);base.save(O/'canoe.png',optimize=True)
# A small refined paddle painted once, rotated about its grip at runtime.
P=Image.new('RGBA',(24,132));p=ImageDraw.Draw(P)
p.rounded_rectangle((9,0,15,104),radius=2,fill='#9a5428',outline='#412730',width=1)
p.line((11,3,11,98),fill='#e5b979',width=2)
p.polygon([(8,94),(3,103),(2,117),(7,130),(15,130),(21,118),(20,105),(16,95)],fill='#bc7438',outline='#452931')
p.polygon([(10,98),(7,109),(7,121),(11,128),(13,126),(14,104)],fill='#efbd71')
P.save(O/'paddle.png')
# Authored frame coordinates: no procedural anatomy or different leg designs.
(A/'ASSET_NOTES.md').write_text('''# Japan v0.8 assets\n\nBackgrounds are generated scenery plates with no controllable people or UI.\nSeated friends are isolated illustrated upper-body poses, not walking actors.\nThe mother/toddler vignette is intentionally one fixed seated composition.\nThe canoe body is a transparent masked prop with a separate paddle image.\nIts source illustration and all extraction polygons are retained in build-japan-art.py.\nOriginal personal photos, especially the child photograph, are not redistributed.\n''')
print('Built four Japan plates, seated friends, table occlusion, canoe and paddle.')

# Character source of truth: retain refined cast after rebuilding historical scenery.
import runpy
runpy.run_path(str(Path(__file__).with_name("build-cast.py")), run_name="__main__")

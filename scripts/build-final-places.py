"""Prepare generated scene plates and independent water actors. No private photo is copied.
All masking coordinates are in the canonical 1672x941 frame. The approved walking
atlases are unchanged. The inpaint removes painted actors, not whole scene features.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import cv2
ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'art-source/final-places';OUT=ROOT/'public/assets/final-places'
OUT.mkdir(parents=True,exist_ok=True)

def poly_mask(size,pts):
 m=Image.new('L',size,0);ImageDraw.Draw(m).polygon(pts,fill=255);return m

def save(im,name):
 im.convert('RGBA' if im.mode=='RGBA' else 'RGB').save(OUT/name,optimize=True)

home=Image.open(SRC/'amsterdam-home-source.png').convert('RGB');save(home,'amsterdam-home.png')
canal=Image.open(SRC/'amsterdam-canal-source.png').convert('RGB')
# Precisely remove the foreground painted protagonist. A pavement patch is built
# from real clear paving lower in the SAME generated plate, then gradient blended.
mask=poly_mask(canal.size,[(558,512),(591,513),(617,530),(624,562),(611,575),(625,619),(627,654),(619,676),(626,717),(611,743),(629,782),(651,794),(660,817),(635,830),(602,824),(587,805),(579,785),(563,810),(545,826),(515,825),(498,806),(506,784),(520,765),(531,737),(539,707),(531,694),(520,687),(524,654),(533,624),(543,595),(553,583),(549,566),(551,543)])
# A small clean stone floor strip is scaled in rows to follow the perspective.
base=np.array(canal);patch=base.copy()
texture=np.array(canal.crop((452,845,752,930)))
for top,bot,scale in [(500,560,.64),(560,624,.70),(624,694,.77),(694,771,.85),(771,855,.96)]:
 t=cv2.resize(texture,(300,bot-top),interpolation=cv2.INTER_NEAREST)
 patch[top:bot,452:752]=t
m=np.array(mask.filter(ImageFilter.MaxFilter(11)))
# Feather preserves adjacent people, tree, bike and bollards.
m=np.array(Image.fromarray(m).filter(ImageFilter.GaussianBlur(2))).astype(float)/255
out=(base*(1-m[:,:,None])+patch*m[:,:,None]).astype('uint8')
save(Image.fromarray(out),'amsterdam-canal.png')

beach=Image.open(SRC/'tenerife-source.png').convert('RGB')
# Keep only the surf rider and board, NOT a rectangle of the water behind them.
surfpts=[(1138,400),(1154,405),(1162,416),(1156,427),(1174,440),(1183,451),(1195,455),(1194,461),(1177,459),(1161,449),(1150,452),(1158,464),(1177,483),(1188,494),(1217,498),(1237,502),(1238,510),(1215,515),(1183,516),(1148,514),(1120,510),(1106,504),(1114,496),(1136,496),(1135,486),(1125,471),(1120,455),(1116,443),(1104,445),(1099,450),(1091,446),(1098,437),(1116,431),(1126,421),(1127,411)]
surfcrop=(1088,396,1244,521)
surfa=beach.convert('RGBA');surfa.putalpha(poly_mask(beach.size,surfpts));save(surfa.crop(surfcrop),'nur-surf.png')
# Windsurfer rider is isolated separately from the sail, which is a live geometric
# translucent prop. This prevents blue sea rectangles being carried around.
windpts=[(1508,366),(1517,370),(1522,380),(1518,386),(1522,394),(1524,404),(1518,418),(1513,430),(1511,438),(1523,441),(1522,446),(1505,447),(1500,440),(1499,430),(1494,434),(1490,441),(1482,445),(1476,441),(1482,436),(1487,423),(1491,412),(1486,405),(1485,396),(1476,394),(1470,387),(1457,382),(1455,377),(1460,375),(1477,384),(1495,385),(1501,378),(1500,371)]
wa=beach.convert('RGBA');wa.putalpha(poly_mask(beach.size,windpts));wa=wa.crop((1451,360,1528,451))
# Short fair hair in the game's Enrico palette, without changing pose proportions.
a=np.array(wa);yy,xx=np.indices(a.shape[:2]);hair=(yy>7)&(yy<19)&(xx>50)&(xx<68)&(a[:,:,3]>0)&(a[:,:,0]<130)
a[hair,:3]=np.array([164,119,67]);wa=Image.fromarray(a)
save(wa,'enrico-windsurf.png')
# Erase both original water actors using nearby wave bands at the same depth.
b=np.array(beach);mask1=poly_mask(beach.size,surfpts).filter(ImageFilter.MaxFilter(17))
mask2=poly_mask(beach.size,[(1380,240),(1567,240),(1567,468),(1380,468)]).filter(ImageFilter.GaussianBlur(3))
source=b.copy()
# Depth-matched clean water, translated horizontally, preserves horizon and waves.
source[230:475,1360:1600]=cv2.resize(b[230:475,1248:1375],(240,245),interpolation=cv2.INTER_NEAREST)
source[380:535,1080:1270]=b[380:535,870:1060]
m=np.maximum(np.array(mask1),np.array(mask2));m=np.array(Image.fromarray(m).filter(ImageFilter.GaussianBlur(2))).astype(float)/255
b=(b*(1-m[:,:,None])+source*m[:,:,None]).astype('uint8')
save(Image.fromarray(b),'tenerife-beach.png')
# Asset masks are retained for future deliberate touch-ups.
mask.save(SRC/'canal-person-removal-mask.png');mask1.save(SRC/'surf-isolation-mask.png');mask2.save(SRC/'wind-removal-mask.png')
print('Prepared 3 scene plates and 2 transparent water actors.')
# Tighten the water-actor matte by rejecting the blue water between limbs.
def remove_water(im):
 a=np.array(im.convert('RGBA'));r=a[:,:,0].astype(float);g=a[:,:,1].astype(float);b=a[:,:,2].astype(float)
 water=(b>r*1.12)&(g>r*1.05)&(b>100)
 a[water,3]=0
 # Do not retain disconnected isolated wave pixels outside the silhouette.
 n,l,stats,c=cv2.connectedComponentsWithStats((a[:,:,3]>0).astype('uint8'))
 for i in range(1,n):
  if stats[i,cv2.CC_STAT_AREA]<10:a[l==i,3]=0
 return Image.fromarray(a)
su=remove_water(surfa.crop(surfcrop))
# Trim loose foam outside the board; the game's wake is a separate live layer.
sa=np.array(su);yy,xx=np.indices(sa.shape[:2]);sa[(yy>96)&(xx<35),3]=0
save(Image.fromarray(sa),'nur-surf.png')
windpts=[(1510,366),(1524,367),(1530,374),(1531,386),(1525,392),(1534,397),(1535,417),(1528,430),(1513,433),(1507,440),(1501,451),(1489,453),(1487,448),(1491,435),(1496,425),(1490,435),(1481,451),(1471,452),(1469,448),(1478,437),(1484,421),(1494,412),(1511,409),(1510,401),(1493,399),(1480,392),(1469,387),(1469,380),(1479,383),(1493,391),(1508,391),(1506,383),(1507,375)]
wa=beach.convert('RGBA');wa.putalpha(poly_mask(beach.size,windpts));wa=remove_water(wa.crop((1465,360,1540,458)))
a=np.array(wa);yy,xx=np.indices(a.shape[:2]);hair=(yy>6)&(yy<22)&(xx>42)&(xx<67)&(a[:,:,3]>0)&(a[:,:,0]<150)&(a[:,:,1]<95)
# Use multiple value levels for short, fair hair rather than a flat pasted patch.
v=a[:,:,:3].mean(axis=2)
for q,color in [(v<50,[127,84,45]),((v>=50)&(v<85),[174,124,64]),(v>=85,[217,171,94])]:a[hair&q,:3]=color
a[(xx<18)&(yy>55),3]=0
wa=Image.fromarray(a);d=ImageDraw.Draw(wa)
d.line([(45,22),(52,22),(54,25)],fill=(104,68,43,255),width=1)
save(wa,'enrico-windsurf.png')
print('Water pixels removed from actor mattes; Enrico has short fair hair and fine brown rims.')

# Character source of truth: retain refined cast after rebuilding historical scenery.
import runpy
runpy.run_path(str(Path(__file__).with_name("build-cast.py")), run_name="__main__")

"""Compose actual host scale evidence. Does not edit any runtime artwork."""
from pathlib import Path
from PIL import Image, ImageDraw
import json, os

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/os.environ.get('NE_SCALE_OUTPUT','tests/results/minimal/scale')
report=json.loads((OUT/'report.json').read_text(encoding='utf-8'))
ORDER=['modena-2019','windsor-town','windsor-long-walk','turin-square','turin-apartment','wembley-olympic-way','vonder-apartment','vonder-common','castle-garden','castle-top-rope','tokyo-night','osaka-sushi','toya-lake','toya-farm','amsterdam-canal','amsterdam-apartment','tenerife-coast']

def compose(rows, columns, title, description, filename, page_prefix):
    tile_width=300 if columns==6 else 420
    tile_height=round(tile_width*941/1672)
    row_height=tile_height+44
    width=columns*(tile_width+8)+16
    sheet=Image.new('RGB',(width,60+row_height*len(rows)),'#f0e8dc')
    draw=ImageDraw.Draw(sheet)
    draw.text((12,10),title,fill='#44393a')
    draw.text((12,29),description,fill='#44393a')
    for row,(scene,captures) in enumerate(rows):
        y=60+row*row_height
        draw.text((12,y),scene,fill='#44393a')
        for col,capture in enumerate(captures):
            image=Image.open(ROOT/capture['file']).convert('RGB')
            image.thumbnail((tile_width,tile_height),Image.Resampling.LANCZOS)
            x=12+col*(tile_width+8)
            sheet.paste(image,(x,y+18))
            draw.text((x,y+tile_height+22),capture.get('label',capture.get('who','seated family')+' / '+capture.get('depth','chair fit')),fill='#44393a')
    sheet.save(OUT/filename,quality=93)
    for start in range(0,len(rows),4):
        bottom=min(len(rows),start+4)
        page=Image.new('RGB',(width,60+(bottom-start)*row_height),'#f0e8dc')
        page.paste(sheet.crop((0,0,width,60)),(0,0))
        page.paste(sheet.crop((0,60+start*row_height,width,60+bottom*row_height)),(0,60))
        page.save(OUT/f'{page_prefix}-{start+1:02}-{bottom:02}.jpg',quality=95)

primary=[]
mirrored=[]
for scene in ORDER:
    captures=[capture for capture in report['captures'] if capture['scene']==scene]
    ordinary=[capture for capture in captures if capture.get('facing','right')=='right' and capture.get('depth','seated') in ['far','middle','near','seated']]
    left=[capture for capture in captures if capture.get('facing')=='left' and capture.get('depth') in ['far','near']]
    primary.append((scene,ordinary))
    if left:mirrored.append((scene,left))
compose(primary,6,'ACTUAL PHASER RUNTIME / natural-scale review / 17 settings','Nur far / middle / near, then Enrico. Fixed Osaka seating; whole-craft Toya. Posed inspections, not traversal proof.','all-17-calibration-sheet.jpg','calibration-scenes')
compose(mirrored,4,'MIRRORED SILHOUETTE REVIEW / actual runtime','Nur far / near, Enrico far / near. Inspect contact pivots and clearance, not invented walking angles.','mirrored-scale-sheet.jpg','mirrored-scenes')

if os.environ.get('NE_SCALE_CURRENT_ONLY') == '1':
    print('Composed current 17-scene and mirrored review sheets; historical comparison not requested.')
    raise SystemExit(0)

old=ROOT/'tests/results/polish-scale'
changed=['modena-2019','windsor-town','windsor-long-walk','wembley-olympic-way','vonder-apartment','vonder-common','tokyo-night','amsterdam-canal','amsterdam-apartment']
comparison=[]
for scene in changed:
    depth='middle' if scene in ['windsor-long-walk','wembley-olympic-way','vonder-apartment','vonder-common','amsterdam-apartment'] else 'far'
    comparison.append((scene,[
        {'file':(old/f'{scene}-nur-{depth}.png').relative_to(ROOT).as_posix(),'label':f'Before / {depth}'},
        {'file':(OUT/f'{scene}-nur-{depth}.png').relative_to(ROOT).as_posix(),'label':f'Current / {depth}'},
        {'file':(old/f'{scene}-nur-near.png').relative_to(ROOT).as_posix(),'label':'Before / near'},
        {'file':(OUT/f'{scene}-nur-near.png').relative_to(ROOT).as_posix(),'label':'Current / near'},
    ]))
compose(comparison,4,'BEFORE / CURRENT / adult calibration against the same illustrated environment','Corresponding accessible depths; canal uses its safer corridor. Original backgrounds and source atlases preserved; live actor projection recalibrated.','before-after-scale.jpg','before-after-scenes')
print('Composed 17-scene primary, mirrored and measured before/after review sheets.')

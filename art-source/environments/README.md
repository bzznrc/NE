# Retained environment art

- places-master.png: v0.6 Windsor / Long Walk / Turin square / old interior.
- london-plates-v07.png: four background-only London plates: Olympic Way,
  Vonder apartment, common room, indoor Castle top-rope hall.
- turin-glass-table-v07.png: replaces the old Turin interior.
- castle-garden-v07.png: London Castle arrival space.
- castle-interior-route-v4.png: current Castle hall. Its center panel follows
  the room geometry and joins the full rope-corrected side walls without the
  old rectangular crop seam. Main and zoom share this one texture. Deterministic
  composition recipe: castle-route-production.json.
- castle-interior-sparse-v2.png: selected clear central-wall source; the earlier
  sparse side-wall treatment is superseded. Built-in prompt: castle-sparse-production.json.
- Earlier Castle rope/registered/closeup sources remain historical provenance.

Run scripts/build-environments.py to rebuild the runtime plates, or add
--castle-only to compile just the current Castle master. Physical runtime formats
follow src/content/runtimeImageFormats.ts. These contain
no protagonist sprites or game UI. Real photographs supplied as references are
not included here. Maintain 1672x941 output and recalibrate two scene-scale anchors
if the composition changes. Do not paint live characters into the background.

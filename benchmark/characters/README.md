# Nur & Enrico · Character study 01

Open [the review page](index.html) locally. Choose a scene and switch between Release and Study at the same camera and actor positions. The image opens at 1672 × 941. The page also works offline.

[Enrico](art/enrico-master.png) · [Nur](art/nur-master.png) · [Pose and expression sheet](review/poses.png) · [Left walk](review/walk-left.webm) · [Right walk](review/walk-right.webm)

## Character specification

- **Scale.** Enrico is 170 cm. Nur is 150 cm. At a shared depth, set their visible crown-to-sole heights to 222 and 196 logical pixels before scene perspective. The two-pixel density atlas rounds the exact ratio to 444 and 392 pixels. Apply perspective once. Fede shares Nur’s height.
- **Shape.** Aim for roughly 3.35 full heads for Enrico and 3.5 for Nur, measured from crown to chin. Keep a little space at the neck and between the shoes. Read the silhouette first, then the expression. Preserve the same hand, shoulder and shoe weight across the cast.
- **Likeness.** Give Enrico a high swept sandy wave, dark rounded frames and short, light stubble with room for the mouth. Give Nur an espresso bob just clear of the shoulders, a soft centre part, thin bronze frames, open almond-shaped eyes and pearl drops. Keep the nose, glasses bridge and jaw stable. Vary eyebrows, lids and lip corners before widening a smile.
- **Colour and marks.** Use warm coffee contours, around 2–3 pixels at a 240-pixel adult height, with finer interior marks. Group hair into broad locks. Use one main shadow plane and a narrow occlusion shade under hems, hair and jaw. Keep highlights local to the material. Reserve the brightest ivory for a few accents. Check glasses and mouth at the far and near floor positions.
- **Movement.** Reuse the complete standing source through the walk. The existing compiler produces four moving cells and one rest cell. The existing eight-step cadence advances by distance and mirrors the whole figure. Seat and phone poses use independent complete drawings. Register seated poses at the cushion and inspect shoes against the floor and table legs.
- **Delivery.** Keep transparent source PNGs. Reduce uniformly from the source with alpha-aware resampling. Use the existing 352 × 512 raster cells, sole pin (176, 492) and seat pin (176, 372). Never quantize the colours or enlarge a downsampled drawing for a pixel effect.

## Review findings

The local release snapshot is commit `3cfe39a`, the shared HEAD and origin/main at the start of the study. The earlier uncommitted cast changes are separate. The study uses release backgrounds, controls, dialogue, music, staging, sprite selection and scene scale. The built-in imagegen tool supplied [the drawings and prompt record](source/prompts.json). The final standing pair is [standing.png](source/standing.png). The earlier master and pose study are retained as source references for the later drawings.

At 1672 × 941 the release renderer’s nearest sampling can drop parts of thin spectacle rims and produce uneven diagonal lines at fractional scales. The study uses high-quality canvas reduction for its own high-density bodies and pre-sizes the dialogue busts to the existing 82-pixel slot. The Phaser surface, room paintings and UI renderer stay unchanged. No colour grading, palette conversion, posterization or pixel filter is applied to the sprites. The game’s existing light overlays remain.

The study includes all 16 active Vonder guests, the five diners at Harukoma, and the two playable characters in Modena. Painted background patrons stay in the original environment. Yugo’s secondary gestures and the family’s translator, care and sushi-theft animations keep their existing registered source art. The phone drawings and five expressions are reusable studies. The happy bust is used in the dialogue slot. Other scenes and cutaways keep release artwork.

## Local reproduction

From the repository root with the usual dependencies and private login configuration, run these commands in separate terminals.

```powershell
node --experimental-strip-types benchmark/characters/preview.mjs
```

Open [the local study](http://127.0.0.1:4196/?study=1) and use Journey. Alt+B switches the artwork. The production plugin is loaded only by this local script. It builds a snapshot under the ignored test directory and serves the art on loopback. The normal game build has no dependency on this folder.

```powershell
python benchmark/characters/register.py
node --experimental-strip-types benchmark/characters/capture.mjs --filters
node --experimental-strip-types benchmark/characters/proof.mjs
```

The first command regenerates the PNG atlases using the project's character compiler. The capture uses Journey, real conversation and movement keys, and checks matching placement on both sides. The last command builds the proof sheet, decodes both recordings and tests the local gallery. The two walking clips are silent captures of the gameplay canvas.

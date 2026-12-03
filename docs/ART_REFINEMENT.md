# NE art refinement — 26 November 2026

This defines the shared pixel style. [LIKENESS_PASS.md](LIKENESS_PASS.md) is the
latest hair, glasses, wardrobe and helmet brief; [LIKENESS_SOURCES.md](LIKENESS_SOURCES.md)
indexes its versioned whole-pose edits and exact prompts. It supersedes the
earlier push toward higher facial detail in CHARACTER_STYLE.md. Story, identities,
17 settings, 18 memories, save schema and calibrated world sizes stay authoritative.

## Visual target

An intimate, warm pixel story game, one step toward the restraint of *To the
Moon*. Use that reference for readable abstraction and quiet expression, not
copied characters, costumes or scenery. The existing painted locations anchor
the palette and atmosphere.

- Characters read as small people in a place. Reduce oversized, glossy animoji
  eyes, sculpted cheeks, individual hair strands, shine and tiny fabric marks.
  Use modest eyes, simple noses/mouths, grouped hair, and calm adult proportions.
- Draw deliberate stepped edges and compact colour clusters, with a dark warm
  contour and two or three broad values per material. No gradient airbrushing,
  plastic skin, specular eyes or fuzzy pixel filters over detailed illustration.
- Preserve likeness through silhouette, hair, glasses, beard, complexion and
  outfit shape. Nur has dark hair and round glasses; Enrico has fair wavy hair,
  beard and finer brown rims. Yingruo is a black-haired woman without facial hair.
  Flora is short blonde; Namrata has dark curls/glasses. Naru is a toddler.
- All sheets share the same abstraction, contrast and edge treatment, including
  portraits, seated meals, climbing, reaching, canoe and water sports.
- Preserve transparent negative space and whole connected figures. Keep source
  pose geometry/contacts where possible; measure and register any changed pose.
  One fixed scale per sheet, one SceneScale calculation, identity height once.

## Required model coverage

Nur and Enrico need six active walking/idle/seated floor atlases: everyday,
city and sports for each. Waterwear is represented by their complete canoe,
surf and windsurf drawings rather than unused walking atlases. Portraits,
registered meal/carrying poses and dedicated naturally held controller, book
and ice-cream drawings cover the actual scene actions. Source water wardrobes,
retired rear-climb sheets and Amsterdam reaching art remain provenance, not
additional runtime variants. The player-controlled climb uses connected shaped
limbs at actual contacts, with Enrico's dedicated whole belay pose. Supporting
roles need only their actual scene poses: Castle climbing/belaying expressions,
Friso cooking, Turin's seated protagonists, Osaka eating/phone/care, and toddler Naru.
Do not build unused wardrobes. Existing unidentified Graduates and belayer retain
their bindings and pending-reference status; do not invent visible identities.

## Motion language

Clear held poses and purposeful changes are preferable to smoothing. Walking
must have an unmistakable alternating step and grounded shoes without sliding,
thigh-width changes or garment seams. Sitting uses complete bent-body drawings.
Climbing follows independent load/reach/settle actions while other contacts stay
planted, with smooth whole-body support and a short rope-caught fall. No body crossfades, pasted face patches,
rotated walking fragments for climbing, or moving parts that separate at joints.
Props remain on measured palms/grips; the one translation phone stays singular.

## Exploration and interface

Keep centered titles/subtitles and quiet Journey. Place travel `<` and `>` at
fixed left/right screen positions in every setting, visibly larger, with their
pointer targets on the visible marks. Any extra branch needs a distinct available
position without reversing direction. Ordinary interactions use clear white
rings; activities use a central dot. Remove labels/tooltips above points.
Separate crowded marks with consistent readable spacing and keep each mark tied
to its actual action/approach. Preserve keyboard access and small-window fit.

Open walkable pavement/floor where the painting supports it. Amsterdam needs a
usable foreground promenade, not a six-pixel corridor. Respect water, railings,
furniture and painted near people; review full silhouettes and both facings.

## Castle wall

Preserve the exact hall composition, geometry and lighting. Keep the original
dense decorative side walls and a sparse irregular central route. Draw the same
16 rounded, colored playable holds in both room and zoom.
Correct each
painted top rope to two floor-reaching strands passing through its top clip;
remove the floating bottom loops. Scripted friends keep their independent live
ropes and actual body contacts. The optional protagonist activity uses Nur's four
independent limbs with holds and Enrico belaying on the top rope. Its 1.9x view
samples the exact [411,330,880,495] rectangle of the same hall texture, so a switch
of view cannot rearrange the wall or introduce a different set of holds.

## Acceptance and evidence

Inspect fresh source contacts, runtime-size captures and motion recordings for
all outfits, seating, scripted roles and sports in localhost and portable builds.
Use this brief as the reference in prompts and review notes. Run check, build and
build:portable, then actual browser routes. Record remaining reference-dependent
gaps candidly. Test totals establish behavior, not aesthetic approval.

## Implementation and review records

- [Selected assets and exact built-in imagegen prompts](ART_REFINEMENT_SOURCES.md)
- [Cast and animation](ART_REFINEMENT_CAST.md)
- [UI and exploration](ART_REFINEMENT_UI.md)
- [Castle wall and camera](ART_REFINEMENT_CASTLE.md)
- [Complete Turin arrival](ART_REFINEMENT_ARRIVAL.md)
- [Final verification and limits](TEST_REPORT.md)

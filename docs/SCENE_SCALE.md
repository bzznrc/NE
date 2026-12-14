> Current story/gameplay authority: [V2 implementation](V2_IMPLEMENTATION.md) and
> [story-script-v2.yaml](../src/content/story-script-v2.yaml). Earlier route,
> dialogue and timing-activity descriptions below are historical where superseded.

# Human scale: one calibration, measured against the illustration

The latest [declutter pass](DECLUTTER_PASS.md) retires the Amsterdam placement
staging described historically below. Its floor calibration is unchanged. The
new Long Walk reading body uses the existing city seated registration and floor
scale, with an explicit bench seat/approach in ReadingAppearance.ts.

Current navigation/camera refinements are documented in
[ART_REFINEMENT.md](ART_REFINEMENT.md), [UI/exploration notes](ART_REFINEMENT_UI.md)
and [Castle notes](ART_REFINEMENT_CASTLE.md). Amsterdam now has a connected
foreground promenade; the historical six-pixel lane below is superseded.
The Castle camera samples a registered rectangle directly from the room's wall
texture. Both views draw the same holds at the same world coordinates.

`src/systems/SceneScale.ts` is the only scale calculation. Each scene supplies
one `SceneCalibration` in `src/content/scaleProfiles.ts`. Floor, seated and water
renderers use that calculation; there is no second depth curve or copied F4 guide
height to drift out of sync.

For contact Y, let `t = clamp((Y - far.Y) / (near.Y - far.Y), 0, 1)`.
The upright-equivalent adult height is `far.height + t * (near.height - far.height)`.
Divide by the canonical 208 px source-body reference to obtain the uniform scale.
Nur's208 and Enrico's222 registered logical bodies preserve their stable
relative height. Equipment, shadows, movement speed and distance-based stride
use the same actor/contact scale; neither sail height nor a crouched pose's
visible bounding box defines human height. Preserve aspect ratio and pivots.

A flat painting does not contain an exactly recoverable camera. Author two
plausible adult heights against nearby people, doors, chairs or counters, at
comparable depth. Do not compare a foreground adult to a distant crowd or a
middle-room adult to a much closer cabinet. These are inspectable illustration
measurements in pixels, not claims about anyone's real height in metres.

## Current floor calibration

Notation: `Y:height` is contact depth and upright-equivalent adult height in the
1672 x 941 artwork. Measurements are approximate. The source profile holds the
inspectable X position, label and reference rationale used by F4.

| Setting | Far -> near | Local evidence and decision |
| --- | --- | --- |
| Modena | 670:165 -> 900:255 | Painted adults about 145-155 px at feet 615-645. The old 129 px live adult at Y695 was smaller despite being closer; now 175 px. Retain the foreground cafe/table fit. |
| Windsor town | 680:140 -> 900:260 | Arcade doors about 185 px high at floor Y720 imply an adult around 150 px. Rear actors were too small. |
| Windsor Long Walk | 575:70 -> 905:305 | Bench seat about 65 px above the path near Y790 implies a roughly 220-235 px adult there. The old actor was about 164 px there; now 223 px. |
| Turin square | 715:127 -> 905:246 | Arcade openings about 170 px at floor Y725, with smaller visitors farther behind. Existing calibration retained. |
| Turin apartment | 570:268 -> 905:335 | Tall balcony doors about 425 px at floor Y545; glass table roughly 175 px above its floor. Existing adult/table fit retained. |
| Olympic Way | 715:55 -> 905:250 | The lower stadium entrance doors are about 65 px high at Y710. Near planters are about 100 px high at Y875. The playable paving begins in front of the steps. |
| Vonder apartment | 665:300 -> 905:390 | Kitchen counter about 170 px near floor Y640. Middle adult is about 339 px at Y770. Both couch poses share the floor scale with hips set on the cushions and shoes near the rug. |
| Vonder common room | 650:220 -> 905:400 | Rear door about 270 px at floor Y645 and foreground chair backs about 230 px. Modest increase at both ends. |
| Castle garden | 655:148 -> 905:240 | Foreground bench about 120 px, distant entrance door about 160 px. Existing local fit retained. |
| Castle top rope | 775:190 -> 910:280 | Low bench and wall-base cubbies establish adult scale. Existing floor retained; the very tall wall is not a room-height door. |
| Hanoi / Concon House | 708:210 -> 900:280 | Both actors use the shared 239 px upright-equivalent seating plane, with hips on the top step at Y726 and soles near Y795. |
| Osaka | 700:270 -> 900:320 | Fixed seated composition uses the separate chair plane below. Floor calibration retained. |
| Toya lake | 568:122 -> 835:208 | Pier posts and the craft waterline establish depth. Whole-canoe projection retained. |
| Toya farm | 670:153 -> 905:247 | Cafe doorway about 160 px at floor Y560; distant festival adults about 55 px at feet Y525. Existing hierarchy retained. |
| Amsterdam canal | 700:215 -> 925:300 | Nearest painted adult about 213 px at feet Y700. At Y800 the old 208 px live adult was smaller; now 253 px. |
| Amsterdam apartment | 620:310 -> 920:400 | Bookcase about 420 px at floor Y620; middle kitchen worktop about 200 px at floor Y700-735. Nearby adult now about 340-345 px. The cabinet ending at Y941 is much closer. |
| Tenerife sand | 730:145 -> 925:229 | Painted standing beachgoer about 110 px at feet Y680. Live adult at Y755 already about 156 px; natural hierarchy retained. |

Nine floor profiles changed in this pass. Other profiles stayed because their
local comparisons already worked; uniform inflation would damage those scenes.
The JSON measurements include before/after heights evaluated at the same current
sample coordinates, independent of any change in capture position.

## Contact planes and attached equipment

Only add a plane when artwork requires it. Each uses the same two-anchor rule:

- **Chair:** Modena uses 205.5 px and Osaka 298 px upright-equivalent adults,
  constant across their fixed pelvis contacts. Do not sample a seated pelvis Y
  as a floor foot; retain chair registration and the table foreground mask.
  Osaka's current whole-pose contacts meet the painted table and the separate
  high-chair tray. JapanStage clips the existing foreground to the actual wood,
  glasses and near tray; MealAppearance's source-space clearances keep the
  sushi plate/reaching hand visible without drawing body fragments. Remeasure
  these clearances if the coordinated family source changes.
- **Wall:** Castle uses 190 px throughout the vertical route, matching the adult
  at its floor base. This replaces the old 178 px wall reference. Ascending does
  not shrink the body; body, hands, feet, holds and rope share route contacts.
- **Boat:** Toya uses Y568:122 -> Y835:208. Scale one canoe, both occupants,
  paddles and wake contacts together. No ordinary walking body goes on water.
- **Board:** Tenerife uses Y445:96 -> Y630:158, distinct from the beach plane.
  Pose metadata supplies upright-equivalent body height. The sail is excluded
  from human measurement; body and equipment remain one transformed rig.

`activityContactScale(sceneId, plane, contactY)` selects these profiles. Do not
add a per-person correction inside a scene renderer. Fix the authored environment
measurement or the pose's declared source measurement instead.

## Safe routes include the silhouette

Feet are the navigation origin, but heads and hair extend sideways. Inspect both
mirrored views at the back and front of the permitted lane, including arrivals.
Restrict access around nearby painted faces, bodies, furniture, plants and water
where no proper foreground mask exists. Natural foreground occlusion of much
farther people can still occur; zero overlap with every distant painted pixel
would be an incorrect and unusable restriction.

The larger Modena actors use a 15 px lower arrival to preserve comfortable crowd
clearance. Amsterdam now uses the broad clear foreground paving, connected to a
rear approach between painted visitors. Its forty-node graph spans 286px
horizontally and 132px vertically. Both full silhouettes and mirrored facings were
reviewed. The unsafe near-couple point (572,812) remains excluded; foreground
actors can naturally occlude more distant lower legs without covering faces.
Flowers, bollards, bicycles, railings and water remain protected. Saved positions
outside the polygon fall back to the safe arrival, preserving memories and visits.
The follower continuously steps into available space at the promenade boundary.
No background retouch or new occlusion layer was needed.

## Repeatable visual review and scene procedure

1. Measure rear/near human references on the actual clean background. Choose
   conservative accessible floor bounds and inspect silhouette width too.
2. Enter `far`, `near` and `reference` in `scaleProfiles.ts`. Put X/label directly
   on these anchors; F4 reads them. Add a chair/wall/boat/board plane only where
   needed. Scene registration validates each profile once.
3. Set scene and companion arrivals, interactions and obstacles in the world's
   content module. Register its stable ID/assets without changing story order.
4. Choose the scene outfit in `src/actors/CharacterAppearance.ts`; preserve the registered
   identity/body bounds. Attach an optional activity via
   `src/activities/settings.ts`, using its existing shared timing controller.
5. Check F3 safe geometry and F4 contact points/heights at arrival and at rear,
   middle and near accessible positions. Review both protagonists and both
   mirrored sides. Check the seated/activity contact separately.
6. Run `npm run test:scale`, `npm run test:contact-scale` and the relevant core,
   art and activity tests, then inspect the actual localhost host.

The preceding scale pass's `node tests/review_scale_polish.mjs` captured **169 actual Phaser/Vite runtime
images across all 17 settings**, with **18/18 inspection checks** and no page
errors or missing assets. Each scene uses a fresh page with a test-only schema-6
fixture installed before Game starts; pagehide cannot overwrite the next fixture.
The `?review=scale` pose probe changes only renderer fixtures, never story actors,
memories, visits or saves. Osaka is fixed seating; Toya captures one whole canoe.
The canal sampler includes Navigation nodes as well as the coarse grid, including
the broadened promenade and its rear approach. Current tooling uses `NE_SCENE=scene-id` to refresh
one scene; the historical captures retain their original labels.

`python scripts/compose-scale-review.py` makes primary, mirrored and before/after
sheets in `tests/results/minimal/scale/`. All five primary pages and all four
mirrored pages were inspected, together with full-size crowd, furniture, canal
and apartment views. The parent independently reviewed the three before/after
pages and full canal/apartment views. Original backgrounds and source atlases
were preserved; live actor projection was recalibrated.

These are explicitly labelled **posed inspections, not traversal or animation
proof**. Keyboard/pointer smoke routes and recordings cover ordinary play
separately. `measurements.json` records current anchors, original anchors,
three measured painted-adult regressions and sampled before/after body heights.
`scripts/test-scale.mjs` and `test-contact-scale.mjs` protect interpolation,
clamping, scale hierarchy, arrivals, contact registration and the observed unsafe
canal point. They cannot prove artistic quality; inspect the images after edits.

## Higher-detail cast update

The new art uses2x raster cells352x512, with the same176x256 logical registration
and208/222 logical heights. drawCharacter normalizes source density; environment
anchors, movement speed and collision geometry do not grow with texture resolution.
Fixed meal actors use uniform projection from MealAppearance's registered seats, and
new canoe/water drawings retain explicit hull/board/grip contacts. Static painted
crowds and approved backgrounds are preserved. Review the current runtime captures
under tests/results/models alongside the previous calibrated comparison sheets.

Dedicated seated drawings now occupy atlas cell9 in all eight outfits. Their
complete bodies share one uniform scale per person and authored seat-contact pins
at logical (88,186); the normal ground reference stays (88,246). Neither sitting
pose bounds nor individual limbs are stretched to fit a chair. Existing chair
plane calibration and actor relative heights remain unchanged.

## Climbing close-up

The activity camera magnifies a dedicated central wall crop by 1.9x and remains
fixed while the complete body visibly ascends. The crop has native screen detail;
its exact inverse downsample is part of the normal hall artwork. This render transform leaves the wall-plane 190px
reference, canonical 208/222 logical heights, simulation contacts and saved player
position unchanged. Score/cues/Journey render outside this transform. The body's
154px ascent and rear-view animation advance from the same successful cue progress.
No authored route holds are rendered at this stage. Complete frames share one
sheet scale and a registered pelvis; never refit each pose's visible bounds to an
adult height. Runtime applies the 208/222 relative-height factor once, independent
of raised arms/bent knees. There is no additional sizing fix or live rope.

## Scripted contacts inside existing rooms

SupportingCharacters owns physical height factors (Yingruo/Friso 232, Namrata/
Flora 208; protagonist references remain Nur 208/Enrico 222). definePoseSheet in
supportingArt normalizes a measured upright-equivalent source reference to 208
logical pixels. The shared scene/contact scale multiplies that by the identity
height factor exactly once. The source reference stays fixed across a pose set;
raised arms, a squat, a bent knee or a sail never define a new human height.

Castle uses the existing 190px wall plane and ordinary calibrated floor for
belayers. A harness pin anchors a suspended actor; each source pose supplies its
own hand/device/feet pins. Four Flora holds remain FIXED on the wall while her
expression changes. Belay rope goes through the actual device and brake hand;
an open gesturing hand is not treated as a rope grip. Missing belayer artwork is
explicitly pending. F3/F4 include supporting contacts and missing-art positions.

Turin's near/far chairs have explicit pelvis contacts and floor-depth references
in SupportingCharacters. Whole seated cell 9 drawings are uniformly projected;
the unchanged glass tabletop forms a static foreground mask for the far seat.
Friso's source spoon contact is measured against the actual stove pan; his feet
remain at (200,625). No character-height fudge compensates for a low hand pose.

Osaka keeps one 298px upright-equivalent chair plane. MealAppearance registers
all five identities, preserving the coordinated Natsumi/toddler pose; Nur sits
next to Natsumi so one phone crosses only their shared part of the table.
Amsterdam uses the existing floor corridor, full reaching poses and shared
UNPACKING_CONTACTS. The object stays on the measured palm before a final release
under 50 world pixels onto the reachable table corner. No long prop flight to the
remote sideboard is used, and the Modena photograph is placed last.

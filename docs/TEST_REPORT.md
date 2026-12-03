# NE visual and V2 verification

## Background and prop lifecycle review - 3 December 2026

- Reviewed all 17 background paintings and repaired 11. The Modena retouch
  restores the pedestrian's leg and the café patron next to the railing.
  The other repairs remove crop seams at the edges of ten plates, including
  Osaka and both Toya settings. Decoded comparisons bound the edits to their
  measured regions and confirm the Castle climbing view retains its exact crop.
  [Modena before and after](../tests/results/deep-pass/modena/goblet-before-after.png)
  · [All background plates](../tests/results/final-backgrounds/plate-review/all-17.json)
- The viewport margins use the clean scenery draw, with shadows and dialogue
  shading layered separately. Wide and tall windows soften the outer edges.
  Edge verified that dialogue and Journey reuse the same margin artwork and
  that the Modena walkway returns pixel-for-pixel after movement.
  [Offline framing checks](../tests/results/deep-pass/offline-ui/report.json)
  · [Modena movement comparison](../tests/results/deep-pass/modena/browser-report.json)
- Released props use a three-second fade on the active scene clock. Held items
  remain visible while in use. The Long Walk book stays closed in Enrico’s
  hands until he stands and stows it. The Toya cones stay visible until
  movement or a new interaction resumes exploration. Modena’s beers stay on
  the table through the dialogue and standing animation, then fade.
  [Prop timing in Edge](../tests/results/deep-pass/props-story/story-report.json)
  · [Journey and replay](../tests/results/deep-pass/held-prop-navigation/report.json)
  · [Release verification](RELEASE_VALIDATION.json)

## Final interface and temporary prop fades - 3 December 2026

- Click-to-walk uses the native arrow cursor without a floor marker. Route
  chevrons, book and replay controls, choices, Journey and activity buttons
  share their corner radius and palette. Scene choices have equal visual
  weight, and activity choices have a brighter glow inside the button.
  [Offline UI review](../tests/results/final-ui/portable/report.json)
- Completed-save checks traversed all 18 route stops. The five minigames
  kept their contextual hints and accepted real Start, Again and Leave clicks
  at 1440 × 736 and 640 × 440. [Route check](../tests/results/final-ui/all-choices-portable/report.json)
  · [Activity check](../tests/results/final-ui/activities/report.json)
- Temporary story props use three-second fades at the end of their cues.
  Pixel samples confirm the Modena beers clear while the candle and tabletop
  stay intact. The Osaka translation handset also clears from the table.
  [Prop timing and pixel checks](../tests/results/final-ui/props/report.json)
- Nur's eyes use the established pupil shapes across all four complete Osaka
  poses. The retouch is confined to the interiors of her lenses.
  [In-game eye comparison](../tests/results/final-ui/osaka/browser-eye-comparison.png)
  · [Release verification](RELEASE_VALIDATION.json)

## Choice availability and Hanoi - 3 December 2026

- Available choices return on each visit, even with completed conversations and
  activities in the save. Finishing a choice removes it for the current visit.
  Ordinary returns skip openings already watched. The replay button restarts the
  same stop, including its authored opening when present.
- The [desktop choice audit](../tests/results/all-choices/production/report.json)
  and [compact offline audit](../tests/results/all-choices/portable/report.json)
  used a fully completed schema 6 save across all 18 route stops. They checked
  painted labels and pointer targets, both travel arrows, book and replay
  controls, and entry to all five activities. Quiet scenes retain navigation.
- Hanoi takes the former Tokyo route slot. Both characters sit on the steps
  outside Concon House. The discussion is pending in V2, so the arrival is
  silent. Existing visits and memory IDs still resolve. See the [Hanoi arrival](../tests/results/hanoi/developer/hanoi-1440x736.png)
  and [seat contacts](../tests/results/hanoi/developer/hanoi-steps-detail.png).
- The shared frame extension fills the extreme edges in
  [tall](../tests/results/hanoi/developer-framing/tall-hanoi-arrival.png) and
  [ultrawide](../tests/results/hanoi/developer-framing/ultrawide-hanoi-arrival.png)
  windows. The scene and its hit targets keep their proportions.
  [Release verification](RELEASE_VALIDATION.json) records the artifact hashes.

## Modena details and opening choices - 3 December 2026

- The translucent figure in the center walkway and the dark patch over a café
  patron's face were in the backdrop. Two local repairs replace those pixels
  with cobblestones and a side profile. Pixel comparison found no changes
  outside the two patch regions. See the [walkway before and after](../tests/results/modena-details/modena-detail-1.png)
  and the [patron before and after](../tests/results/modena-details/modena-detail-2.png).
- An existing save with a completed greeting could hide every opening choice.
  A fresh launch now begins its own Modena run and offers the greeting. It
  disappears after completion, stays hidden on ordinary return, and is
  available again on fresh launch or replay. The choice fill is 50% opaque.
- The [offline opening capture](../tests/results/modena-details/modena-existing-save.png)
  uses a completed save. Real pointer smoke checks cover the greeting, travel,
  and saved progress on both hosts. [Release verification](RELEASE_VALIDATION.json)
  records the exact build and test results.

## Minimal choices, scene replay and viewport fill - 3 December 2026

- The Windsor calls have their new labels. Smaller choices use 25% opaque
  fill, and games have a warm inset highlight. The book opens Journey, and the
  replay icon restores the current visit from its authored arrival. Completed
  choices stay hidden on return. Unfinished games remain available.
- Both hosts extend the current artwork into the space around the proportional
  playfield. The extension is more visible on very tall or wide viewports.
  The playable canvas keeps its original coordinates and pointer mapping.
- The package passed 551 checks. Both builds passed. Real browser input replayed
  the 18 visits in Vite, including all 28 source sections. Live climb and surf
  checks covered successful activity choice removal. The compact offline story
  pass covered Windsor, the Long Walk, Vonder, Castle, Toya and Tenerife.
- The exact final production and portable builds passed the focused choice,
  replay, resizing and save lifecycle checks. Reviewed the
  [wide Windsor view](../tests/results/minimal-ui/production/wide-windsor-choices.png)
  and the [compact replay view](../tests/results/minimal-ui/portable-final/compact-windsor-replay.png).
  [Release verification](RELEASE_VALIDATION.json) records the artifact hashes.

## Backgrounds, choices and contextual art

- Reviewed [all 17 opaque background plates](../tests/results/visual-cleanup/background-audit.json)
  and the live arrivals. Goblet uses the painted terrace, repaired foreground
  paving and independent table and chairs. The misaligned terrace and clipped
  foreground flowers are archived. In a real walk, all 23,028 sampled pixels
  behind Nur return exactly to the complete background.
- Castle's wall and mat seams are repaired at the painted corners. Room and
  climbing views share that raster. Any limb can target any point it can reach
  with its fixed bones. Feet skid faster than hands, two unsecured limbs trigger
  the rope catch, and the rear silhouette covers overlapping hands and shoes.
- Every available room choice sits in the same bottom-centered row. Each choice
  retains its authored approach. Osaka uses its regular caption during the
  physical phone exchange and sushi theft.
- The book has teal covers and an ochre spine. Toya uses complete pixel-style
  figures holding the cones at the current standing scale. Vonder's room scale
  is about 11% smaller and the couch poses meet the floor. Friso's temporary pan
  fades before clearing, and the seasonal window effects taper at the end.
- Browser verification covers the full 18-visit story in Vite, the changed rooms
  in the compact offline game, and samples of the [Toya poses](../tests/results/visual-cleanup/developer/art/toya-icecream-held.png),
  [new book palette](../tests/results/visual-cleanup/book-pigments-review.png),
  [Turin prop fade](../tests/results/visual-polish/staging/contacts/report.json)
  and [limb occlusion and ascent](../tests/results/full-visual-pass/developer/climb/).
  See [release verification](RELEASE_VALIDATION.json) for exact evidence and hashes.

## Castle chapter and Osaka seating

Journey now groups the garden and top-rope hall under **London · The Castle**,
matching the separate Japan city chapters. The 17 maps, route, stable IDs,
schema 6 and exact V2 source remain intact.

Osaka's old table mask included wall/chair pixels above the actual wood edge,
cutting off the seated silhouettes and leaving visible gaps. The foreground now
follows the painted table, glasses and near high-chair tray. Whole-pose seat
registration grounds Enrico and Yugo's hands and Naru's tray contact. Measured
source-space occlusion clearances reveal the sushi plate and reaching hand while
keeping the complete family drawing and its lower blouse behind the table.
No source art, body proportions or raster assets changed.

- `npm run check` passed all 547 checks; production and portable builds passed.
- Production at 1672×941 and the exact offline portable file at 640×400 each
  passed 68 focused browser checks across Osaka and both Castle settings.
  Real Journey input, all three sushi poses, exact source dialogue and motion
  recordings were checked without browser errors or missing assets.
- Startup/travel/shared-save/Back/reload smoke checks passed on production and
  the portable file. All 111 delivery checks matched the 53 registered images.
- Fresh [Osaka table detail](../tests/results/osaka-polish/production/final-table.png),
  [Castle chapter](../tests/results/osaka-polish/production/castle-chapter.png),
  [production dinner recording](../tests/results/osaka-polish/production/story/osaka-sushi-staged-story.webm)
  and [portable filmstrip](../tests/results/osaka-polish/portable/story/osaka-sushi-staged-story-filmstrip.png)
  were visually reviewed. Counts establish behavior/coverage, not aesthetic approval.
- Review servers are stopped. This browser pass covers the changed settings;
  the prior full-route/activity evidence remains linked in the preceding release.

## Startup and activity feedback

- `npm run check` passed 547 checks. Vite production and portable builds passed,
  and all 111 delivery checks matched the 53 registered images and build files.
- `npm run test:browser:smoke` covers the original Modena arrival with a late
  save, both travel arrows, simultaneous tabs, fresh reload and browser Back.
  Edge restored a live cached session in Vite and in the standalone host served
  over loopback. Opening the portable file directly also passed the smoke check.
- A compact 640×400 developer run checked original dialogue, action markers,
  both Vonder visits, and the old Toya save. The production playthrough uses real
  input for all five activities, all 18 visits and the reverse route.
- The Vonder timing checks cover buffered jumps for both players, partner
  support, ledge grace and clearing inputs on pause. Surfing uses the same wave
  shoulder for the visible highlight and catching. The practice HUD shows one
  Start control and failure feedback uses the activity's actual reason.

## Director pass

The V2 opening sequences begin on first arrival and preserve the usual dialogue
controls. Interrupting one with a travel arrow keeps it available on return.
Turin opens inside the apartment and Friso cooks with both players standing.
Yingruo's first entry includes “Trovata.” and her repeat button plays the shout
and tightens the rope. The Long Walk and Castle garden have automatic openings
too. Each remaining action has one labeled marker. The Uniqlo phone call stays
between Tenerife and Amsterdam on the forward route.

Castle's side walls retain their original decorative art. The game zoom shows
the same 16 staggered holds as the main wall in the room. One limb against bare
wall visibly slips. Any pair off the holds triggers a belayed fall. The eye
retouch rounds the visible pupils and adds small highlights in 29 active poses.

- `npm run check` passed 534 checks, including stage order, legacy saves and
  climb support. The Vite and portable builds passed.
- The developer browser passed 309 story checks across the 18 visits and 17
  settings. The production browser passed 182 checks covering the story, all
  five manual activity finishes, all reverse arrows, and save reloads.
- The 640×400 offline build passed 99 checks across four settings. Both Vonder
  and Castle also completed and faded back to their rooms in offline gameplay.
  The final Tenerife label placement was verified in the compact offline build
  and both board activities were rechecked in production.
- The runtime uses 53 images and the portable build is 47.42 MiB. All 111 served
  and embedded asset checks passed. See the [release evidence](RELEASE_VALIDATION.json).
- Browser review used real keys and clicks with isolated saves and read-only
  diagnostics. Captures include the [first nine visits](../tests/results/director-pass/developer/story/director-scenes-1.png),
  [last nine visits](../tests/results/director-pass/developer/story/director-scenes-2.png),
  [climb motion](../tests/results/climbing-stagger-pass/developer/actual-motion-filmstrip.png)
  and [eyes at game scale](../tests/results/eye-rounding/developer/couch/eyes-at-game-scale-detail.png).

## Earlier return and anatomy polish

That revision of the [V2 source](../src/content/story-script-v2.yaml) added two activity
completion entries. Vonder fades back to the sofa and exploration resumes on
movement. Castle fades to the hall before Enrico says “Taaac brava!” The source
tests compare all earlier V2 content byte for byte.

The two covers and spine of the open book remain part of the complete reading
pose. Small pupils were registered in 33 visible poses with empty lenses. The
climbing checks cover deep bends, fixed bone lengths, independent supports,
release and regrip, and a relaxed caught fall. The wide room and zoom share one
sparser wall texture with the same registered playable holds.

- `npm run check` passed 526 checks, including the updated story, climbing,
  appearance and save checks. Both production and portable builds passed.
- The production story replay passed 284 checks across all 17 settings.
- All five activities completed manually in production, with 52 browser checks
  covering controls, returns, falls, retries and save continuity.
- The exact portable file passed both manual endings, including fades, the
  climb line, Vonder's seated return and save reloads.
- Native browser captures cover the [book and eyes](../tests/results/return-polish/developer/art-story/),
  [climbing motion](../tests/results/climbing-edge-pass/developer/actual-motion-filmstrip.png)
  and [the wall in both views](../tests/results/castle-cleanup-2026-12-02/developer/).
- The delivered asset set has 54 images. The single Castle texture saves
  1,924,216 image bytes, and the portable build is 47.65 MiB. All 113 served
  and embedded asset checks passed. See [release evidence](RELEASE_VALIDATION.json).
- Both verification servers were stopped after the checks.

## Earlier visual and V2 verification

Authority: [story-script-v2.yaml](../src/content/story-script-v2.yaml), original bytes unchanged.
Current visual decisions and measured asset budget: [visual asset audit](VISUAL_ASSET_AUDIT.md).
Exact source prompts: [artwork index](V2_ART_SOURCES.md). Artifact hashes and report paths:
[RELEASE_VALIDATION.json](RELEASE_VALIDATION.json).

The current pass replaces rounded climbing tubes with one connected body, fixed
3D bones, toward-camera knee/elbow bends, tapered anatomy, wrapped grips and smooth
single-limb reaches. All 16 limb combinations, side reaches, full ascent and caught
fall were inspected in actual captures and recordings. Controllers and hands are
complete static seated illustrations. Closed/open book and brief ice-cream poses
also include their actual grips. Canoe shafts pass behind the illustrated fingers.
Cones clear after the source's finished-eating direction, including old-save reloads.
Castle's safe floor approach also keeps both arriving characters fully visible.

All 17 maps, 18 visits, 28 sections, exact 80 scene speech beats and four Uniqlo
call lines remain. V2, stable scene/memory IDs, schema6 and legacy backups are
preserved. Source WIP/TBD and missing references have no fabricated replacements.

| Verification | Result |
| --- | --- |
| npm run check | 511/511, including typecheck and save continuity |
| Vite production / portable builds | Both pass; portable 50.08 MiB |
| Developer story / gameplay / anatomy | 280/280 / 45/45 / 27/27 |
| Production story / gameplay / anatomy | 284/284 / 45/45 / 27/27 |
| Exact portable story / gameplay / anatomy | 284/284 / 45/45 / 27/27 |
| Served and embedded bytes / MIME / asset inventory | 115/115; exactly 55 registered images |
| Targeted Toya poses and old observation reload | 34/34, plus playback regression |
| Final Castle arrival staging | 15/15 on each host |

Browser runs use actual keyboard/pointer input, isolated saves and read-only
diagnostics. All five activities complete manually, with real failure/retry and
pause paths. Captures/recordings use the actual painted 2D surface, and recorded
filmstrips were visually inspected. Two parallel gameplay attempts missed jumps
under competing browser load; their evidence is retained and final activity runs
are isolated. No physics was changed for the test driver.
The final rebuild changes only Castle garden's safe approach Y from 750 to 850;
its focused three-host acceptance supplements the broad runs above. The exact
portable artifact hashes for both scopes are retained in the machine report.

Runtime image bytes fell 27.4% (53,858,036 to 39,113,416), including the new poses.
All 55 lossless encodings reproduce raw RGBA exactly. The installed Edge decoder
has at most one RGB level of difference after compositing translucent WebP pixels
on black/white; alpha and fully opaque pixels remain exact. The codec diagnostic
records its stricter unpremultiplied comparisons separately. Atlas packing removes
duplicates without changing the logical gait; unused runtime sheets are archived.
Only registered runtime assets ship. Original authoring art and prompts remain.

Counts establish coverage, not aesthetic or likeness approval. Missing photos and
open narrative decisions remain listed in [SCRIPT_INTEGRATION.md](SCRIPT_INTEGRATION.md).
Native desktop hidden-tab behavior and physical F5 keypress were not repeated;
Journey and window blur/focus paths were checked. No deployment or paid API was used.

Verification servers are stopped: ports 5173/4173 are closed and the managed
server state was removed. F5 can start its own server.

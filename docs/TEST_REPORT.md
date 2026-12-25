# Gameplay and visual verification

## Scene restarts and closing card, 25 December 2026

- Compared Journey, Resume and Continue against fresh arrivals at all 18
  stops with a completed save. Checked opening poses, available choices
  and forward exits. The two Vonder visits keep their own openings.
- The save keeps the last playable stop and accumulated progress. Leaving
  during an outgoing call returns to the start of the scene that led into
  it. Close cancels the Journey menu without starting a visit.
- Verified repeated Amsterdam endings in Edge and Playwright WebKit,
  including Resume and a reload followed by Continue. Reviewed the fade
  and the closing portraits of Enrico and Nur facing the red pixel heart.
- The production and portable builds, `npm run check`, browser smoke,
  offline touch and visual checks passed. The full offline route ran in
  both directions before the final change to Resume and Continue. The
  final build was checked separately for both actions.
- Local captures are in `tests/results/revisit/`. Touch testing used
  emulation. Physical iPad Safari remains unverified.

## Journey scrolling and Vonder framing, 24 December 2026

- Journey offers only the place list, Close and a full-width Go or Resume.
  Verified that all 18 visits open from the title, including the two
  distinct visits to the Vonder apartment. Selecting the current visit
  resumes it without a transition.
- In Edge with touch emulation, swiped from Modena to Amsterdam in portrait
  and landscape. The list moved without selecting a place or moving the
  page. Close and Go stayed visible. Entered Amsterdam by tapping
  the final row and Go, then resumed the same conversation after a swipe.
- Tested room actions by tapping their labels. The paddle buttons moved
  the canoe independently. The platformer run covered four simultaneous
  touches, sliding, cancellation, retry and the shared exit.
- In Playwright WebKit, inspected the login and Journey on phone and
  tablet layouts. Reviewed the centred group at the Vonder birthday,
  opened Journey over the print and resumed into Concon House.
  All eighteen friends remain visible. The source picture is unchanged.
- Captures are in `tests/results/touch-pass/`. Physical iPad Safari
  testing remains outstanding.

## Final scene and touch review, 24 December 2026

The development and offline playthroughs covered all 18 visits in both
directions. All ten illustrations appeared in order. Continue
restored the Windsor drinks picture and advanced directly to the Long Walk.
Friso’s warning was the only spoken line changed in V4.

- Reviewed the Windsor calls, the London reaction, Friso’s stance and reach,
  the Vonder group, the Concon House expressions and the closing heart.
  The two seated drawings change only at the mouths. The smiles begin on
  Enrico’s last line.
- At 768 and 1180 pixels wide, checked the positions of Read, Dinner with
  friends and the other room actions. Both paddle buttons moved the canoe
  independently and kept the dialogue in place. The offline touch run also
  completed the two-player platformer.
- Playwright WebKit 26.0 showed two white ice creams and accepted both
  paddle taps at 1180 × 820. Device testing of touch and audio on iPad
  Safari remains outstanding.
- `npm run check`, all four local builds, 139 delivery checks, production
  smoke tests and `npm run test:publish` passed. The cast rebuild passed
  `npm run test:art`. Captures and logs are in `tests/results/finish/`.
  Distribution still awaits the author’s review of the ten illustrations.

## Amsterdam seating, 24 December 2026

Nur takes the right end of the green sofa with both legs visible. Enrico
faces left from the footstool. Reviewed the listening pose and the smiling
gesture in the offline recording. Production and offline runs continued
through the next exchange, closing title and return to the apartment.
`npm run check`, all four local builds and 139 delivery checks passed.
Captures are in `tests/results/closing/sofa-production/` and
`tests/results/closing/sofa-offline/`.

## Concon House, two-player touch and the ending, 24 December 2026

The London birthday leads to Concon House, the Castle garden and hall,
then the Vonder return before Osaka. Enrico reads for five active seconds.
All 150 spoken beats and the three interludes match the previous script.

- Edge completed all 18 visits forward and back in development and offline.
  Reviewed Nur’s updated kitchen illustration, her full seated pose beside
  Enrico in Amsterdam and the fade from their smile to “to a happy new life”.
  The card waits for fresh input before returning to the room.
- In the offline build, four simultaneous touch contacts controlled both
  players independently. The touch run covered sliding, cancellation, retry,
  the boost, switch, lift, shared exit and sofa return. Reviewed tablet views
  at 768×1024 and 1180×820. The production keyboard run retained its key
  guide and completed the level and the celebration.
- Windows WebKit 26 with an emulated tablet tested both players’ individual
  jumps, retry and leave. Check simultaneous play and speaker output on a
  physical iPad before release.
- `npm run check`, all four local builds, startup and save checks, packaged
  login and retry, and 139 delivery checks passed. Local captures and logs
  are in `tests/results/closing/`. The illustrations still await author review.
  No publication or push.

## Earlier scene flow and playback pass, 24 December 2026

V4 now assigns 37 sections to arrival, exploration or departure. Five
illustrated exits have their own section. The 32 existing section IDs,
all 150 spoken beats including delivery and staging, the route and the
three interludes match the previous source.

- `npm run check` and all four local builds passed. All 139 delivery checks
  passed across 64 registered assets. The packaged login and retry checks
  passed. The current [scene guide](SCRIPT_INTEGRATION.md) lists the triggers.
- Edge played all 18 visits forward and back in development and offline.
  Each of the 11 illustrations appeared once at the intended point. The
  three Osaka years now play on departure. Backward travel skipped the
  pictures, and the second Vonder visit skipped the kitchen sequence.
  Both runs reached the Amsterdam exchange, smile and saved ending.
- Startup, Continue, browser Back and save checks passed on both hosts.
  After the final Continue adjustment, the Modena and Turin regression
  cases passed. Reloading mid-Replay in Turin resumed the opening on the
  development server, the local Pages preview and the offline build.
- Reviewed the 18 visit overview, tablet captures at 768×1024 and 1180×820,
  and frames from the recorded story and activities. Checks covered the
  timed book close, Giulia’s 1.75-second reaction, the pan at the worktop,
  action labels, the TV game and high-five, canoe, climb and both water rides.
  Movement can end the reading hold early.
- Live Edge audio tests covered the score, fades, mute, suspension and
  resumption. Windows WebKit 26 with a tablet viewport exercised real
  touch events with simulated Web Audio and Audio Session APIs. A canvas
  tap without a click resumed the interrupted loop. Physical iPad speaker
  output remains unverified. In Safari, check a fresh start with Silent
  Mode on, switch apps and return, then mute and unmute in the game.

Local evidence is under `tests/results/polish/` and `tests/results/music/`.
No publication or push. The [eleven illustrations](PHOTO_WORKFLOW.md)
still need the author’s approval before distribution.

## Illustrated memories and facial details, 23 December 2026

The [eight sequences](PHOTO_WORKFLOW.md) use the V4 timeline, the existing
narrative controls and a 650 ms dissolve through black. Advance waits for
a fresh press. The 2024, 2025 and 2026 captions follow the author's Osaka
sequence. The supplied images had no independent capture dates.

- Compared V4 to `05db401`. All 150 spoken beats including delivery and
  staging fields, scene and section IDs, story order and interludes match.
- Typecheck and `npm run check` passed. Production, portable and local Pages
  builds passed. All 139 delivery checks passed across 64 registered assets.
- Edge played the full route in development and offline. Both runs matched
  all 150 lines and all 11 memories in 18 visits, 17 maps and three interludes.
  Both completed Amsterdam and travelled back through the route. Held keys and
  a double click advanced one image at a time. The ordinary Journey, Replay and
  Continue controls still work. Saves now use only the current `ne.v06` key.
- Startup, save and browser Back checks passed on both hosts. Development
  passed 29 activity checks and 18 music checks. The recorded activities
  include the platformer, high-five, belayed climb, canoe and both water rides.
- Production and local Pages previews passed the opening, Continue during
  Sirmione, departure, Wembley, all three years in Osaka and the complete
  Amsterdam exchange, smile, fade, completion and replay.
- Inspected 1672×941 captures, frames from gameplay recordings and the smaller
  Pages view. Compared each illustration to the private reference. Sirmione
  anchored the final face review across nine other pictures. The stadium
  faces were already consistent behind the masks.
- Compared decoded pixels before and after the [sprite edits](../art-source/characters/study/face-review.json).
  Only facial regions changed on four source sheets. All alpha values, bodies,
  clothing and other cast members are unchanged. Rebuilding with the existing
  compiler changed six movement sheets and two dialogue portrait sheets.

Local gameplay evidence is under `tests/results/memories/`. Original photos
and the private review page stay outside the repository. The illustrations
await the author's approval before publication. No push or deployment.

## Earlier V4 narrative integration, 23 December 2026

[Story and staging notes](SCRIPT_INTEGRATION.md) cover the 11 revised sections
in nine settings. The supplied V4 file is unchanged. The Sirmione invitation
plays on entry. The optional image stays hidden pending approval of a photo
or illustration. The air fryer uses a step and a turn, Hanoi uses two quiet
portrait smiles, and Tenerife keeps the shrug emoji. All use existing art.

- Typecheck, `npm run check` and the production, portable, Pages and protected
  ZIP builds passed locally. Delivery checks compared all 53 registered
  images byte for byte with the production and portable copies.
- Edge played the route on localhost and from the offline file. Both runs
  matched all 150 spoken lines with V4, visited 17 maps across 18 visits
  and three interludes, then traveled back through the route. Both passed
  the startup, Continue, save and browser Back checks.
- Development checks covered the two Vonder visits, the TV win, Castle,
  canoe, both water rides, music and pause. The protected build opened
  locally. No build was deployed.
- On production and the local Pages preview, clicking ahead could not skip
  Modena’s opening or any of the seven departure lines. The forward arrow
  was the only departure control. Amsterdam held the shared smile, faded
  to black, saved completion and reopened the conversation through Replay.
- Reviewed gameplay screenshots and frames from recordings at 1672×941,
  with smaller checks at 960×540 and 920×518. The final Amsterdam sofa
  alignment was checked again in production and the Pages preview.
  Local captures and test reports are under `tests/results/v4/`.

## Character rollout, 22 December 2026

[Movement comparison](gameplay/v3/style/gait.png) / [Lineup](gameplay/v3/party/lineup.png) / [Recordings](gameplay/v3/README.md)

Each outfit uses one intact standing drawing for rest and all eight walking
steps. The legs move around the hips. The upper body stays fixed. Vonder
uses the everyday atlas and no longer selects a different drawing at rest.
Nur and Fede measure 196 units and Enrico measures 222. The room reference
continues to measure 208. The final Turin drawing also starts the grown gait.

- The 18-visit browser run traversed 17 settings and three interludes, compared
  141 lines with the script, and returned through the route. It preceded the
  last portrait framing changes. A focused review then checked the final
  interview, rejection, applications, Hanoi, Yugo and Natsumi close-ups.
- Separate browser runs exercised the activities, all four party chats and
  both walkers in Vonder, on Olympic Way and at Castle. The gait fixture
  records both directions and checks the actual floor sheet used on screen.
  Run it with `node tests/review_v3_gameplay.mjs gait party` against the dev server.
- `npm run check` passed, including source-to-runtime RGBA comparisons, gait
  continuity and the 125-pose measurement sheet. Production and offline
  builds completed. The smoke fixture waits for document readiness after
  browser Back, covering both a cached page and a freshly parsed offline file.
- The lineup and coordinated action drawings are visual references for
  likeness and timing. Pixel tests catch shifts in scale, masks and contacts.
  Earlier reports below describe earlier artwork.

## Cast at equal depth — 21 December 2026

[Party](gameplay/v3/party/lineup.png) / [Across settings](gameplay/v3/style/cast-lineup.jpg) /
[All poses](gameplay/v3/style/all-poses.jpg) / [Party recording](gameplay/v3/party/party.webm)

- The original Osaka meal sheets for Yugo, Natsumi and Naru and both
  portraits are unchanged. The cast compiler uses warm contours, stepped
  expression marks and a shared palette for the other actors. Active shoes
  keep the original lace colours. The Vonder pair have relaxed standing
  drawings in the same atlas as the guests.
- Both lineups use the physical heights at equal depth. Nur and Fede
  measure 201 units. The 208-unit floor calibration and Nur's source rig
  stay fixed. The 125-pose sheet normalizes standing-equivalent heights
  for comparison. The canoe remains one intact illustration.
- `npm run check`, production and portable builds passed. Edge verified
  development startup and saves after warming the local server. The first
  cold runs exceeded the fixture's navigation timeout. Production review
  covered the four chats and Castle. The offline route covered 18 visits,
  141 lines and reverse travel. After a small shade correction to the
  second Turin frame, the rebuilt offline game passed the activity review,
  including the co-op win, paddling, both board rides and Castle.
  Captured [all five Turin frames](gameplay/v3/style/growth.jpg) again from this build.
- Reviewed the contact sheets, in-scene captures and frames from the
  recordings. The colour and anatomy checks catch registration errors
  and skipped paint steps. Likeness and expression still need visual review.

## Reference photo audit — 19 December 2026

- Reviewed thumbnails of all 643 distinct still images found in the local
  Git object database before cleanup, including earlier revisions. Sampled
  frames from 37 recordings. No original reference photos were found.
- All six memory slots are empty. The login images are illustrations.
  All 55 public files and 67 character sources match the asset manifest.
- `npm run check` now flags unexpected public files, changes to the approved
  photo list and EXIF or XMP metadata in game art and review images.
  [Visual review](PHOTO_WORKFLOW.md) remains necessary for untagged images.

## Login on every launch — 19 December 2026

- Verified the normal F5 URL, Vite production preview, offline `PLAY.html`
  and the publishing build in Edge. Each fresh load and reload showed the
  same illustrated chat. Wrong input kept the game closed. After login,
  New Game reached the Modena greeting and Continue resumed a saved game.
- Inspected the same approved sunset illustration on all three local hosts.
  Vite still runs Phaser. The portable game runs directly from disk.
- All 117 delivery checks passed, including the 53 registered game images,
  the decrypted offline image map and the served login files.

## Protected static build — 19 December 2026

[Desktop login](gameplay/access/login.png) · [Touch layout](gameplay/access/phone.png) ·
[Group icon prompt](../art-source/narrative/access/group.json) ·
[Matcha artwork and prompt](../art-source/narrative/access/matcha.json) ·
[Trip selfie prompt](../art-source/narrative/access/trip.json)

- Checked the public ZIP against the eight files in `publish/` byte for byte.
  The three illustrations were made with the built-in image generator.
  The group icon uses a 192 px thumbnail of Nur waving below the SALES sign.
  Checked its circular crop on all four launchers and the smallest phone layout.
  The sunset selfie was drawn afresh using only the standalone photograph.
  The compact crop keeps both faces in view and the avatar uses the new artwork.
- Tested the static build under a subpath in Edge at nine viewport sizes.
  The two captions and three reactions fit from 540 px high, including
  320 × 568. The conversation scrolls under the fixed group field in short
  landscape players. Checked touch emulation and a 960 × 540 embedded player
  on separate loopback ports. No external deployment was made.
- A wrong answer never requested the encrypted game. Confirming the group
  name opened the title and New Game played the Modena greeting. Reload
  required the name again. An unavailable game file kept the save intact,
  and a lowercase retry unlocked Continue.
- Ran `npm run check`, the Vite, portable and protected builds, 111 delivery
  checks, offline browser smoke tests and `tests/review_publish.mjs`.

## Vonder common room — 19 December 2026

[Photo-order lineup](gameplay/v3/party/lineup.png) · [Four chat points](gameplay/v3/party/room.jpg) ·
[Lily speaking](gameplay/v3/party/lily.jpg) · [The siblings](gameplay/v3/party/siblings.jpg) ·
[31-second recording](gameplay/v3/party/party.webm)

The Journey list and location headers now use the revised chapter names.
The second Wembley apartment visit retains its date. The group photo
exchange ends on Candice’s invitation. Mathilde remains in the room.

The birthday has sixteen friends plus the two leads. The group reference
guides likeness and relative height. The game keeps the costumes and uses
the guests’ names in subtitles. The photograph remains private.

- Inspected the room, the four chats and frames from the recording. The
  near chair now crosses Fede’s dress and legs. Pat stands clear of the
  table base. Shradha stands in front of the blue counter. Everyone turns
  back from the photo pose, so the siblings can face each other afterward.
- The contact check caught one of Paul’s two approach points too close to
  the edge of the walkable area. Moved it six pixels into the aisle. Both
  positions for all four chats now pass without navigation adjustments.
- `npm run check` passed, including type checking and 312 appearance
  checks covering 123 poses. Production and offline builds passed with
  the existing Vite chunk-size warning. All 111 delivery checks passed
  for 53 game assets. The offline HTML is 47,533,245 bytes, SHA-256
  `19c1eed0e920d5b1f6b739c888e44cccdd09ac0a9266bd2b631b26a3f276dff2`.
- Reviewed the revised chapters in the offline Journey menu from Windsor
  through Amsterdam. The playback check covers all 128 scene lines. The
  earlier full Edge playthrough and six startup checks predate the one-line
  cut. The current browser review focuses on the party and Journey.
- Development, production and offline played the same 14 party lines.
  An initial production capture returned a blank frame after Paul’s chat.
  The subsequent frame and a repeat of the complete party check were
  successful. The room after the opening and one frame per chat matched
  pixel for pixel across all three builds. Journey restored all four
  choices without replaying the entrance. At 860 × 540 the siblings could
  be selected first and the next arrow worked during their chat.

## Earlier cast consistency and Castle — 18 December 2026

[Current review](gameplay/v3/README.md) · [Routine checks](POLISH_CHECKLIST.md) ·
[Source artwork and prompt records](SCRIPT_INTEGRATION.md)

The previous test accepted individually recorded head widths. A narrow
body could still pass with the right height. The new comparison measures
the pixels in 118 pose samples across all body sheets and compares each to
the everyday protagonists. The contact suite separately checks how those
drawings are projected into each setting. The comparison covers playable
and supporting actors, including the two new belay stances. The adult
rule excludes portraits, scenery and Naru. The child is measured
separately across all six meal poses.

Here are combined leg widths in units of a 400-pixel standing adult.
The gap between legs contributes zero. The reference averages are
89.5 at the thigh and 84.5 at the shin. The test rejected the narrow
versions from `773224a`, including both drawings of Nur checking her phone.

| Pose | Previous thigh | Current thigh | Previous shin | Current shin |
| --- | ---: | ---: | ---: | ---: |
| Friso standing | 54 | 91 | 52 | 87 |
| Friso cooking | 64 | 92 | 58 | 88 |
| Ale pouring | 64 | 92 | 58 | 89 |
| Nur covering her ears | 70 | 93 | 69 | 88 |
| Enrico covering his ears | 66 | 96 | 60 | 93 |
| Friso covering his ears | 55 | 101 | 53 | 99 |
| Ale covering his ears | 64 | 99 | 61 | 96 |
| Nur checking her phone | 68 | 97 | 67 | 92 |
| Nur waiting | 70 | 98 | 64 | 90 |

The test also measures the dark outline at the edges. Review the
[shared lineup](gameplay/v3/style/cast-lineup.jpg) for drawing style and
expression. Camera angle, a raised arm, a long dress or a crouch change
which parts are visible. See the [complete measurements](gameplay/v3/style/measurements.json).

- `npm run check` passed, including typecheck, 298 appearance checks and
  29 contact checks. Five progressively larger beard regions measured
  411, 657, 876, 1301 and 1982 pixels. The last drawing matches the
  standing Turin atlas pixel for pixel.
- Character compilation and the Castle and kitchen builds passed. The
  production and offline builds passed. Vite reported the existing large
  chunk warning. The delivery check passed 111/111 with 53 matching assets.
  The offline HTML is 46,910,490 bytes with SHA-256
  `c730f0cee437ea18e1b7c7b7233169643f24ad03215659b39fe67d862d0e0cb9`.
- Reviewed the five-stage montage, ear reaction, dinner and the Castle
  climb from recordings. Checked the first illustration without captions,
  the retained second caption, both kitchens and the Castle dialogue positions.
- Concurrent browser runs timed out at different points. Repeated the
  full routes one at a time in Edge. Development passed 161 checks,
  production and the offline HTML passed 147 each. All three recorded
  identical visit order and 141 identical spoken lines across 18 visits,
  17 settings and three interludes, with no page errors or missing assets.
  Each run reached the apartment ending and navigated back to Modena.
- The browser activity run passed all 29 checks, including the return
  from Castle, the two-player platformer, paddling and both water rides.
  Reviewed the recorded motion frames and the sofa high-five and rise.
  All six startup and save scenarios passed, including Continue, Journey,
  browser Back, competing tabs and a fresh launch.

## Earlier V3 character and room review — 18 December 2026

[Browser stills and recordings](gameplay/v3/README.md) ·
[Current story and source notes](SCRIPT_INTEGRATION.md)

Development, production preview and the offline file produced identical
visit and dialogue records in Edge. Each playthrough covered 17 settings,
18 visits, three interludes and 141 lines, including the repeat at Castle.
The author cut the first four Amsterdam lines and a pause, removed the
time card and restored the question mark in the spring call.

| Check | Result and coverage |
| --- | --- |
| `npm run check` | Passed, including the typecheck, playback, save, contact and artwork checks. The appearance checks measure head width, height and sole position for 25 story poses and three Friso drawings. Three samples follow the open book fold. |
| `npm run test:browser:script` | Passed on all three hosts from New Game through Amsterdam and back. The canal pointing outfit was corrected after the full runs. |
| `npm run test:browser:events` | Reviewed the Long Walk, Turin dinner, both apartment visits in Wembley, the birthday, Osaka and Amsterdam. Replayed both Amsterdam scenes on all three final builds and checked the final bench interaction on development. |
| `npm run test:browser:activities` | Passed the two-player level, high-five and return, Castle, canoe controls, surf and windsurf. Inspected frames from the recordings. |
| `npm run test:browser:smoke` | Passed startup, Journey, travel, saved progress and browser lifecycle checks. |
| `npm run build` and `npm run build:portable` | Passed with the existing Vite chunk size warning. The offline file is 46,340,539 bytes. |
| `node scripts/verify-delivery.mjs` | Passed. All 53 runtime assets match the production and offline copies. Offline SHA-256 is `a30018afc60fa5bd6e9af8c4c4f74e876ef975db6a0a90da549cbf611eb7ef8c`. |

The automated checks catch changed proportions and displaced contacts.
Likeness and expression still need visual judgment. The near chair in the
Wembley living area partially hides Nur’s feet from the fixed camera.
Friso and Ale are reference-based drafts. The eleven new birthday guests
remain temporary designs.

## Earlier V3 integration — 18 December 2026

[Browser captures and recordings](gameplay/v3/README.md) ·
[Script and asset notes](SCRIPT_INTEGRATION.md) · [Visit order](LOCATIONS.md)

Compared the parsed original final edition with the integrated source.
All 145 spoken records (speaker, text and delivery), all 83 direction texts
and the entire flow match. Only technical staging metadata was added.
The SHA-256 of the integrated YAML at review was
`7c396c061ee6f225b2710584ef3e46fb001c275d5d246a647ad0f73d4d08a144`.

| Check | Result and coverage |
| --- | --- |
| `npm run check` | Passed. Includes strict source checks, script playback, typecheck, scale, geometry, game controls, save restoration, audio, platformer, registered pose and art tests. |
| `npm run build`, `npm run build:portable` | Passed. Vite reports a large JavaScript chunk. No new runtime package. The self-contained HTML is 46,427,205 bytes. |
| `node scripts/verify-delivery.mjs` | All 53 assets match byte-for-byte in the source registry, served production files and portable embeds. The portable SHA-256 is `f71328f8cfddcf17491e9cde3f19809f0e219e733392598cda471d45e0490f83`. |
| `npm run test:browser:script` | Headless Edge drove New Game to the last apartment exchange and back through the fixed arrows on Vite development, production preview and the standalone file. Checked both Vonder stops and three interludes. The final three reports match the same sequence of 145 speaker, text and delivery records, including the optional Castle return. |
| `npm run test:browser:activities` | Played the two-person TV level through its shared exit, sofa return and reload. Exercised A/L paddle input, the wasp, both board rides and Castle through its return line. |
| `npm run test:browser:smoke` | Title, saved position, Continue, both Vonder visits, unfinished call, Journey, restart confirmation, cross-tab progress and browser Back passed. |
| `npm run test:browser:score` | All six arrangements, mute, focus, dialogue level, transition gain, silent call and Back restoration passed. |
| `npm run test:visual` and `npm run test:browser:anatomy` | Captured 18 visits, three additional window shapes, standing and seated frames and both walking directions. |
| `npm run test:browser:events` | Focused Vonder passes on all three hosts checked the final guest positions, appliances, dialogue paint, directions and TV exit. At 960 × 540 the Long Walk, Turin and Osaka passes checked text bounds, book poses, all six time-lapse drawings, Continue and Replay hair changes, the translator and all three sushi-steal poses. |

Reviewed the gameplay screenshots and frames sampled from the recordings.
The first pass exposed guests standing over furniture, a hidden air fryer
and awkward sight lines to Paul. Repainted the existing foreground table
pixels over the farther guests, separated the clusters and checked both
appliance contacts at larger scale. The full production and portable journeys
preceded the last small Vonder placement adjustments. Both builds were
regenerated and the two Vonder stops and birthday were replayed on each.

The automated reader now rechecks the current beat before pressing advance.
A completed short line could otherwise receive an extra input, activating the
nearest world choice or missing a line in the test log. The repeat traversals
passed without either symptom. The source still awaits personal photos and
approved likenesses as listed in the [integration notes](SCRIPT_INTEGRATION.md).

## Earlier character and visual checks

The [before and after portraits](gameplay/current-likeness.png) show the
December face update alongside the three floor outfits. The [gameplay
close-ups](gameplay/current-likeness-scenes.jpg) show the Castle, Goblet,
Vonder, Toya, Turin and Osaka. Edge recorded walking and seating on both
localhost and the portable build. The portable story review covered Windsor,
the Long Walk, Turin's six stages, Osaka and Toya Farm. The activity review
covered the canoe, both boards, the Castle and Vonder.

The lower legs and shoes match the previous artwork pixel for pixel in the
six floor atlases and Enrico's grown Turin walk. All 51 registered images
matched byte for byte between public assets, the web build and the portable
file. The supplied portrait photos stay outside the game.

Friso stands on the parquet at the end of the Turin kitchen counter. Idle,
stirring and reacting use the same two floor contacts. His spoon reaches the
pan before it moves off the heat. [Turin kitchen poses](gameplay/turin-friso.jpg)

Enrico's jeans and T-shirt pair establishes the court-shoe proportions. Nur's
target uses the 208/222 height ratio. Both have lace-up Castle shoes with dark
rubber toes, light grey accents for Nur and dark grey for Enrico. Across the
six floor atlases and grown Enrico's Turin atlas, at least one visible sole
meets the floor pivot in all 35 distinct standing and walking drawings.
The book and ice-cream poses use their own sole positions for shadows.
Edge captures cover the Castle ascent, city and everyday walking, the Osaka
meal and both board rides. [Footwear comparison](gameplay/shoe-proportions.jpg)

Fresh arrivals in all 17 settings use the Castle hall scale. On the full-size
painting the reference adult is 256 pixels tall and Enrico is about 273. Standing,
seated and equipped poses keep the same physical proportions. The browser depth
review captured 160 frames, including near and far positions, mirrored facings
and the two fixed seating scenes. The Wembley, Tenerife and Amsterdam canal
arrivals leave both pairs of shoes clear of the action row. [All settings](gameplay/all-settings.jpg)

In Osaka all four adults have their own stool and grounded feet. Naru sits
behind the tray of an angled high chair. The phone handoff, drink, eating and
three sushi-theft poses were checked against the new tabletop and seats.
[Before and after](gameplay/osaka-seating.jpg) · [Meal recording](gameplay/osaka-seating.webm)

Toya uses one lake surface for both paddles while the hull bobs. In a recorded
Enrico stroke the lower blade disappeared on the drive and emerged over the
gunwale on recovery. Both sampled frames had zero blade pixels below the
waterline. [Stroke comparison](gameplay/paddle-stroke.jpg) · [Crossing](gameplay/canoe.webm)

## Scene framing, movement and character continuity

| Running game | Verified behavior |
| --- | --- |
| [Windsor, Wembley and Amsterdam edges](gameplay/viewport-comparison.jpg) | The entire painting stays centered and proportional. At wide and tall window sizes the space outside it is a uniform matte. The edge arrows remain usable. |
| [Amsterdam sink detail](gameplay/sink-comparison.jpg) | The clipped dispenser is gone. The worktop, sink rim and two oil bottles remain. |
| [The Long Walk](gameplay/long-walk.webm) | Enrico takes the call standing empty-handed on the path. Only choosing **Read Sapiens** sends him to the bench. |
| [Turin through Wembley](gameplay/turin-continuity.jpg) | After the montage, Enrico can walk with his grown hair and beard. Continue retains this appearance. Wembley restores his usual haircut, and replaying Turin starts before the growth. His casual sneakers are white across the walking and contextual poses. |
| [Vonder victory](gameplay/vonder-victory.webm) | Both players reach the exit, meet palms, get up and walk onto the playable floor. |

A mouse click at (730, 650) in the Turin apartment reproduced Enrico's repeated
turns after Nur stopped. The same click now leaves both actors at rest. The
shared follower picks a walkable spot beside the player and uses the same
spacing rule to decide when to stop. [Before](../tests/results/scene-refinement/movement-before.json) · [After](../tests/results/scene-refinement/movement-after.json)

Typecheck and 530 project checks passed. The production sweep covered 18 visits
across all 17 settings. The Windsor and Turin browser runs passed 32 and 43
checks respectively. The full Vonder win passed 15 checks in each of the
developer and offline games. Both release formats delivered all 51 registered
images. [Contact sheet](gameplay/all-settings.jpg) · [Delivery audit](../tests/results/scene-refinement/delivery.json)

The built-in image generator supplied the [paired couch pose](../art-source/characters/likeness/couch-high-five.png)
and [localized sink repair](../art-source/final-places/amsterdam-sink-edge.png).
The reference and exact prompt are recorded for [the high-five](../art-source/characters/likeness/couch-high-five-production.json)
and [the sink](../art-source/final-places/amsterdam-sink-edge-production.json).

## Long Walk and Castle

| Scene | What to look for | Running game |
| --- | --- | --- |
| The Long Walk | Enrico takes the entry call standing on the path. Extra dialogue advances leave him there. Choosing **Read Sapiens** starts the silent book animation. | [Call, choice and reading](gameplay/long-walk.jpg) · [Recording](gameplay/long-walk.webm) |
| Castle | Both side walls stay in frame as Nur ascends the painted front wall. Enrico belays below, then delivers his authored line. Continue restores the line if it was still unread. | [Still](gameplay/castle.jpg) · [Recording](gameplay/castle.webm) |

The full project check passed typechecking and 517 checks. The production and
offline builds passed. Edge passed [32 Long Walk checks](../tests/results/gameplay-simplification/long-walk/story-report.json),
[36 Castle story checks](../tests/results/castle-hall/story/story-report.json) and
all seven ascent checks in both the [developer build](../tests/results/room-staging/final-castle/report.json)
and [offline game](../tests/results/room-staging/offline-castle/report.json).
The [delivery audit](../tests/results/room-staging/delivery.json) matched all 49
registered images in both releases. The [contact sheet](gameplay/all-settings.jpg)
covers 18 visits across the 17 settings.

## Gameplay simplification, 14 December 2026

The developer build ran in Edge through 17 settings and 18 visits. The route
included both Vonder visits, the six-frame Turin montage, the black-screen
Uniqlo call and the Amsterdam finale. A comparison with the production-polish
revision matched all 80 scene dialogue beats, their delivery and stage metadata,
both room endings, the interlude and the complete route.

| Moment | What was verified | Actual capture |
| --- | --- | --- |
| Vonder television | Both keysets work together. A rider stays planted on a moving partner. The upper switch raises the lift. The first player at the exit waits for the second. The couple high-five, get up and walk into the room while the finished level stays on the TV. | [Platformer](gameplay/platformer.webm) / [High-five](gameplay/vonder-high-five.jpg) / [Return recording](gameplay/vonder-victory.webm) |
| Lake Toya | Both paddle keys fit the action label at 640 pixels wide. Either paddle moves the canoe during dialogue. The wasp quickens the strokes. Reading alone finishes the crossing. Continue keeps the completed landing. | [Still](gameplay/canoe.jpg) / [Recording](gameplay/canoe.webm) |
| Tenerife | The partner on the sand watches each ride. The takeoff and return keep both walkers clear of each other. The grips, sail, soles and boards stay together. | [Surf](gameplay/surf.webm) / [Windsurf](gameplay/windsurf.webm) / [Surf still](gameplay/surf.jpg) / [Windsurf still](gameplay/windsurf.jpg) |
| Birthday | Nur and Enrico turn as the door opens. Paul's two lines and the pause for his stare play before exploration resumes. The guest likenesses still await references. | [Still](gameplay/birthday.jpg) / [Recording](gameplay/birthday.webm) |

[All settings](gameplay/all-settings.jpg) / [Visual QA checklist](POLISH_CHECKLIST.md)

## Results

- The full check command passed typechecking and 522 checks covering save migration, scene progression, contact geometry, pose registration, and the platformer. Development-mode Vite, production Vite and portable builds succeeded.
- The [developer story traversal](../tests/results/gameplay-simplification/story/story-report.json) passed 335 checks. The [route and TV run](../tests/results/gameplay-simplification/route/report.json) passed 145. The revised [birthday staging](../tests/results/gameplay-simplification/party/story-report.json) passed 20.
- The production browser passed all 493 checks across [story](../tests/results/gameplay-simplification/production-story/story-report.json) and [gameplay and travel](../tests/results/gameplay-simplification/production-route/report.json). After shortening the paddle label, the final bundle passed the [20-check canoe run at 640 × 400](../tests/results/gameplay-simplification/production-label/story-report.json).
- The [final offline build](../tests/results/gameplay-simplification/portable-final/report.json) passed 26 checks across all five interactions, including the actual cooperative exit and the unread Castle return line after reload.
- Both release hosts passed all six title, save and browser Back checks. Production passed all 18 music checks.
- The [delivery audit](../tests/results/gameplay-simplification/delivery.json) passed 105 checks across the served files and portable export. Both deliver the same 50 registered image assets. Vite reports its existing main chunk size warning.

Build hashes and result counts are in the [release record](RELEASE_VALIDATION.json).

## Production-polish baseline

The [Modena comparison](polish/modena-comparison.jpg) and [Wembley depth comparison](polish/wembley-depth.jpg) document the preceding visual standard. The complete earlier verification record remains in Git at `98d86b0:docs/TEST_REPORT.md`. Original illustration and pose sources are indexed in [V2 art sources](V2_ART_SOURCES.md).

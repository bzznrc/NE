# NE identity and save continuity — 26 November 2026

The current pass renames the product to **NE**, its complete name, through one
shared `src/core/identity.ts`. Active package/build/F5 labels, `NE_*` controls and
`window.__NE__` diagnostics use that identity. The supplied workspace path and
historical evidence keep their original names.
Both hosts also reuse the same index.html document through applyIdentity;
portable export no longer keeps a duplicate host-page template.

Schema 6 remains unchanged. New writes use `ne.v06`; loading prefers valid
canonical data, then valid `no-expiration-date.v06`, then explicit v4 migration.
Legacy keys remain recovery backups. Save checks cover precedence, corrupt data
and storage read/write failures without losing recoverable progress.
The master changes only its technical schema/title/header; authored speech,
directions, stable IDs, relationship content and runtime artwork are preserved.

## Current verification

Unit/build, preservation, browser and owned-server lifecycle checks are complete.
Historical counts below are not substitutes for this pass.
Current logs, fingerprints and browser evidence belong
under `tests/results/ne-rename/`.

| Command or check | Current result |
| --- | --- |
| `npm run check` | Typecheck and 533/533 unit/art checks passed, including 27 save checks. |
| `node scripts/test-script-source.mjs --verify-import` | 15/15; original story preserved outside the explicit technical identity and preceding approved exceptions. |
| Content/art preservation | All other master-script bytes, all 59 runtime/production assets and locked dependency versions unchanged from the identity-pass baseline. |
| `npm run build` | Passed, 47 modules; JS 1843.26kB, gzip 433.61kB. Existing bundle advisory remains. |
| `npm run build:portable` | Passed; self-contained preview/PLAY.html, 70,135,752 bytes (66.89MiB). |
| Actual Vite/Phaser all-17 browser acceptance | 101/101, including real legacy-save adoption, canonical precedence and an actual NE.png download. |
| Exact portable all-17 browser acceptance | 100/100 against the exact local export. |
| Production preview on 4173 | 11/11; served JavaScript matches the built dist asset byte-for-byte. |
| Polish / Journey UI regression | 46/46 and 16/16 against the current developer build. |
| Strict-port server lifecycle / F5 configuration | Passed: matching NE launch/task/readiness labels; zero listeners or HTTP responses on 5173/4173 and no managed state file at handoff. Native F5 keypress was not exercised. |

Fresh all-17 traversals cover 25 sections, 99 spoken beats and 46 directions;
the current ledger remains 25 enacted / 21 preserved-gap. Master SHA256:
`cd38632a42efe740fca9cacd469251cb61455784c3618735b3d370c575c8486f`.
Exact portable SHA256:
`58760dd5492a816ede7cbef121c4df81ae69d2750fc47cf418b2a36395b25ca1`.
See the current [preservation proof](../tests/results/ne-rename/preservation.json),
[developer report](../tests/results/ne-rename/developer/report.json) and
[portable report](../tests/results/ne-rename/portable/report.json), plus
[lifecycle proof](../tests/results/ne-rename/lifecycle.json).

All browser contexts and owned verification servers are closed. This identity
pass changed no artwork; its preservation checks and runtime captures do not
approve the existing draft likenesses or resolve earlier staging/audio gaps.

Launch with `npm run dev` or F5 → **NE — Edge** on strict loopback 5173; preview
uses 4173. Browser runners use `NE_URL`, `NE_HOST_KIND=portable` and their
`NE_*_OUTPUT` controls. Edit future dialogue only in the master YAML. Known
artwork/staging gaps are unchanged and remain in SCRIPT_INTEGRATION.md.

---

# Historical: Yingruo appearance correction — 26 November 2026

The latest user clarification corrects Yingruo to a woman with black hair and no
facial hair. Built-in imagegen edited all three complete expressions while keeping
the hanging poses, clothes, height and rope/contact registration. The selected
source is `art-source/characters/supporting/yingruo-v3.png`; its adjacent production
JSON records the exact prompt. The previous drawings/prompts remain superseded
provenance. Build tooling and copy tests now select v3.

Typecheck, 13 supporting-character checks and 125 art checks passed. Developer
and portable builds passed (47 Vite modules; existing bundle advisory unchanged).
The current contact sheet was regenerated. Only supporting-yingruo.png changed:
the other 58 runtime files and the exact master YAML hash are unchanged.
[Preservation proof](../tests/results/yingruo-correction/preservation.json).
Fresh Castle checks passed **40/40 developer** and **41/41 exact portable**, with
no exceptions or missing assets. Corrected calm/shout/reassured frames and rope
contacts were inspected in actual screenshots and recorded motion under
tests/results/yingruo-correction/. This focused correction does not claim a
new all-17 or unrelated-activity review; that broader pass is recorded below and
its original release snapshot is preserved in the correction evidence folder.

## Previous full scripted-event pass

The four priority moments run inside the existing Castle hall, Turin apartment,
Osaka restaurant and Amsterdam apartment. All 17 settings, 18 memory IDs and
schema 6 saves remain. [story-script.yaml](../src/content/story-script.yaml) is
still the only dialogue/event authority. Its 99 spoken beats are unchanged.
The authorised exceptions are the January 2025 birthday and photograph-last
Amsterdam staging; no personal ending message was supplied or invented.

### Implemented and visually reviewed

- Castle: dedicated whole Yingruo, Flora and Namrata reference-based poses,
  registered harness/hand/feet contacts, two rope systems and four fixed Flora
  grips. Source timing drives shouting, tightening, advice and looking down.
  Safe floor approaches keep the leads separate and leave Namrata visible.
- Turin: the expressly requested Friso placeholder stirs at the existing stove
  and moves the pan off heat. His complete spoon pose meets the real pan without
  changing feet or adult height. Whole seated lead poses turn toward the speaker,
  with near/far chair contacts and the existing glass-table foreground. Arrival
  bags are independent props; the three Graduate event bindings await artwork.
- Osaka: five stable identities, complete eating/drinking/look/care poses and
  one short translation-phone transfer between adjacent Nur and Natsumi. The
  mother/toddler drawing preserves child proportions. Held/transfer/held states
  prevent phone duplication; long reads retain it in Natsumi's hand. Exact text
  and the translator remain readable at 640px and 960px.
- Amsterdam: independent boxes open/flatten, three keepsakes appear, and complete
  reaching bodies keep feet planted and objects on measured palms. Each final
  release is under 50 world pixels. The Modena photograph is the final placement
  and completes the existing final memory. Completed objects restore on reload.

Initial supporting head proportions were corrected through whole-pose redraws,
not body-part patches. A long-held Namrata line exposed stale canvas caching after
her logical frame settled; the render key now tracks the actual selected frame
and stops idle redraws again. Actual painted-frame assertions cover that repair.

### Commands and outcomes

No dependency was installed or upgraded in this pass. The lockfile is byte-identical
with the pre-pass backup. Actual installed versions are Phaser 4.2.1, Vite 6.4.6,
TypeScript 5.9.3, Playwright 1.56.1 and YAML 2.9.1; Node 22.23.5/npm 10.9.9 were used.

| Command or current browser run | Result |
| --- | --- |
| `npm.cmd run check` | Typecheck and 520/520 unit/art checks passed. |
| `node scripts/test-script-source.mjs --verify-import` | 14/14; complete original-source comparison outside the explicit authorised exceptions. |
| Existing `build-cast.py`'s `scripted_character_assets()` | Reproduced all nine selected whole-sheet copies unchanged. |
| `python scripts/review-character-family.py` | Rebuilt current cast/outfit/gait contacts and all nine event-sheet contact rows. |
| `npm.cmd run build` | Passed TypeScript and Vite, 47 modules; main JS 1843.17kB, gzip 433.53kB. Existing 1800kB advisory remains. |
| `npm.cmd run build:portable` | Passed; self-contained `preview/PLAY.html`, 70,178,121 bytes (66.93MiB). |
| `node tests/review_events.mjs`, developer | 93/93, four fresh recordings/filmstrips. |
| `node tests/review_events.mjs`, exact portable file | 94/94, four fresh recordings/filmstrips against the final artifact hash. |
| `node tests/review_script.mjs`, developer | 96/96; all 17 settings, exact script, saves and refresh with one canvas/input listener. |
| `node tests/review_script.mjs`, exact portable file | 95/95; all 17 settings, 25 sections, 99 spoken beats and 46 directions. |
| `node .tools/review-events-production.mjs`, preview4173 | 13/13; served JavaScript bytes match the final local build exactly. |
| Existing polish / Journey runners, dev5173 | 46/46 and 16/16. |
| Existing four-activity / rear-climbing / anatomy runners, dev5173 | 118/118, 52/52 and 25/25. |
| `node tests/review_scale_polish.mjs`, dev5173 | 18/18, 169 actual runtime captures across all 17 settings. |

The 520 checks comprise source 12, playback 20, supporting 13, core 71, scale 59,
contact-scale 28, save 15, Journey 11, Japan 26, final-places 26, timing 48, art 125
and appearance 66. [Full check log](../tests/results/scripted-events/check.log).
Browser runners use installed Edge, real keyboard/pointer input and isolated
fixture saves. Developer URL is `http://127.0.0.1:5173/`; production preview is
`http://127.0.0.1:4173/`. Portable runs open the exact local Windows file URL with
`NED_HOST_KIND=portable`. `NED_*_OUTPUT` puts this pass under scripted-events/.

Polish/Journey preceded the final Castle approach correction; activity regression
preceded only the artwork-status metadata correction. Final event, source,
production, climbing, anatomy and scale runs use the final build. No existing
behavioral assertion was discarded. One climbing test sampled the previous canvas
before Journey painted: eight cycles proved its clock/contact stayed frozen.
The corrected test waits for the actual menu paint and verifies the same rear pose
returns on close. A separate Amsterdam polling race is covered by buffering actual
placement draws together with their matching read-only state. Both earlier failed
observations remain preserved beside the final reports.

### Evidence and remaining limits

[Evidence index and recordings](../tests/results/scripted-events/README.md),
[all-17 runtime scale comparison](../tests/results/scripted-events/regression/scale/all17-runtime-comparison.jpg),
[complete source-pose contact](../tests/results/scripted-events/art/complete-pose-sheets.png),
[asset preservation](../tests/results/scripted-events/asset-preservation.json).
Final report counts, dependency versions and exact source/build/export hashes are
recorded in [RELEASE_VALIDATION.json](RELEASE_VALIDATION.json).
The baseline folder contains the preceding compiled preview's four-scene images
and 6/6 smoke result; it is not proof of this final developer build.

All 50 previous runtime art files remain byte-identical; nine whole sheets were
added (59 files total). The build copies them intact. Built-in imagegen source
sheets and exact production prompts are in art-source/characters/supporting/.
Personal photographs are references only and are never bundled as runtime assets.
Current character contact tooling now uses the live meal sheets rather than the
retired guest pictures and generates scripted-character-contact.png as well.

Yingruo, Flora and Namrata are integrated reference-based drafts for likeness
review. The new meal drawings are also drafts based on established game art;
reference approval does not automatically approve newly generated poses. Friso
remains the authorised placeholder. Yingruo's unidentified belayer and the three
Graduates have positions/cues/interactions but remain invisible awaiting references
and art. No protagonist substitutes for them.

The actual direction ledger has **25 enacted / 21 partial or unavailable** entries
across the whole master. [SCRIPT_INTEGRATION.md](SCRIPT_INTEGRATION.md) lists exact
gaps: missing role artwork, dedicated carrying/finding poses, Naru vocal audio,
the retained furnished Amsterdam backdrop, and the unwritten personal message,
among other earlier staging/chronology/catalog discrepancies. Dialogue playing
is not treated as completion of those missing visuals. Physical F5 and native
hidden-tab behavior were not repeated; Journey/focus clock behavior was checked.

### Launch and future edits

Use `npm run dev` or F5 with **No Expiration Date — Edge** selected. The existing
Windows task waits for strict loopback port 5173; preview uses strict port 4173. The session-only
Journey Test toggle reaches every setting without granting rewards. Verification
servers are stopped at handoff so F5 can start its own server.

Edit words/cues only in the master YAML. SupportingCharacters owns identities,
reference/status metadata and contact positions; supportingArt, MealAppearance
and PlacementAppearance register whole source drawings/pins. StageDirections
adapts source actions; existing worlds/ files own safe floor targets and props.
See the concise replacement procedure in SCRIPT_INTEGRATION.md. Backgrounds,
actors, props, UI and saved state remain independent. Never edit generated HTML.

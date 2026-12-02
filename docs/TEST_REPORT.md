# NE visual and V2 verification - 2 December 2026

## Follow-up polish

The current [V2 source](../src/content/story-script-v2.yaml) adds two activity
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

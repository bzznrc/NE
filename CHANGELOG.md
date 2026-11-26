# NE — changelog

## Unreleased — NE identity and save continuity (26 November 2026)

- Renamed the product to NE throughout live branding, package/build metadata,
  Windows F5 labels, diagnostics and NE_* tool controls. The shared
  src/core/identity.ts holds the name, slug, save key and script schema.
- New progress uses ne.v06; valid legacy v6 and explicitly migrated v4 saves
  remain readable, with old keys retained as recovery backups. Schema stays 6.
- Updated only the master script's technical schema, title and header for the
  new identity. Spoken dialogue, directions, stable IDs and artwork are preserved.
- Kept the supplied workspace path, historical evidence, original filenames and
  reference/provenance material intact. Current verification is in docs/TEST_REPORT.md.

The entries below describe preceding versions and retain their historical
commands, labels and results.

# v0.9 - Amsterdam and Tenerife

## Unreleased — scripted friends and room events (26 November 2026)

- Corrected Yingruo's three poses to a woman with black hair and no facial hair;
  v3 is the reproducible source, with existing height, grips and dialogue retained.
- Dedicated reference-based Yingruo, Flora and Namrata poses, fixed wall contacts,
  attached ropes and source-timed acting inside the existing Castle hall.
- Lightweight character/pose/contact registry; Friso's authorised cooking
  placeholder, registered Turin dinner seats and independent arrival bags.
- Complete Osaka eating/drinking/care poses for five identities, with one
  translation-phone handoff between adjacent Nur and Natsumi.
- Progressive Amsterdam boxes/keepsakes, complete reaching bodies, measured palm
  attachment and the Modena photograph as the final interactive placement.
- Corrected birthday chronology to January2025; all spoken dialogue unchanged.
- Safe conversation-entry clearance and actual NPC-frame render-cache tracking.
- Missing reference artwork and other staging gaps remain explicit; no new
  setting, personal letter or protagonist substitute was invented.

## Unreleased — authoritative master script (26 November 2026)

- Renamed the supplied master to src/content/story-script.yaml and integrated
  its exact 99 spoken beats and 46 nonspoken directions across all 17 settings.
- Removed hardcoded dialogue and legacy per-scene story controllers; Vite and
  portable output compile the same strict YAML source at build time.
- Added ordered required/optional playback, practical existing staging and
  Amsterdam placement actions, with explicit gaps for missing artwork/content.
- Preserved 18 memory IDs, scene links and old schema 6 saves; additive section
  completion is validated, with idempotent rewards and reload/replay coverage.
- Source audit, playback/save tests and actual-host browser acceptance are
  documented in docs/TEST_REPORT.md; content conflicts in SCRIPT_INTEGRATION.md.

## Unreleased — refined cast and project cleanup (25 November 2026)

- Corrected walking thigh/hem discontinuities across all outfits with complete
  visible source legs; replaced broken seated cutouts with whole-body drawings.
- Replaced climbing limb assembly with two new eight-pose whole-body rear-view
  sprite sheets; removed authored route holds while retaining zoom and timing.
- Four-direction activity cues every 650–740ms; precision-based Score and locally
  saved per-activity Best, with small wrong/missed/offbeat penalties.
- Central climbing close-up and finite success-driven moves, without a live rope.
- Fresh developer, production-preview and exact portable runtime verification;
  four activity recordings and full normal story/Journey regression.
- Enlarged interaction rings, explicit < / > navigation and activity bullseyes.
- Fixed copied neighbouring shoes across outfits/poses and uncapped hair beneath
  Enrico's cap; added isolated-part and capped-face regressions.
- Rebuilt the illustrated cast at higher detail, with distinct four-outfit wardrobes,
  matching restaurant guests and registered water/canoe/climbing presentations.
- Fixed actor identity copying through paths and companion overlap on saved visits.
- Added white interaction circles, responsive text and Journey's small Test toggle.
- Consolidated old tooling/notes, removed redundant TypeScript config and deduplicated
  local caches/backups. Required package/lock/build files remain.
- Current verification and visual/motion evidence: docs/TEST_REPORT.md.

Older release entries below describe their historical versions.


- Three new settings (17 total): canal street, reference-based home, Tenerife coast.
- Green leather sofa, matching footstool, TV and open kitchen in Amsterdam.
- Separate sand navigation and bounded surf/windsurf turns on one coastal plate.
- Existing character atlases and all earlier location artwork preserved.
- Shared memory album, two-anchor scene scale, schema 6 save compatibility.
- Updated authoritative location roster and future-agent handoff; scripts stay open.
- Core, scale, artwork, Japan regression and final-place acceptance tests added/run.

---

# v0.7 - clean proportions and London

Matching leg artwork; finer Enrico hair/glasses; shared scale calibration;
corrected Turin glass table; five connected London studies; expanded tests.

# v0.6 - depth, boundaries, Windsor and Turin

- Preserved the approved sprites, foreground scale, seated scale and Modena art.
- Authored smaller rear scaling and a restricted Modena foreground corridor.
- Added Windsor town, Long Walk, Turin square and apartment previews.
- Added shared scene registry, fades, story-based actor changes and linked exits.
- Added global memory album paging and schema-6 per-scene save/migration.
- Added an explicitly labelled scene-preview browser (J).
- New content is draft; the dinner image is an illustration placeholder.
- Full Phaser/Vite build remains a local check due unavailable npm DNS.

# v0.5 — focused visual simplification

- Replaced mismatched head/body constructions with coherent full-body designs.
- One side view per protagonist; exact horizontal mirror for left facing.
- Vertical travel keeps facing; no front/back artwork or angle changes.
- Restrained distance-driven gait; static idle and seated poses.
- Removed every dynamic ambient citizen and the wandering child.
- Kept the approved backdrop and UI treatment; refreshed the two wooden chairs.
- Raised interaction markers clear of character faces.
- Preserved Modena's conversation, companion, memory, exploration and ending.
- Updated tests and handoff; no new world or mechanic.

# v0.4 - a playable level, not a screenshot exercise

- Retired the exact-image opening and screenshot-switching renderer.
- Added independent actors, transparent directional atlases, gait frames and seated poses.
- Added an arrival objective, conversation, scripted seating/standing and companion following.
- Split foreground props, scenery, character shadows and live interface.
- Added feet collisions, point routing, modal input, focus-loss handling and local progress.
- Kept a complete-image memory, optional observations and a fixed Windsor teaser.
- Preserved the six-world design and factual relationship history for future agents.
- Added core and live-browser regression tests. Phaser local integration is still a separate check.

## 0.8.0 - Japan setting pass

- Four scenes: Tokyo night, Osaka meal, Toya canoe, Toya ice-cream/festival park.
- Live seated conversation, translation-phone panel and small Naru care beat.
- Separate canoe/paddles, safe water navigation and harmless bee/paddle moment.
- Four complete illustration-placeholder memories in the shared album.
- Paginated scene browser, with all ten older locations retained.
- Fixed a cross-scene album-close/Modena stand-up assumption.
- Existing main-character walking artwork is unchanged.
- Updated location inventory, source art, tests and agent handoff.

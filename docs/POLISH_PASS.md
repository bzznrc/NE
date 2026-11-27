# NE — current likeness handoff

Current appearance: [LIKENESS_PASS.md](LIKENESS_PASS.md).
Shared style: [ART_REFINEMENT.md](ART_REFINEMENT.md).
Sources/prompts: [LIKENESS_SOURCES.md](LIKENESS_SOURCES.md).
Verification and exact evidence scope: [TEST_REPORT.md](TEST_REPORT.md).

- [x] Updated every loaded Nur/Enrico model and portrait from the supplied identity references.
- [x] Applied shoulder-length loose hair, tapered men's haircut, distinct photo-based glasses and coordinated clothing palettes.
- [x] Removed all live climbing helmets/straps and warmed Namrata's complexion naturally.
- [x] Preserved complete seated/rear/event bodies, measured grips, intact walking legs and fixed scale; repaired hair margins and short-blazer contours.
- [x] Grounded the single translation phone's middle slide on the table, using the existing whole held poses.
- [x] Final check572, both builds, fresh motion reviews, all-17 source traversal and final affected-scene/production verification passed.

build-cast.py selects likeness/ explicitly and keeps the previous pixel sources
only for unchanged supporting art. Missing selected sources fail preflight;
never silently borrow a preceding protagonist frame. Original photos stay
outside the repository and runtime package. Current evidence is under
tests/results/likeness/. Both owned review servers are stopped.

The notes below describe preceding passes.

---

# NE — art-refinement handoff

Current visual authority: [ART_REFINEMENT.md](ART_REFINEMENT.md).
Sources/prompts: [ART_REFINEMENT_SOURCES.md](ART_REFINEMENT_SOURCES.md).
Final checks, evidence scope and limitations: [TEST_REPORT.md](TEST_REPORT.md).

- [x] Replaced glossy/animoji detail with one restrained warm pixel family.
  Complete Nur/Enrico outfits, seats, portraits, rear climbs, reaches, canoe,
  surfing/windsurfing and new four-pose carrying/lowering sequence are integrated.
- [x] Restyled the required supporting pose sheets, retaining identities,
  reference status, whole bodies, measured props and independent event timing.
  Opaque red helmets now survive transparent-edge preparation.
- [x] Reworked gait cadence and intact-leg contours/grounding. Reviewed every
  outfit/seat contact and actual walking, scripted-event and sports recordings.
- [x] Opened Amsterdam's foreground promenade and repaired boundary step-aside.
  Larger fixed-edge arrows, separated clear rings and shared visible hits replace
  point tooltips/retired rectangles. Toya's return has its proper left arrow.
- [x] Corrected Castle floor-reaching rope pairs/top clips and added the matched
  native-resolution wall crop. Friends' live upper endpoints meet painted clips.
- [x] Final check/build/portable, all-17 source traversal, four activities,
  Castle events, scale/geometry, exploration and production routes passed.
  Story wording, 17 settings, 18 memories, identity and schema6 continuity stay.
- [x] Owned browsers/verification servers closed; final portable SHA begins
  7bb697e8. [Full validation](../tests/results/art-refinement/validation.json).

Unnamed Graduates/belayer still await references and stay invisible; Friso remains
the authorised placeholder. Other source staging and unwritten-message gaps are
recorded in SCRIPT_INTEGRATION.md.

Earlier handoff follows as historical evidence.

---

# NE — current handoff

- [x] Keep NE as the complete name; shared technical identity lives in
  src/core/identity.ts. Both hosts reuse index.html and applyIdentity; current
  tools/diagnostics use NE_* / window.__NE__.
- [x] Keep schema 6 and all stable story IDs. New saves use ne.v06; valid old v6
  and explicitly migrated v4 saves remain recovery sources without deleting them.
- [x] Preserve all 17 settings, 18 memories, approved dialogue/directions and
  existing artwork. Only the YAML's technical schema/title/header change here.
- [x] Fresh checks: typecheck + 533 unit/art, source import 15, all-17 developer
  101/101 and exact portable 100/100, production 11, UI 46 and Journey 16.
  All 59 art files and non-branding master bytes are unchanged; both builds pass.
- [x] All browser contexts/owned servers closed; no 5173/4173 listener or stale
  managed state remains. F5 labels/readiness match; native F5 was not pressed.

The preceding scripted-event pass remains intact: Castle friends/ropes, Turin
cooking/seats/bags, five Osaka identities/phone/care, and Amsterdam complete
reaches with the Modena photograph last. Yingruo's v3 sheet is the corrected woman
with black hair. References remain drafts; Friso is the authorised placeholder.
Unnamed Graduates/belayer and other staging gaps remain in SCRIPT_INTEGRATION.md.
No personal ending message was invented. Previous counts/media are historical
evidence, not proof of a new build.

For future edits: story-script.yaml owns words/events; worlds/ and journey.ts own
existing layout/routes. SceneScale + scaleProfiles own calibration. CharacterAppearance
chooses outfits; SupportingCharacters/supportingArt and MealAppearance/PlacementAppearance
register identity, whole drawings and contacts. activities/settings.ts attaches
the shared mechanic. ARCHITECTURE.md and SCRIPT_INTEGRATION.md explain these seams.
Use the existing build-cast.py; do not edit generated portable HTML. Preserve
recorded art prompts as provenance.

Identity-pass baseline: .tools/ne-rename-before.zip. Fresh evidence:
tests/results/ne-rename/. Older backups and personal references remain intact;
the supplied workspace folder is intentionally unchanged. No Git metadata exists.
Run npm run dev or F5 → NE — Edge on strict loopback port 5173.

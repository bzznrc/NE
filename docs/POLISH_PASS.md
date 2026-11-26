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

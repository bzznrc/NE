# Small shared runtime

One Game, SceneRenderer and InputController serve the actual Phaser/Vite host and
the generated portable file. main.ts holds the thin Phaser scene; shared.ts sets
up both hosts' session, input, save lifecycle and diagnostics. CSS is the only
canvas-centering rule. No framework migration or second game was introduced.
index.html is also the single host document. Vite's HTML transform and the
portable builder both call core/identity.applyIdentity before serving/embedding
it; the export substitutes its canvas, inline styles/assets and compiled entry
without maintaining a separate page template.

- core/identity.ts owns the complete product name NE, slug ne, canonical save
  key ne.v06 and technical script schema ne/dialogue-script/v1. Runtime and build
  templates share these constants. Scene/character/memory IDs and authored
  content are independent of branding. Current tools use NE_* environment names
  and window.__NE__ read-only diagnostics; historical evidence retains old labels.
- core/Game owns session/progression, transient Journey selection and activity
  dispatch. Current memories derive from saved IDs; there is no second unlock flag.
- content/story-script.yaml owns every authored line and scripted scene in all 17
  settings. ScriptedStory owns the ordered playback cursor and stage-action adapter;
  Game delegates dialogue/input to it. StageDirections retains physical water hooks
  and the shared unpacking contact configuration.
- content/masterScript binds the source to existing layout definitions and derives
  dialogue views from the same beat objects. sceneHelpers contains small geometry/
  interaction constructors. Legacy per-scene dialogue/story controllers are removed.
- content/journey contains the explicit provisional route. Normal play requires
  earned memories; the small Journey Test toggle grants transient review access.
  Toggling access neither awards memories nor resets saved progression; ?review=1
  remains a development shortcut.
- Actor.calibration points directly to the scene's authored far/near references.
  SceneScale.contactScale is the one interpolation for floor and elevated planes.
  No copied depth arrays, copied guide heights, actor counters or sizing fallbacks.
- ui/Interface and tokens own the complete presentation and shared text/image/link
  helpers. There are no album/pause/settings screens or invisible menu sub-modes.
- TimingController and ActivitySession retain the shared timestamp mechanic and
  adapter; the existing stages draw contact-driven bodies/equipment independently.
- SaveStore retains schema 6 and the explicit original 4 migration. Optional
  per-scene scriptSections records completed source sections; absent/malformed
  additions cannot discard older memories, visits, observations or activityBests.
  Unknown stable IDs survive. Old rewards do not silently complete newly integrated
  source sections. Removed settings are ignored. Reload saves the safe position.
  It reads a valid canonical ne.v06 first, then a valid legacy
  no-expiration-date.v06, then migrated v4 data. New writes use only ne.v06;
  legacy keys remain recovery backups. Read/write errors and corrupt canonical
  data cannot silently hide a valid legacy save or wipe existing progress.

platform/shared.visualState includes only visible values, so static world/menu
screens do not repaint or upload a full canvas to the GPU every frame. Movement,
dialogue, transitions, timed cues and active care/water animation still redraw.
If adding visible state, include it in this signature; revealSelection is included
so selecting an already-selected offscreen row scrolls/repaints correctly.

The portable builder embeds the same relative TS modules, CSS and runtime assets.
Asset masters and private references are not loaded by gameplay. No event bus,
ECS, editor, account system or game backend is needed for content authoring.

## One source-to-runtime script path

`scripts/script-source.mjs` uses the locked `yaml` development dependency to parse
UTF-8 with strict syntax, duplicate-key rejection and aliases disabled. The same
validation/module transform serves the Vite pre-plugin and portable import resolver.
Both compile the canonical YAML to an in-bundle object and source SHA; no YAML
parser, generated dialogue TypeScript/cache, network request or CDN is needed at
runtime. Malformed source fails the build; invalid location bindings fail content
assembly and the source checks instead of using legacy speech.

Types in core/types.ts distinguish dialogue beats (speaker/text/delivery) from
nonspoken direction beats (text/action/action_options). RuntimeScript/ScriptSection
carry semantic and stable runtime bindings. SceneDefinition retains layout/catalog
data; attachMasterScript verifies existing interaction/memory IDs, derives the
SceneContent dialogue views and attaches the common ScriptedStory. Story text is
never copied into those adapters or split into it/en dictionaries.

Sections unlock in authored order, ignoring optional sections as prerequisites.
Completion saves its stable section ID and grants its listed memory IDs once.
Stage actions pause the same ordered cursor for movement, elapsed pauses or explicit
placement input; Journey/focus loss freezes that clock. Unsupported staging retains
the exact source direction in a diagnostic ledger as preserved-gap and is never
displayed as speech. Script diagnostics and visible staging participate in the
shared dirty-render signature. See SCRIPT_INTEGRATION.md for bindings, editing and
the full acknowledged gaps; TEST_REPORT.md owns current verification evidence.

## Small supporting-character and event layer

SupportingCharacters.ts contains stable IDs/names, reference and artwork status,
pose subsets, relative adult heights and plain per-session actor/rope/hold state.
Unknown references remain invisible pending roles; Friso is an explicitly
authorised placeholder. No supporting role borrows a protagonist's appearance.
The vocabulary includes idle/walking/seated/gesturing and context poses, but each
character exposes only its authored subset; missing animations are not faked.

supportingArt.definePoseSheet is the common registration boundary for supporting,
meal and placement sheets. Complete native source rectangles share one authored
upright-height reference and named contact pins. SceneScale's floor/chair/wall
plane and stable relative height apply once; changing a crouched visible box
never rescales the body. Replacement photographs change the visual specification,
sheet and registration data while the character/event IDs remain intact.

SupportingStage depth-sorts the named Castle actors, static Flora wall holds,
contact-pinned rope segments and Turin actors/props. Missing rope endpoints are
explicit gaps rather than phantom bodies. Turin uses existing complete lead
seated drawings and a clipped layer of the unchanged glass tabletop for correct
near/far occlusion. No character is cut from a background or assembled from limbs.
MealAppearance supplies four whole seated/upper-body sheets for five identities;
Natsumi/Naru remain one coherent mother/high-chair pose. Its phone helper selects
one held endpoint or one moving prop, with Nur adjacent to Natsumi. PlacementAppearance
supplies complete reach bodies and measured palms, while ScriptStage draws the
independent Amsterdam cartons, bag, keepsakes and photograph.

YAML dialogue `stage` metadata selects short cues/meal phases; direction
`action_options` supplies explicit durations/blocking waits. Game owns the shared
clock and plain `supporting`/`scriptPresentation` state; ScriptedStory reuses its
small pending pause/motion/input states. It reuses ordinary nav paths for entry
clearance and placement approaches. If a close follower needs room, the first
authored beat waits at index0 until the existing safe step aside finishes.
No teleport, extra story beat, general cutscene framework or per-character input
listener is introduced. Journey/focus loss freezes the same clocks and movement.

Completed section IDs reconstruct placed props on reload; partial transient
animation resumes from the last consistent section checkpoint. Three keepsakes
precede the final photograph, which completes the existing Amsterdam memory.
Read-only snapshots expose actual supporting pins/frames/ropes, meal phone state
and placement palms/feet/release contacts for browser assertions. The dirty-render
signature includes active event clocks/phases and selected whole-pose frame keys,
so a delayed gesture settling back to idle repaints even after its gesture timer
ends. No second simulation serves export.

`scripts/build-cast.py` also copies the complete scripted pose sheets from
art-source/characters/supporting. Runtime imagery stays local and excludes the
personal reference photographs. SCRIPT_INTEGRATION.md separates enacted staging,
reference drafts, placeholders and remaining art/audio/content gaps.

## Project files and generated bulk

The small root configuration is necessary: `package.json` defines dependencies
and commands, `package-lock.json` fixes their reproducible versions, `tsconfig.json`
checks all TypeScript, and `vite.config.ts` fixes the local ports/build settings.
There is only one TypeScript configuration. `npm run typecheck:core` is a retained
command alias to the full typecheck; `npm run check` runs all unit/art checks.

The Explorer nests the root configs under package.json and excludes generated
folders; search skips the same bulk. This changes the working view, not the files.
`src/`, `public/assets/` and `art-source/` contain the code/runtime art/master art.
`node_modules/` is installed third-party code, `dist/` and `preview/PLAY.html` are
rebuildable exports, and `tests/results/` contains generated visual/test evidence.
`.tools/` contains this machine's Node runtime, cache, browser profile and backups.
The browser profile can contain saves and must not be treated as disposable.

Superseded release/policy notes are consolidated verbatim in HISTORY.md. Retired
source/review files are recoverable from `.tools/archive/structure-before.zip`;
the manifest records their hashes. The four retired character builders are
replaced by `scripts/build-cast.py`, with originals verified in
`.tools/archive/character-builders-before.zip`. All 292 older evidence entries
were verified byte-for-byte in the existing `.tools/before-minimal.zip`, so the
duplicate evidence ZIP was removed. The restoration locator is
`.tools/archive/previous-polish-evidence-manifest.json`. The latest minimal comparisons stay
under tests/results/minimal. Archiving evidence reduces visible file clutter, not
its image/video payload; the size report records that distinction explicitly.

The historical 25 November 2026 structure snapshot counts **120 -> 93 active files** across
root/config, docs, source, build tooling and browser/unit runners. Generated
results and dependencies are excluded from that count. The actual game source,
runtime assets and preserved art masters total about **67 MiB** after the detailed
cast replacement; private references add about 3.6 MiB. The multi-gigabyte working
folder also contains local tools, browser data, backups and visual evidence.
See [the measured size map](../tests/results/cast/structure.json) for before/after
weights with and without backups. Reproducible cache cleanup freed about 191 MiB;
another 371.6 MiB was freed by removing the verified duplicate archive. All
historical recording content remains recoverable from the canonical baseline ZIP.

Activity scoring lives in TimingController; ActivitySession moves the same earned
progress and completes finite whole-frame rear climbing moves. Forty data-defined four-way cues
share timestamp judgment and penalties. SaveStore accepts optional schema 6
activityBests while preserving older memories/visits. Game commits a record only
after a completed manual run. ActivityStage owns the separate camera/cue/Score/Best
presentation; the world transform never changes simulation or UI coordinates.
ClimbingRig now draws one dedicated complete-body rear sprite from a 4x2 atlas.
The protagonist activity's former limb assembly/IK and generated holds are retired; climbingRoute maps
earned progress to frames only. Rear source sheets use one uniform scale and
authored pelvis registration in the existing character compiler.
The scripted Castle friends use their own complete poses, ropes and four fixed
Flora contacts inside that same hall. These do not change the rope-free protagonist
activity or add a setting. Its optional clock pauses during source dialogue; the
hall presentation returns while that dialogue plays, then the activity resumes.

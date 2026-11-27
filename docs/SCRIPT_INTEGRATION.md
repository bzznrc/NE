# Master script integration

[`src/content/story-script.yaml`](../src/content/story-script.yaml) is the single
authoritative dialogue and scripted-event source: 4 acts, 17 settings, 25 sections
(3 optional), 99 spoken beats and 46 nonspoken directions. All approved spoken
wording, punctuation, languages, speakers, order and delivery notes remain exact.
Historical writing and memory captions cannot override this master.

The current technical schema is `ne/dialogue-script/v1`, shared through
`src/core/identity.ts`; the master title/header use the full game name NE.
These identity fields do not rename stable story IDs or change authored beats.
Only the original-source comparison audit accepts the preceding schema. Live
builds require the current schema; the audit is not a second dialogue source.

The user expressly approved two authored changes in the event pass: Nur's party
is **January 2025**, and Amsterdam's remaining-keepsakes direction now precedes
photograph placement so the photograph is the last interactive action. No personal
ending message was supplied or invented.

## Content and bindings

Semantic source IDs/titles remain in the YAML. `runtime_id` binds each setting
to its existing scene; section `id`, `interactions` and `memory_ids` select
existing triggers/rewards. Required sections retain their authored order;
optional sections never gate later required sections. Aliases open the same
ordered section rather than duplicate scripts.

| Source # | Existing runtime scene | Section IDs (`?` optional) |
| --- | --- | --- |
| 1 | modena-2019 | greet, weekend?, depart |
| 2 | windsor-town | home, phone, adulting? |
| 3 | windsor-long-walk | book |
| 4 | turin-square | news |
| 5 | turin-apartment | dinner, visit? |
| 6 | wembley-olympic-way | concert |
| 7 | vonder-apartment | games, barilla |
| 8 | vonder-common | birthday |
| 9 | castle-garden | arrival |
| 10 | castle-top-rope | yingruo, flora |
| 11 | tokyo-night | night |
| 12 | osaka-sushi | sushi |
| 13 | toya-lake | view |
| 14 | toya-farm | icecream |
| 15 | tenerife-coast | water-intro |
| 16 | amsterdam-canal | canal |
| 17 | amsterdam-apartment | unpack, last-box |

`scripts/script-source.mjs` strictly parses UTF-8/YAML at build time for Vite
and portable export. Both bundle the same object and source hash; no runtime
parser, CDN, generated dialogue source or fallback dictionary exists.
`masterScript.ts` validates scene/trigger/reward bindings and derives typed
views. `ScriptedStory.ts` owns the ordered cursor and bounded waiting for
walking, pauses and placement input. Dialogue `stage` metadata selects gestures;
direction `action`/`action_options` selects nonspoken actions and timing.
Neither adapter contains substitute speech.

## Implemented moments in existing settings

- **Castle hall:** dedicated complete reference-based Yingruo, Flora and Namrata
  sheets provide hanging/shouting, awkward squat/look-down and belaying/advice
  poses. Harness, hand, brake/device and floor pins determine the rope segments.
  Four small Flora hand/foot holds are fixed wall props, registered once rather
  than moving with her animation. Source timing includes the 900ms tightening
  action and 750ms look-down before Flora's final line. The unidentified Yingruo
  belayer remains an explicit missing-art role; no protagonist impersonates them.
- **Castle approach:** the existing ropes/group/progress inspect IDs lead to safe
  mat positions; one small Namrata foot-space obstacle prevents walking through
  her stance. Where the corridor has room, dialogue waits at beat 0 while the
  existing follower path makes a short, continuous clearance step. No teleport or source
  direction is skipped. The optional protagonist timing climb remains a separate
  presentation in this same scene: its clock pauses under story dialogue, which
  shows the hall, then resumes safely.
- **Turin apartment:** the explicitly authorised tall, slim, curly-haired Friso
  placeholder prepares carbonara at the existing stove. A 1300ms preparation
  window makes stirring/steam visible before his first exact line moves the pan
  off heat. Nur and Enrico use their own complete seated drawings with near/far
  chair contacts and the existing glass-table foreground. Three Graduate seat,
  looking/reaction and depth bindings exist; their unreferenced faces are not
  invented. Enrico's arrival uses four complete carry/lower/release/return drawings
  at fixed feet inside this apartment. Independent bag handles follow the measured
  hand through the existing900ms cue and stay on the floor when his body rises.
- **Osaka:** four registered complete seated/upper-body sheets preserve five
  distinct identities: Nur, Enrico, Yugo, Natsumi and Naru. Mother and child share
  a complete care drawing with child/high-chair proportions. Source metadata
  drives small eating, drinking, looking, translation and care poses. Nur sits
  beside Natsumi, making the 1600ms phone pass short. Exactly one phone is held
  in each endpoint pose or drawn independently during transfer; it never crosses
  the other adults or duplicates. Long reads keep the phone in Natsumi's hand.
  The complete reaching/care pose works; dedicated vocal-noise audio is absent.
- **Amsterdam apartment:** independent cartons open/flatten as three keepsakes
  are arranged, and the room gains the existing illustration keepsakes and
  Modena photograph. E starts a safe walking approach; the other protagonist
  clears the placement space first. Two complete reach poses per protagonist
  retain their feet and measured palms. Props stay attached through the reach,
  then make a measured release of at most 50 world pixels onto the table.
  The final Modena photograph alone finishes the section and awards the existing
  home memory. The furnished background is retained; there is no new room plate
  or invented personal letter.
- **Existing moments retained:** Modena's safe seating and departure pause;
  source-controlled Toya canoe paddling, wasp/acceleration and ice cream; and the
  optional Tenerife introduction into Nur surfing/Enrico windsurfing still use
  the shared runtime. No new setting or dexterity story gate was added.

All sequences pause under Journey and focus loss. Leaving mid-sequence restarts
from a consistent completed-section checkpoint; completed props reconstruct
without replaying speech or rewards. Transient animation clocks/paths are not
persisted. Schema 6 and all 18 memory IDs remain unchanged; optional per-scene
`scriptSections` still preserves older visits, observations and activity Bests.

## Artwork and remaining gaps

Registry status distinguishes integrated **reference-draft** art from final
likeness approval. Yingruo, Namrata and Flora use their supplied references.
Yingruo's current v3 sheet corrects her to a woman with black hair and no facial
hair; earlier masculine/brown-haired drawings and prompts are superseded.
The new Osaka meal drawings are also drafts: their established game-art references
do not imply approval of the newly generated poses.
Friso is explicitly a **placeholder** awaiting his real reference. The unnamed
Yingruo belayer and three Graduates have positions, contacts and cue timing but
remain invisible **pending** artwork. Other named speakers without references
also receive no invented actor or reassigned portrait.

The fresh runtime traversal records **25 enacted / 21 preserved-gap directions**
out of 46; partial enactments deliberately remain gaps. See the generated
[direction ledger](../tests/results/ne-rename/direction-ledger.json) for
every exact direction, action and concrete limitation. This count is not a claim
that every animation or likeness is finished; current visual/recording review
belongs in TEST_REPORT.md.

| Area | Preserved discrepancy or remaining work |
| --- | --- |
| Vonder chronology | The June 2026 Barilla section still precedes the now-correct January 2025 party in supplied source/navigation order. The party year is corrected; the rest of the chronology was not silently rewritten. |
| Tenerife order | Master Tenerife15 remains an optional branch from Amsterdam canal in Journey. It is not made mandatory; the route is still provisional. |
| Turin duration | The source says six months; older notes say roughly four. Source wording wins. No passage-of-time montage is authored. |
| Windsor/Long Walk | Outdoor settings still lack the groceries/bedroom/bed, bench/book/running-shoe tableau and visible phone vibration. Exact conversations remain available. |
| Other existing staging | Modena's parked-car context, Wembley arch lighting, separate console/controller objects, later Vonder return, Paul/Bianca interactions, Castle bag carrying and Tenerife beach equipment carrying remain partial/unavailable. No new backgrounds or dialogue fill these gaps. |
| Castle/Turin art | Yingruo's unnamed belayer and the Graduates need references and dedicated art. Friso's placeholder does not establish his likeness. Turin's Enrico arrival now has four dedicated complete carrying/put-down/return poses. |
| Osaka audio | The plate-reaching/care drawing is integrated; Naru's specified vocal noise has no audio asset. |
| Amsterdam | The canal pointing pose, partly empty room plate and dedicated photograph-finding/holding pose remain gaps. Complete placement/reach poses are integrated. The final personal-message direction remains unwritten and nonspoken. |
| Catalog metadata | All memory IDs/assets/titles/captions remain; only the birthday chronology subtitle changes to January2025. Toya's caption/internal bees ID still differs from the scripted wasp; its live control says Replay scene. Amsterdam/Tokyo/Turin/Castle retain stale editorial captions about unwritten content. These are flagged catalog notes, never alternate script authority. |

## Editing and replacing artwork

1. Edit dialogue/events only in `story-script.yaml`; preserve exact approved
   speech and source ordering unless the user expressly changes them. Keep stable
   section, scene, interaction and memory IDs.
2. Add cues/timing through `stage` or `action_options`, then the small existing
   adapter. Physical layout stays in worlds/, connections in journey.ts, and
   unpacking contact points in StageDirections.ts. Unsupported actions remain
   explicit ledger gaps; never turn direction text into dialogue.
3. Replace supporting art in `SupportingCharacters.ts`/`supportingArt.ts`:
   keep the character ID and cue IDs, update the visual specification, complete
   pose sheet, measured source rectangles/standing reference and contact pins.
   MealAppearance/PlacementAppearance use the same whole-pose registration helper.
   Do not paste heads/limbs, recolour another person or reuse a protagonist.
4. Keep generated sources/provenance under art-source/characters/supporting.
   `scripts/build-cast.py` copies these complete sheets to runtime alongside the
   existing cast. Regenerate rather than hand-patching portable HTML.
5. Run source/playback/supporting, core/save and applicable scene checks, then
   both builds and real developer/portable browser acceptance. The import audit
   permits only the technical NE schema/title change, explicit 2025 correction,
   photograph-last direction swap, birthday chronology metadata and three Castle target/one footprint changes;
   all speech and other original content remain recursively compared.

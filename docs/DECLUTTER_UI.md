# Places and navigation

The design authority is [DECLUTTER_PASS.md](DECLUTTER_PASS.md). This replaces
the earlier branch-arrow layout and picture gallery described in historical
art-refinement reports.

The route has 17 places. Tenerife follows Vonder common room and precedes
Castle garden; Amsterdam home is last. Every world view has one literal `<`
at (64,500) and one `>` at (1608,500). The first back arrow and last forward
arrow stay visible with reduced contrast. Their generous pointer targets
consume clicks without walking or wrapping. The same two arrows remain usable
during optional activities.

`routeInteractions` and `visibleInteractions` supply drawing, pointer hits and
read-only host diagnostics. Distinct source outcomes receive one ordinary
point each. Authored markers stay at their scenery/person anchors; the UI does
not move them across furniture. White 10/12px rings retain their dark keyline;
only activity points have a central dot. Hovering adds no tooltip.

Journey is a text roster of places. Its controls are Go/Resume, Close and the
small session Test toggle. Up/Down, Home/End, Page Up/Down and wheel scrolling
work on the roster. J, M and Escape open the same menu. No collection gallery,
picture thumbnails, counters, memory paging, Remember control or ending panel
remains in the interface. Ordinary navigation is independent of Test and story
completion. Legacy picture IDs remain save data owned by Game/SaveStore.

## Verification

Source checks completed during this pass:

- Journey: 13/13. Includes all17 fixed-arrow mappings in both directions,
  disabled pointer consumption, activity exit, the places-only menu and a
  fresh/completed-prefix marker audit. Every distinct enabled outcome has a
  visible point; ordinary circular pointer targets do not overlap. Detailed
  audit: `tests/results/declutter/ui/all17-marker-audit.json`.
- Core: 72/72. Required source timelines play twice across all17 places, retain
  seeded known/unknown legacy IDs through reload, and create no picture awards.
  Existing physics, gait, collision, following, focus and storage checks remain.
- Timing: 48/48. Existing scoring, Best, controls and timing-boundary checks
  remain; retries/skips preserve legacy IDs without creating awards.

`tests/review_journey.mjs` now exercises ordinary fresh-session navigation,
both route boundaries, the complete route in both directions, menu input,
small windows, activity arrows and source-language dialogue using real browser
pointer/keyboard input. `tests/review_exploration.mjs` uses the current single
arrow and Toya route index. These runners are prepared; browser acceptance and
visual review of final build captures are recorded by the final integrated
pass. Unit counts alone do not establish visual quality.

The default and script npm browser commands now run `review_declutter.mjs`,
which validates ordinary all17 source playback. The former `review_polish.mjs`
and `review_script.mjs` remain clearly marked historical evidence. The focused
events runner retains Castle rope/body, Turin pan/arrival and Osaka chair/phone
contact checks; its Amsterdam case now verifies quiet conversations without
retired props/tasks. Activity visits resolve their index from `journeyStops`.

## Authored world points

The seven world definition files now contain only the canonical source entry
for each conversation. World travel portals and duplicate aliases are removed;
all travel uses the shared route arrows. The only non-source world entries are
Tenerife's internal ashore/turn controls, used by its explicit activity dispatch.
Unused `observe` reward IDs and Modena's runtime picture asset are removed;
legacy catalogs remain for save recovery.

All17 settings were inspected against their complete background composition.
The new bench point sits beside its right arm, with a connected approach at
(330,795). Amsterdam's street conversation now sits near its actual promenade
approach, rather than over distant water/bicycles. Its home has one conversation
point at the outside edge of the green footstool/sofa, approached on the clear
floor at (720,740). Other points sit at the relevant door, counter, table,
stadium, climber, lake or shop. No walk polygon, collision obstacle, scale
profile, supporting-person contact or furniture was changed.

`tests/results/declutter/ui/all17-world-navigation-audit.json` records all
25 canonical source IDs, markers and approaches. Every source approach is
exactly walkable and reached through safe path segments from its scene spawn.
Core's existing per-scene navigation regressions now enforce exact approach
contact, in addition to the prior radius/segment checks. Fresh full-scene
browser captures remain the final check against live actors.

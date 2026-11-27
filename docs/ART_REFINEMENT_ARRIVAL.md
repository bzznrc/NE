# Turin arrival model

Reference: [current design brief](ART_REFINEMENT.md), required coverage and motion.

Enrico now has a dedicated four-pose whole-body sequence for the existing Turin
arrival: carry, lower, release, return upright. It matches the restrained pixel
walking family, checked shirt, fair hair, beard and glasses. Built-in imagegen
used the current walking-source sheet as its identity/style reference; the exact
prompt and measured source contacts are in
`art-source/characters/pixel/enrico-arrival-production.json`.

`ArrivalAppearance.ts` registers every complete drawing against measured planted
shoes. The source has one standing638px reference; SceneScale and Enrico's222/208
identity height apply once. Existing900ms bagsProgress selects held poses, so
Journey and blur pause the same event clock. There is no independent animation
clock, body-part assembly or per-frame fitting.

Both independent bag handles share the measured carrying hand. The luggage moves
with each complete lowering pose, reaches the existing floor on release, and
stays there when the body returns upright. Source feet remain fixed at (448,837).
The diagnostics expose the rendered frame, feet, hand, bag grip and floor contact.
The existing arrival-bags/bags-down cues can now report this direction enacted.
Dialogue, timing, section IDs and saves are unchanged.

Typecheck and15 supporting checks passed, including actual draw-call source
sampling for all four complete poses, held-handle registration, one fixed scale,
grounded release and unchanged bag location after returning upright. Four actual
renderer pose inspections against the Turin background were reviewed under
`tests/results/art-refinement/arrival/posed/`; they show the hand-held suitcase,
lowering, grounded release and upright return. These are labelled posed renders,
not gameplay.

The actual four-room event routes subsequently passed on both localhost and the
exact portable file. `tests/results/art-refinement/events/developer/report.json`
and `events/portable/report.json` include the new arrival checks: all four complete
frames were actually painted, exactly one illustrated visitor appeared, handles
stayed on the measured hand, and released bags remained grounded. Their Turin
recordings were reviewed alongside the posed renders. Those runs preceded only
the independent Castle helmet-alpha/rope-anchor and Toya marker fixes; Turin
source, rendering and assets are unchanged by those later repairs.

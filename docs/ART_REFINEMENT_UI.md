# Navigation and exploration refinement

Design reference: [ART_REFINEMENT.md](ART_REFINEMENT.md), especially its
exploration/interface and motion requirements.

## Implemented

- Travel uses literal 64px `<` / `>` glyphs at logical x64 / x1608, y500.
  Additional exits in the same direction use y612, y724 in the same edge lane.
  Previous/revisit connections stay on the left. Forward/optional branches stay
  on the right. Centered place titles and subtitles are unchanged.
- White rings keep the registered 10/12px radii, with a dark keyline for contrast
  over pale paving. Ordinary points receive at least 94px centre spacing. Activity
  points retain their dot. Nearby labels and actor E tooltips have been removed.
- Marker layout supplies both drawing and pointer targets. Old broad rectangles
  over scenery no longer activate objects; clicking a drawn point still uses its
  authored scene approach and action. Keyboard E and Journey/Test remain intact.
  Toya's enabled Osaka return is now shown as the fixed left arrow; an inherited
  rendering exclusion previously suppressed that unique portal's mark.
- Read-only host diagnostics expose `snapshot().interactions`, including the
  actual laid-out markers/hits. Browser acceptance runners now click those exact
  visible positions rather than retired tooltip/rectangle coordinates. Script
  source metadata stays separate and unchanged.
- Amsterdam's foreground paving is now a connected promenade. Its navigation
  graph grew from five collinear nodes to forty nodes over 286px horizontal and
  132px vertical extent. Flowers, bollards, bikes, railings, water and the nearby
  painted faces remain outside the accessible region. The old unsafe (572,812)
  and (672,745) positions remain excluded. Foreground actors may naturally pass
  in front of the more distant painted visitors' lower legs. Explicit markers
  sit over the canal water (1110,620) and red bicycle (1280,750), with separate
  safe pavement approaches; they no longer sit on the arriving protagonists.
- An actual walk exposed a follower trapped against the right boundary. The
  existing step-aside search now prefers reachable full standing room on the
  open side over a tiny outward move. Movement remains continuous, within safe
  bounds, with x/y-only path targets and stable readonly identities.

## Audit and verification

The source navigation audit covers every graph node in all seventeen settings:
[navigation-audit.json](../tests/results/art-refinement/ui/navigation-audit.json).
All nodes connect to their arrival. Amsterdam was the only zero-width graph.
Other walking settings already expose 418–1210px of horizontal graph extent;
the Castle hall deliberately remains a broad shallow floor lane below its wall.
Osaka stays a seated vignette and Toya stays a whole-canoe water composition.

The active-action/marker audit covers forty-six in-memory scenarios: every source
section-completion prefix across all seventeen settings, plus beach/surf/windsurf
control phases. The final audit has zero unique hidden actions and two intentional
same-sequence/same-point aliases. Before/after evidence is in
`tests/results/art-refinement/ui/active-marker-audit*.json`.

Focused source checks pass for fixed arrows, spacing, exact visible-marker
pointer dispatch, old hit retirement, Amsterdam walkability, safe blocked points,
and continuous follower clearance along four promenade destinations.

Frozen-build browser results:

| Route | Result | Evidence |
| --- | --- | --- |
| Developer UI, real pointer/keyboard | 16/16 | `tests/results/art-refinement/ui/developer/` |
| Portable UI, real pointer/keyboard | 16/16 | `tests/results/art-refinement/ui/portable/` |
| Developer promenade traversal and recording | 6/6 | `tests/results/art-refinement/exploration/developer/` |
| Final exact portable promenade, edge travel and Toya return | 7/7 | `tests/results/art-refinement/exploration/portable/` |

All sixteen captures from each UI host, seven developer exploration views, nine
final portable exploration views, and four samples from each actual motion
recording were inspected. Labeled review
sheets are under `tests/results/art-refinement/ui/review/`. Titles, side arrows,
point contrast, source-language dialogue, scrolling captions and the translator
remain readable down to the 640px view. The two protagonists settle with separate
standing space at both foreground ends and the rear approach. Passing can
naturally occlude one figure behind the other; no stationary overlap remains at
the former right-edge trap. These are observed design checks, not aesthetic
claims derived from test totals.

The portable UI suite used export SHA256
`c4cb9faefc61b1a0da40def94f20a792e9b42fd921b0ff1399fbf8cf423f9a55`.
Those broad UI suites precede three final Castle helmet-alpha repairs, measured
live rope top anchors, and the one-line Toya portal visibility repair.

The final seven-check portable route uses the exact 68,448,055-byte export with
SHA256 `7bb697e820addf5d947ae438e68e88b18b133e121a6de2b3c515c0a10d3002a0`,
independently matched before and after its actual Edge route. Its report records
that fingerprint. It verifies both Amsterdam edge exits, the complete promenade
traversal, 640px point/arrow clarity, the new Toya left mark, real-pointer return to
Osaka, and no invented rewards/errors/missing assets. The thirteen-check Journey
unit suite also protects that mark's data and pointer dispatch.

All browser contexts opened for these checks are closed. The pre-existing managed
5173 development listener was retained; this pass did not claim or stop it.

Initial HMR-interrupted captures exposed and prompted the follower repair. Their
failure screenshots and the earlier clip are preserved in explicit `interim/`
subfolders, separate from the successful frozen-route reports.

The repeatable exploration recording route is `tests/review_exploration.mjs`.
It traverses both ends of the foreground and the rear approach, verifies the
two protagonists' standing space, records actual canvas motion, tests both edge
travel arrows and inspects the 640px view. Use `NE_URL` and
`NE_EXPLORATION_OUTPUT` for localhost or the exact portable file.

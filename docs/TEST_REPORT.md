# Gameplay and visual verification

## Long Walk and Castle

| Scene | What to look for | Running game |
| --- | --- | --- |
| The Long Walk | The entry call ends with Enrico standing at the bench. Extra dialogue advances leave him there. Choosing **Read Sapiens** starts the silent book animation. | [Call, choice and reading](gameplay/long-walk.jpg) · [Recording](gameplay/long-walk.webm) |
| Castle | Both side walls stay in frame as Nur ascends the painted front wall. Enrico belays below, then delivers his authored line. Continue restores the line if it was still unread. | [Still](gameplay/castle.jpg) · [Recording](gameplay/castle.webm) |

The full project check passed typechecking and 517 checks. The production and
offline builds passed. Edge passed [32 Long Walk checks](../tests/results/gameplay-simplification/long-walk/story-report.json),
[36 Castle story checks](../tests/results/castle-hall/story/story-report.json) and
all seven ascent checks in both the [developer build](../tests/results/room-staging/final-castle/report.json)
and [offline game](../tests/results/room-staging/offline-castle/report.json).
The [delivery audit](../tests/results/room-staging/delivery.json) matched all 49
registered images in both releases. The [contact sheet](gameplay/all-settings.jpg)
covers 18 visits across the 17 settings.

## Gameplay simplification, 14 December 2026

The developer build ran in Edge through 17 settings and 18 visits. The route
included both Vonder visits, the six-frame Turin montage, the black-screen
Uniqlo call and the Amsterdam finale. A comparison with the production-polish
revision matched all 80 scene dialogue beats, their delivery and stage metadata,
both room endings, the interlude and the complete route.

| Moment | What was verified | Actual capture |
| --- | --- | --- |
| Vonder television | Both keysets work together. A rider stays planted on a moving partner. The upper switch raises the lift. The first player at the exit waits for the second. The TV displays the finished level on the return to the sofa. | [Still](gameplay/platformer.jpg) / [Recording](gameplay/platformer.webm) |
| Lake Toya | Both paddle keys fit the action label at 640 pixels wide. Either paddle moves the canoe during dialogue. The wasp quickens the strokes. Reading alone finishes the crossing. Continue keeps the completed landing. | [Still](gameplay/canoe.jpg) / [Recording](gameplay/canoe.webm) |
| Tenerife | The partner on the sand watches each ride. The takeoff and return keep both walkers clear of each other. The grips, sail, soles and boards stay together. | [Surf](gameplay/surf.webm) / [Windsurf](gameplay/windsurf.webm) / [Surf still](gameplay/surf.jpg) / [Windsurf still](gameplay/windsurf.jpg) |
| Birthday | Nur and Enrico turn as the door opens. Paul's two lines and the pause for his stare play before exploration resumes. The guest likenesses still await references. | [Still](gameplay/birthday.jpg) / [Recording](gameplay/birthday.webm) |

[All settings](gameplay/all-settings.jpg) / [Visual QA checklist](POLISH_CHECKLIST.md)

## Results

- The full check command passed typechecking and 522 checks covering save migration, scene progression, contact geometry, pose registration, and the platformer. Development-mode Vite, production Vite and portable builds succeeded.
- The [developer story traversal](../tests/results/gameplay-simplification/story/story-report.json) passed 335 checks. The [route and TV run](../tests/results/gameplay-simplification/route/report.json) passed 145. The revised [birthday staging](../tests/results/gameplay-simplification/party/story-report.json) passed 20.
- The production browser passed all 493 checks across [story](../tests/results/gameplay-simplification/production-story/story-report.json) and [gameplay and travel](../tests/results/gameplay-simplification/production-route/report.json). After shortening the paddle label, the final bundle passed the [20-check canoe run at 640 × 400](../tests/results/gameplay-simplification/production-label/story-report.json).
- The [final offline build](../tests/results/gameplay-simplification/portable-final/report.json) passed 26 checks across all five interactions, including the actual cooperative exit and the unread Castle return line after reload.
- Both release hosts passed all six title, save and browser Back checks. Production passed all 18 music checks.
- The [delivery audit](../tests/results/gameplay-simplification/delivery.json) passed 105 checks across the served files and portable export. Both deliver the same 50 registered image assets. Vite reports its existing main chunk size warning.

Build hashes and result counts are in the [release record](RELEASE_VALIDATION.json).

## Production-polish baseline

The [Modena comparison](polish/modena-comparison.jpg) and [Wembley depth comparison](polish/wembley-depth.jpg) document the preceding visual standard. The complete earlier verification record remains in Git at `98d86b0:docs/TEST_REPORT.md`. Original illustration and pose sources are indexed in [V2 art sources](V2_ART_SOURCES.md).

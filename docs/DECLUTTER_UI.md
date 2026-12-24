# Places and navigation

The [V4 route](LOCATIONS.md), [controls](../README.md#play) and
[visual checklist](POLISH_CHECKLIST.md) describe the live game.

The fixed route arrows share their positions, hit areas and enabled states
with the input controller. Previous leaves the visit directly. Forward waits
for the current performance to finish, then plays the exit or moves to the
next setting. Journey keeps all 18 visits available.

Scene actions use fixed markers. They share a baseline when several choices
are available. A marker can sit over a person or object while the path leads
to open floor nearby. Each guest chat has room for both people to approach.
Desktop players can hover for a label. Touch players see the labels above
the buttons. An amber edge distinguishes activities.

Run `npm run test:journey` for control geometry and staging. The browser
checks use `npm run test:browser:script` for the whole route and
`npm run test:browser:touch` for both tablet orientations.

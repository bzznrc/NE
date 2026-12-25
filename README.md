# Nur & Enrico

A personal browser game for Enrico and Nur, across 17 existing settings.
The shared technical identity remains NE (`ne.v06` saves).

## Run

Use Node 22.19+ or 24. `npm ci` installs the locked dependencies.
Set `NE_GROUP_NAME` in the private `.env.local` file or the environment
before starting the development server, running browser tests or building.

```powershell
npm run dev
```

Open http://127.0.0.1:5173/, or press F5 from any file in the NE workspace.
**NE — Edge** starts the local server and opens the game in its saved Edge profile.
The debugger attaches once the game tab is ready. Shift+F5 detaches, and the next
F5 reuses the game tab. `npm run dev:stop` stops the managed server.
A local Node fallback is available through `scripts\npm-windows.cmd dev`.
`npm run build` creates `dist/`; `npm run preview` serves it on strict loopback
4173. `npm run build:portable` creates the self-contained `preview/PLAY.html`.
Both hosts use the same simulation, input, rendering and single HTML template.

Every fresh load opens the illustrated login. Complete the group name to
reach the title. Reloading asks for it again and preserves the save.
Reattaching the debugger or restoring a cached tab keeps the active session.

Runtime images use verified lossless PNG/WebP files from the static asset map.
Only registered assets are shipped. The character compiler keeps complete bodies
and packs repeated gait poses once; authoring sources remain outside the builds.
See [the visual asset audit](docs/VISUAL_ASSET_AUDIT.md) and
[artwork/prompt index](docs/V2_ART_SOURCES.md).

## GitHub Pages

Pushes to `main` publish [Nur & Enrico](https://bzznrc.github.io/NE/).
For a manual release, open **Actions → Deploy NE to GitHub Pages → Run workflow**
and select `main`. Keep **Settings → Pages → Source** set to **GitHub Actions**.
The [workflow](.github/workflows/pages.yml) reads the `NE_GROUP_NAME` Actions
secret during the build. After changing the secret, rerun the workflow.
Keep the local value in the ignored `.env.local` file.

Run `npm run build:pages` then `npm run preview:pages` to test at
http://127.0.0.1:4173/NE/. Vite's `pages` mode supplies the base path and
output folder. Only `dist-pages/` goes to Pages. It contains the login page,
its illustrations and the encrypted game. The repository is public, so
anyone can read the story and download the artwork from the source tree.

## Other static releases

The ZIP build also requires Python 3.

```powershell
npm run build:publish
npm run test:publish
npm run preview:publish
```

Open http://127.0.0.1:4174/ to test. While the dev server is running,
http://127.0.0.1:5173/publish/ also shows the last protected build.
Rebuild after changing the game, artwork or group name.

- For an [itch.io HTML game](https://itch.io/docs/creators/html5), upload only
  `preview/Nur-and-Enrico.zip`.
- For other HTTPS hosts, publish only the contents of `publish/`, with
  `index.html` at the site root. Replace the whole set together on each release.
- Keep the development server private. It loads live modules after login.
  The Vite build encrypts the program and serves scene artwork separately.
  The offline HTML embeds the encrypted game, including its artwork.

The illustrated chat, participants’ first names and backdrop are public.
The original reference images stay out of the build. The browser uses the
group name locally to unlock a per-release key and decrypt the compressed
portable game. The answer is case-insensitive and a reload asks for it again.
Saved progress stays on the same origin. A short shared name can be guessed
offline or passed on. Use host-level access controls for individual invitations
or revocation.

## Play

The title opens over Piazza della Pomposa. **New Game** starts with the Modena
arrival and asks before replacing an existing game. **Continue** starts the
last scene from its opening. **Journey** lists all places, including the later
Vonder visit.

Swipe through **Journey**, tap a place to select it, then tap **Go**.
**Resume** restarts the current scene from the beginning. **Close** simply
dismisses the menu. Swiping leaves the selection unchanged. You can also
scroll with a wheel or select with the arrow keys and press Enter.

Tap to walk or use WASD or the arrow keys. During dialogue, tap anywhere
away from the controls to advance. On a touchscreen, both the icon and the
label above it start the action. With a mouse, hover to see the label.
Activities have an amber rim. E, Space or Enter also work near most actions.
The forward arrow plays the closing sequence once the current action ends.
Illustrated memories play within the story. Click or use the dialogue controls
to move on once the image has faded in. Each picture waits for you.
Each visit starts with its opening sequence and a fresh set of choices.
Completed actions disappear for that visit. The replay icon restarts the
current stop while keeping saved progress and memories.
The fixed edge chevrons follow the authored route. In Modena, finish the greeting,
early dates and Sirmione memory, then explore or use the right arrow. It starts
the last evening together. Finish that conversation to travel to Windsor.
The book icon opens Journey, which is also available with J/M/Escape. All places are available
from the start. The route has 17 maps,
18 visits and three illustrated interludes. The Vonder birthday leads to Concon House in Hanoi, then the Castle garden and hall.
The May–July return to Vonder leads to Osaka. The Uniqlo call leads from Tenerife into Amsterdam.
Optional activities never gate travel, conversations or existing memories.

- In the **Vonder** game, Nur uses A/D to move and W to jump. Enrico uses
  left/right to move and up to jump. On iPad, Nur uses the bottom left corner
  and Enrico the bottom right. Each player can hold a direction while tapping
  their own up arrow to jump.
  Stand on one another to reach the switch, raise the lift and reach the exit together.
  Get both players onto the ledge to establish a checkpoint before the final jump.
  After the shared exit, Nur and Enrico high-five and get up from the sofa.
  Tap **Start**, **Again** or **Leave**. On a keyboard use Enter, R or X.
- At **The Long Walk**, Enrico reflects on his new life. Choose **Read** to sit on the bench. He closes the book and stands after five seconds. Tap a destination or start walking to leave sooner.
- In **Turin**, join dinner to meet Friso and Ale. Select **Help Friso** by the stove for the extra exchange.
- At **Castle**, choose **Climb** to watch Nur ascend the wall while Enrico belays.
  The camera stays in the hall.
- On **Lake Toya**, select **Paddle**. Tap the left paddle for Nur or the
  right paddle for Enrico as you read. Keyboard players can use L for Nur or A for Enrico.
  Either person can paddle alone. Tap between the paddles or press E to advance dialogue. The canoe glides to shore
  after the wasp exchange even if you only read.
- On **Tenerife**, choose Nur's surf ride or Enrico's windsurf ride at the beach.
  Each comes back to the same spot. Both are optional.

Journey and focus loss pause each sequence.

## Music

Italy introduces the eight-bar piano theme. The UK, Vietnam, Japan, Tenerife
and Amsterdam play the same tune with their own rhythm, harmony and instruments.
Music starts on a tap, click or keypress, fades with scene travel and keeps its
place across scenes in the same region. The music note beside Replay and Journey
toggles the score. Press V to toggle it from anywhere, including Journey.
The game remembers that choice independently of progress. On iPad, the
game requests the playback audio session where supported. Muting the game
or switching away releases that request. A tap can resume interrupted playback.

## Content and architecture

[`src/content/story-script-v4.yaml`](src/content/story-script-v4.yaml) is the
**only authoritative script**. Its exact dialogue, delivery notes, directions,
review statuses, gameplay briefs, `story_flow` and `interludes` drive the game.
After Paul arrives at the birthday, three optional conversations appear
above the guests. Hover to see who is there. The forward arrow starts
Candice’s invitation and the group picture. Use normal dialogue controls
to advance each of the ten illustrated memories at your own pace.
After the dinner exchange and shared smile, the screen fades to “to a happy new life”.
Below the message, Enrico and Nur face one another across a red pixel heart.
Tap or press E to return to the apartment for Journey or Replay.

`scripts/script-source.mjs` strictly parses and validates YAML at build time for
Vite and portable export. No parser, generated dialogue cache, translation table
or fallback speech is shipped. `masterScript.ts` binds stable IDs;
`ScriptedStory.ts` plays sections; `Interlude.ts` plays non-explorable transitions.
`journey.ts` derives visits from the source flow, including Vonder's revisit.

`Game` owns session, save and navigation state. `PlatformSession` handles the
television's controls and play clock. The lake crossing and beach rides use
short directions in the existing story player. The Castle reach uses the hall's
registered holds and the belayer's illustrated hand and rope contacts.

One character compiler, `scripts/build-cast.py`, retains the registered pixel
family. Complete poses, independent props and SceneScale preserve proportions.
Friso, Ale and Alessia use the supplied references. Alessia belays Yingruo,
Namrata belays Flora and Enrico belays Nur. The birthday cast comprises the two leads
and [sixteen guests](docs/gameplay/v3/party/lineup.png) drawn from the group
reference. The subtitles use the guests’ own names. Keep original photographs
outside the repository. See [photos and privacy](docs/PHOTO_WORKFLOW.md) for
the ten illustrations and release checks.

The game saves the last scene and overall progress under `ne.v06`.
The route position distinguishes the two Vonder apartment visits.
If you leave during a photo or an outgoing call, Continue starts the scene
that led into it.

## Verify

Run `npm run test:appearance` after rebuilding the cast. It compares the
painted silhouettes to Nur and Enrico and writes a [common-scale lineup](tests/results/cast/cast-lineup.png),
[all poses](tests/results/cast/all-poses.png) and [measurements](tests/results/cast/proportions.json).

The [polish checklist](docs/POLISH_CHECKLIST.md) covers the Modena benchmark,
the all-settings contact sheet, motion recordings and the VS Code visual QA task.

`npm run check` runs source/playback, mechanics, save, navigation, geometry,
scale and artwork checks. Python 3.13 with the pinned `requirements-art.txt` libraries is used for artwork.
A workspace-local runtime is in `.tools/python-v2` (Pillow 13.0.0, NumPy 2.2.6).
Add it and the local Node directory to PATH when using this machine's fallback tools.

`npm run test:browser:script` plays V4 from New Game through Amsterdam with real pointer
and keyboard input. `npm run test:browser:activities` plays the television level, the lake crossing, both beach rides and the Castle reach. Use `NE_URL` to select the developer
or production URL. For offline checks set `NE_HOST_KIND=portable` and use the
exported file’s URL.
See the [V4 integration and reference list](docs/SCRIPT_INTEGRATION.md)
and [verification scope](docs/TEST_REPORT.md). Earlier reports are historical.

Run `npm run test:browser:smoke` with the game served locally for a quick check
of Modena startup, travel, shared saves and browser Back. The smoke check also
accepts a `file:` URL for the portable build through `NE_URL`.

`npm run test:browser:touch` checks swiping and selecting places, labels and paddles in both tablet orientations. It completes the TV game using simultaneous touches.
`npm run test:browser:score` follows the route through the six arrangements and
checks the audible output, quiet interlude, focus recovery and mute preference.

# Visual polish checklist

Use the Goblet greeting as the benchmark. Watch Nur approach Enrico, advance the first
four lines and watch both people sit. Check the four evenings, the return to the table
for Sirmione, the full castle picture and the seated return before walking away. Inspect the approach and the last step at
normal playback speed. Only the right arrow starts the last evening. Check that
another click cannot skip the exchange.

- Soles meet the ground at rest, through a turn and on release. Travel speed
  and stride agree as the figure crosses from the far plane to the foreground.
- Compare both leads at entry with the Castle cast. Use their crown, chin and
  seated hips to compare poses. Compare height to a person, doorway or chair
  on the same plane. Check shoes, hips, grips and ropes against the actual
  furniture or equipment. Walk past foreground objects in both directions.
- Both people settle into position for a conversation. Check speaker, facing,
  exact caption, gesture and the first input after a line or action finishes.
- Watch both sides of each travel or activity fade. Check the Turin montage,
  Wembley and both Vonder visits, then Tenerife through the call to Amsterdam.
  Check that all 18 friends fit across the centred birthday print, with the
  brown coat still visible at the right. The party photo opens Hanoi and
  the climbing photo returns to Vonder.
  In Amsterdam check that both of Nur’s legs are visible from the sofa and
  Enrico faces her from the footstool without shifting as he gestures.
  Check the shared smile fades to the centred title. Below it, Enrico
  and Nur face one another across a red pixel heart. One fresh tap
  restores the apartment. Open Journey and tap Resume
  to play the ending again.
- The Windsor exit shows the drinks picture once. Check **Read** beside the
  bench and **Dinner with friends** on the parquet. Friso needs space to
  gesture without touching Enrico. Watch for both smiles after the London
  announcement and on the last Concon House line.
- Tap both canoe paddles without skipping the current caption. Check for
  two white scoops at Lake Hill.
- On a tablet hold movement on both corners and tap both jump arrows.
  Test a slide between directions, release, Journey, app switching, the lift
  and a shared exit. Check the layout in portrait and landscape.
- Check the title, dialogue, scene icons and hover labels at desktop and small window sizes.
  Check that tablet labels clear faces and neighbouring actions in both orientations.
  Reload, Continue, cancel a New Game and use Journey and both route arrows.
  Swipe the place list to Amsterdam and back without changing the selection.
  Check Close and Go stay in reach. Close should preserve the current line.
  Resume and Continue should both replay the opening.
  Tap a label above a room button and check it starts the same action.

## Checking a new character drawing

Run `npm run art:characters`, then `npm run test:appearance` and
`npm run test:contact-scale`. The latter checks the projected contacts at
both ends of each scene’s depth range, including the floor and wall scales.

1. Open [the lineup](../tests/results/cast/cast-lineup.png) and
   [all poses](../tests/results/cast/all-poses.png). Compare the eyes,
   mouths, outline weight, stance and shoes against the two everyday leads.
   Check the shirt, waist and leg contours through a change of pose. The
   montage’s last drawing should carry into dinner and the ear reaction.
2. Check [the measurements](../tests/results/cast/proportions.json).
   [The test](../scripts/cast_review.py) measures horizontal runs of opaque
   pixels in bands through the head, shoulders, torso, thighs, shins and
   shoes, plus the dark edge around each silhouette. All widths are in
   units of a 400-pixel standing adult. A gap between legs contributes
   zero. The reference is the mean of everyday Nur and Enrico.
3. For a standing adult the thigh band must be 87–118% of that reference.
   A reach, skirt, crouch or seated pose has different visible bands.
   Check registrations and the complete source drawing when a measurement
   fails. Keep thresholds shared by pose. Avoid adding per-person targets
   or horizontally scaling a body to meet a limit.
4. Review the real scene as well. Watch each Castle rope from the climber
   to the clip, then back to the belayer and onto the mat. Check the
   optional conversations for overlaps, including the repeat rope cue.

## Vonder birthday

Open [the party lineup](../tests/results/cast/party-lineup.png) after the
appearance check. This view preserves relative heights with every actor
at the same depth. Follow the photo key from left to right in each row.
With the game running, use `node tests/review_v3_gameplay.mjs party` for
a recorded Journey visit. Check that the arrows clear the faces, that
DREAM stays legible, and that the tables and ottoman hide the right parts
of the distant actors. The near chair crosses Fede’s dress and Pat’s shoes
rest clear of the table base. Check Shradha’s boots below the blue counter.
After Paul enters, try the three speech bubbles in different orders. Each
completed chat removes only its own bubble. Check that Jonathan asks Nur about his role.
Use forward travel for Candice’s invitation and the 19-person group picture.
Expect sixteen friends, two leads and all three bubbles on return.

## Rerun

In VS Code, run **Tasks: Run Task → NE: visual QA**. From a terminal, start
`npm run dev` and run `npm run test:visual` in a second terminal. The test
opens an isolated browser, uses the real controls and produces
[`all-settings.jpg`](../tests/results/gameplay-simplification/overview/all-settings.jpg)
and full-size screenshots in the adjacent `settings` directory. The overview
includes the later Vonder visit. The same run checks the whole painting and
its neutral margins at wide and tall window sizes in Long Walk, Wembley and
Amsterdam. Set `NE_POLISH_VIEWPORT` to a size such as `1440x736` to capture
the entire journey at that size.

The [reviewed contact sheet](gameplay/all-settings.jpg) and
[Modena comparison](polish/modena-comparison.jpg) are kept with the project.

Use the existing focused runs for motion and depth. With the dev server running,
run these in PowerShell from the repository root.

```powershell
$env:NE_SCALE_OUTPUT = 'tests/results/production-polish/scale'
npm run test:browser:scale
python scripts/compose-scale-review.py
$env:NE_V3_STORY_OUTPUT = 'tests/results/gameplay-simplification/story'
npm run test:browser:events
$env:NE_V3_OUTPUT = 'tests/results/gameplay-simplification/route'
npm run test:browser:script
$env:NE_V3_OUTPUT = 'tests/results/gameplay-simplification/activities'
npm run test:browser:activities
npm run test:browser:smoke
```

Open the full-size images where the sheet suggests a contact or overlap problem.
Watch the TV head boost, lift and both players reaching the exit. On return, check that their palms
meet on the sofa, both stand, and walking resumes on clear floor. Check the Long Walk call ends in exploration and reading waits for the button.
Wait five seconds for Enrico to close the book and stand. Verify that walking ends the hold early.
Watch Nur climb from the mat toward the top of the Castle wall. Both side walls
and Enrico should remain in view throughout.
At Toya, press A and L separately during a line. Each blade disappears beneath
the lake during the drive and briefly clears the surface on recovery. Let the
canoe keep moving while reading. Watch both boards
leave and return to the beach. Check that the ordinary arrows remain available.
In Osaka, follow each adult from the cushion to the shoes below the table.
Watch the translation change hands and Naru reach over his high-chair tray.
Play the WebM files through the approach, action and return. Use their
filmstrips to compare adjacent poses. After a fix, recapture the affected scene
and recheck its neighboring transitions. `NE_V3_STORY_SCENES` accepts a
comma-separated list of scene IDs for a focused story run.

## Deferred polish backlog

Environmental animation awaits the author's direction and references for leaves,
water reflections, steam and distant lights.

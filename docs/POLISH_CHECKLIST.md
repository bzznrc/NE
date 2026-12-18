# Visual polish checklist

Use the Goblet greeting as the benchmark. Watch Nur approach Enrico, advance the first
four lines and watch both people sit. Finish their exchange, then stand and walk away. Inspect
the approach and the last step at normal playback speed.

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
- Check the title, dialogue and action row at desktop and small window sizes.
  Reload, Continue, cancel a New Game and use Journey and both route arrows.

## Checking a new character drawing

Run `npm run test:appearance` and `npm run test:contact-scale` after rebuilding.
The first measures the images themselves. Alongside the standing and seated jaw
checks, it samples the upper head width and heel line of each story and
kitchen drawing. Inspect the original and the replacement at equal scale
before changing the recorded widths. Hats and raised hands need special care.
The second tests what the renderer draws, including scale and facing across
each calibrated depth range, the four people covering their ears, and
hip-to-floor reach across all three sofa conversations. Rewatch the transition
as well. The tests cannot assess expressions or the naturalness of a pose.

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

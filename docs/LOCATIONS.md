# V2 locations and story flow

The sole route authority is `story_flow` in
[`story-script-v2.yaml`](../src/content/story-script-v2.yaml).
There are **17 maps and 18 scene visits**, plus one non-explorable interlude.
`journey.ts` derives the route and Journey list directly from that data.
Every known place remains freely accessible; optional activities never gate travel.

Journey gives **London · The Castle** its own chapter heading, containing the
garden and top-rope hall, alongside the separate Vietnam · Hanoi and Japan · Osaka
chapters. Hanoi visits Concon House at the same route position and stable scene ID
that earlier saves used for Tokyo.

| Visit | Existing setting | Stable scene ID |
| --- | --- | --- |
| 1 | Modena / Goblet | modena-2019 |
| 2 | Windsor town | windsor-town |
| 3 | The Long Walk | windsor-long-walk |
| 4 | Turin square | turin-square |
| 5 | Turin apartment | turin-apartment |
| 6 | Wembley / Olympic Way | wembley-olympic-way |
| 7 | Vonder apartment / gaming | vonder-apartment |
| 8 | Vonder common room / birthday | vonder-common |
| 9 | Castle garden | castle-garden |
| 10 | Castle top-rope hall | castle-top-rope |
| 11 | Hanoi / Concon House | tokyo-night |
| 12 | Osaka sushi restaurant | osaka-sushi |
| 13 | Lake Toya / canoe | toya-lake |
| 14 | Lake Hill Farm | toya-farm |
| 15 | Vonder apartment / Barilla revisit | vonder-apartment |
| 16 | Tenerife beach and sea | tenerife-coast |
| ? | Uniqlo phone call / black screen | interlude, no map ID |
| 17 | Amsterdam canal | amsterdam-canal |
| 18 | Amsterdam apartment | amsterdam-apartment |

Vonder's first visit exposes gaming; its later visit exposes Barilla. Optional
schema-6 `storyFlowIndex` distinguishes them on reload. Journey lists the same
apartment twice, identifying the later June 2026 visit. The flow deliberately
places June's Barilla callback after August's Japan chapter, as authored.

Tenerife has two separate optional sport markers in one setting. Leaving it
forward plays Uniqlo and transitions to Amsterdam without requiring either sport.
Returning from Amsterdam goes directly to Tenerife. Loading during the interlude
replays the source call safely. No new map, memory ID or travel reward is created.

# V3 locations and story flow

The sole route authority is `story_flow` in
[`story-script-v3.yaml`](../src/content/story-script-v3.yaml).
There are **17 maps and 18 scene visits**, plus three non-explorable interludes.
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
| — | COVID broadcasts and calls | covid-transition |
| 4 | Turin square | turin-square |
| 5 | Turin apartment | turin-apartment |
| — | London rotation call | london-rotation |
| 6 | Wembley / Olympic Way | wembley-olympic-way |
| 7 | Vonder apartment / gaming | vonder-apartment |
| 8 | Vonder common room / birthday | vonder-common |
| 9 | Castle garden | castle-garden |
| 10 | Castle top-rope hall | castle-top-rope |
| 11 | Hanoi / Concon House | tokyo-night |
| 12 | Vonder apartment / Barilla return | vonder-apartment |
| 13 | Osaka sushi restaurant | osaka-sushi |
| 14 | Lake Toya / canoe | toya-lake |
| 15 | Lake Hill Farm | toya-farm |
| 16 | Tenerife beach and sea | tenerife-coast |
| — | Uniqlo call | uniqlo-call |
| 17 | Amsterdam canal | amsterdam-canal |
| 18 | Amsterdam apartment | amsterdam-apartment |

The first Vonder visit opens with cooking and offers the TV game. The second
follows Hanoi and covers the Barilla interview, wait, rejection and new
applications in May–July 2026. August in Japan follows that visit.

Journey lists both Vonder stops and skips the interludes. Forward travel
plays each intervening cutaway. Backward travel returns to the preceding
setting directly. Continue restarts an unfinished interlude from its beginning.

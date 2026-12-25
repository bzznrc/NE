# V4 locations and story flow

The sole route authority is `story_flow` in
[`story-script-v4.yaml`](../src/content/story-script-v4.yaml).
There are **17 maps and 18 scene visits**, plus three non-explorable interludes.
`journey.ts` derives the route and Journey list directly from that data.
Every known place remains freely accessible; optional activities never gate travel.

Journey gives **London · The Castle** its own chapter heading, containing the
garden and top-rope hall, alongside the separate Vietnam · Hanoi and Japan · Osaka
chapters. Concon House follows the birthday and leads to the Castle garden.
It retains the existing save ID `tokyo-night`.

| Visit | Existing setting | Stable scene ID |
| --- | --- | --- |
| 1 | Modena / Goblet | modena-2019 |
| 2 | Windsor / City center | windsor-town |
| 3 | The Long Walk | windsor-long-walk |
| — | COVID broadcasts and calls | covid-transition |
| 4 | Turin / Piazza Castello | turin-square |
| 5 | Turin / Via XX Settembre | turin-apartment |
| — | London rotation call | london-rotation |
| 6 | Wembley / Olympic Way | wembley-olympic-way |
| 7 | Wembley / Our apartment | vonder-apartment |
| 8 | Wembley / Vonder | vonder-common |
| 9 | Hanoi / Concon House | tokyo-night |
| 10 | Castle garden | castle-garden |
| 11 | Castle top-rope hall | castle-top-rope |
| 12 | Wembley / Our apartment · May–July 2026 | vonder-apartment |
| 13 | Osaka / Harukoma | osaka-sushi |
| 14 | Toya / Lake Toya | toya-lake |
| 15 | Toya / Lake Hill Farm | toya-farm |
| 16 | Tenerife / El Medano | tenerife-coast |
| — | Uniqlo call | uniqlo-call |
| 17 | Amsterdam / City center | amsterdam-canal |
| 18 | Amsterdam / Our apartment | amsterdam-apartment |

The first Vonder visit opens with cooking and offers the TV game. The second
follows the Castle and covers the Barilla interview, wait, rejection and new
applications in May–July 2026. August in Japan follows that visit.

Journey lists both Vonder stops and skips the interludes. Choosing a stop
and pressing Go or Resume starts its opening again. Close dismisses the
menu without travelling. Forward travel plays each intervening cutaway.
Backward travel returns to the preceding setting directly. Continue starts
the last playable scene, including when you leave during its outgoing call.

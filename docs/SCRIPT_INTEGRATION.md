# Nur & Enrico — V4 integration

The sole story is [story-script-v4.yaml](../src/content/story-script-v4.yaml).
The 32 existing section IDs are retained. Five illustrated departures now
have dedicated exit sections. Concon House follows the birthday and precedes the Castle. All scene,
activity and memory IDs are unchanged. The script contains
137 scene lines, 12 interlude lines and one Castle return line. Development,
production, portable and Pages builds validate the same YAML.

See [the route](LOCATIONS.md), [review notes](TEST_REPORT.md) and
[the earlier visual baseline](gameplay/v3/README.md).

## Playback

- `script-source.mjs` validates IDs, section membership and interlude
  destinations before either build. `masterScript.ts` binds scene locations
  and action IDs. `journey.ts` derives the route, including both Vonder stops.
- `ScriptedStory` plays `entry` sections, exposes `action` buttons during
  exploration and runs `exit` on forward travel. Empty phases need no tap.
  The build rejects actions before arrivals and sections after an exit.
  Each new visit, including a Journey selection or Replay, plays its opening
  again. A choice is consumed for the visit that played it. The optional Castle rope repeat
  excludes its first-entry line. Forward travel waits for exploration throughout the route. Previous and Journey allow leaving an unfinished arrival.
- `Interlude` times the cutaways. `NarrativeStage` draws their captions and
  calls, reusing the text layout and reveal clock. The same portraits share
  the street view in Windsor. Ordinary phone props, the Osaka translator
  and job applications stay in their scenes.
- Schema 6 keeps the existing 18 memory identifiers, accumulated progress,
  observations and activity records. The flow index distinguishes both
  Vonder visits. Continue and Resume start the last scene from its opening,
  even during a photo, call or activity. The apartment records completion
  after the hold and fade. Journey remains open to every location.

## Direction by chapter

| Setting | What changed |
| --- | --- |
| Modena | Nur approaches Enrico on entry. The first four lines lead to the seated exchange and beers. Four early dates dissolve back to the table for the Sirmione invitation. The castle memory plays before exploration resumes at Goblet. Only the forward arrow starts `depart`. All seven lines and the final pause play before Windsor. |
| Windsor | Opening phone call with Nur’s connecting question, one optional home conversation with the silent reaction, then drinks with Kaye on forward travel, followed by the Long Walk reflection and optional silent reading. **Read** holds the open book for five active seconds or until movement. The destination survives the close. |
| Spring 2020 | A silent desk illustration, the second broadcast with the congiunti caption, two calls and a direct fade to the Turin square. Vignola stays off-screen. |
| Turin | Quiet square, two private apartment sections and five hair and beard stages followed by Nur playing on the Switch. Dinner brings Friso and Ale into the room. All four cover their ears for 1.75 seconds as Giulia’s shout finishes appearing. The **Help Friso** pan opens the stove exchange. Friso’s counter contact places his shoes in front of the bookcase. Both callers smile on Enrico’s reply to Nur’s London announcement. |
| London | The rotation call leads into the concert walk and the stadium memory. In the first Vonder kitchen Enrico takes a small step toward the air fryer. Nur turns, pauses and responds with 👀. The pointing pose wears his outdoor blazer and stays on the canal. The TV opens the two-player platformer. Both players can use a keyboard or the two sets of touch controls. The cooking memory closes this visit only. |
| Birthday | Sixteen friends join the two leads. Nur narrates, Enrico plays Prince Charming and Paul enters from the door. Three optional chats follow in any order. Ollie and Sophie play siblings, Paul flirts and Jonathan asks Nur about his instructions. Forward travel starts Candice’s invitation and the group picture. Jonathan’s chat keeps the original `friends` and `party-friends` IDs. |
| Hanoi | The birthday picture leads to the Concon House steps. The seated pair and their portraits stay serious through the pauses. Both switch to closed-mouth smiles on Enrico’s final line. Forward travel returns to London at the Castle garden. |
| Castle | Alessia belays Yingruo, Namrata belays Flora and Enrico belays Nur during the optional climb. The climbing picture closes the hall and leads into the Barilla return. |
| Vonder return | The May interview, June phone check, July rejection and renewed applications use the same apartment and sofa. The return has no kitchen opening or TV action. |
| Japan and Tenerife | Osaka plays on entry, preserving one physical translation phone and the theft. The forward arrow starts the three reunions after dinner and dissolves into Lake Toya. While crossing, the left paddle controls Nur and the right controls Enrico. Both Lake Hill scoops are white. The beach conversation keeps the authored shrug emoji. The cast has no matching shrug. |
| Uniqlo and Amsterdam | Enrico receives the incoming call. Nur joins the frame. Pauses separate the fragments before both reactions. The canal walk focuses on bakeries and coffee. At home Nur sits at the right end of the green sofa. Enrico faces her from the footstool. Enrico smiles and gestures as he interrupts the list of friends on normal dialogue advance. Dissolves separate the height jokes and the kitchen callback. The pair turn back to one another and smile. The room fades into “to a happy new life” above Enrico’s portrait, a red pixel heart and Nur’s portrait. A fresh tap or advance returns to the apartment. |

## Artwork and sources

The [original prompts](../art-source/narrative/production.json) and
[follow-up prompts](../art-source/narrative/polish.json) stay outside the game.
The latest built-in imagegen sources and exact prompts are grouped by
[faces, timing and props](../art-source/narrative/expressions.json),
[dinner](../art-source/narrative/dinner.json),
[the two homes](../art-source/narrative/kitchens.json),
[Alessia](../art-source/characters/likeness/supporting-alessia-production.json),
[Enrico belaying](../art-source/characters/likeness/enrico-belay-v5-production.json)
and [the climbing wall](../art-source/environments/castle-active-routes.json).

The [party sources and exact prompts](../art-source/narrative/party.json)
cover the two guest sheets, two costume refinements and the DREAM sign.
Only the wall around the lettering is used from the new room source.
The [lineup](gameplay/v3/party/lineup.png) shows relative heights at equal
depth. The standing row and the existing story notes inform the estimates.
Heights for guests seated in the reference are less certain.

The [character compiler](../scripts/build-cast.py) uses the new portraits
as references for small registered changes to the existing drawings, including
the brow, eyes, hair and beard. It registers the revised cover on the original
two-handed grip. Clothing, hand contacts and gait come from the same sources.

| Runtime sheet | Contents |
| --- | --- |
| `assets/ui/cutaways.webp` | Both callers in calm and joyful expressions, and the broadcast desk still. |
| `assets/characters/story-poses.webp` | Sixteen party guests, Ale, all four dinner reactions, the street gesture, two phone checks and three pairs of seated conversation poses. |
| `assets/characters/supporting-friso.webp` | Friso at rest, cooking and reacting. |
| `assets/characters/supporting-namrata.webp` | Namrata and two separately registered poses for Alessia and Enrico. |
| Wembley and Amsterdam | The environment compiler registers two small repainted regions, including the permanent appliances on the shelf-free glass table and on the low black cabinet. Only the cooking effects animate. |

In Osaka the front left table leg and apron use the original room pixels
above Yugo. In Wembley the sofa seats use measured foot and cushion contacts.
The first broadcast shows only the still at the desk. The second keeps the
dated caption and its brief emphasis on CONGIUNTI.
The April excerpt matches the [Stadionews report](https://www.stadionews.it/conte-lautocertificazione-rimarra-vietati-spostamenti-verso-altre-regioni/).
The game capitalizes the excerpt at the start of the caption. No archival footage or
recorded speech is included.

## Illustrated memories

[Photo workflow](PHOTO_WORKFLOW.md) lists all eight sequences and the
private review process. The ten pictures advance with the existing
narrative controls. `weekend` and `party-photo` keep their section IDs.
No new rewards or album entries are created. The birthday keeps its
18-person roster. The Vonder group picture shows eighteen friends.

Keep **likeness references** separate. The birthday lineup follows the
author’s photo key, including Lisa and Alina. The guest in the teal dress
is Lily. Alessia has distinct party and climbing
poses. Friso and Ale also use the supplied references. Giulia is deliberately off-screen. The final title comes from the ending direction in V4. It has no speaker.

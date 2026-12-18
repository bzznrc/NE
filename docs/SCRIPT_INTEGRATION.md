# Nur & Enrico — V3 integration

The sole story is [story-script-v3.yaml](../src/content/story-script-v3.yaml).
V3 has 29 sections across 17 settings with 128 scene lines, 12 interlude
lines and one Castle return line. The author’s follow-up removes the first
four lines and pause in Amsterdam, restores the question mark in the spring
call and cuts the time card. Original section IDs, including `unpack`,
preserve save compatibility. Both builds validate the same YAML.

See [the route](LOCATIONS.md), [review notes](TEST_REPORT.md) and
[the illustrated review](gameplay/v3/README.md).

## Playback

- `script-source.mjs` validates IDs, section membership and interlude
  destinations before either build. `masterScript.ts` binds scene locations
  and action IDs. `journey.ts` derives the route, including both Vonder stops.
- `ScriptedStory` runs entry sections in order. A completed entry remains
  quiet on ordinary returns. Replay resets the current visit. A choice is
  consumed for the visit that played it. The optional Castle rope repeat
  excludes its first-entry line. The forward and back arrows remain usable.
- `Interlude` times the cutaways. `NarrativeStage` draws their captions and
  calls, reusing the text layout and reveal clock. The same portraits share
  the street view in Windsor. Ordinary phone props, the Osaka translator
  and job applications stay in their scenes.
- Schema 6 keeps the existing 18 memory identifiers, accumulated progress,
  unknown IDs, observations and activity records. Windsor’s former
  `adulting` completion also counts toward `home`. The old ID survives.
  The scene and flow index together disambiguate old bookmarks for Vonder
  and Uniqlo. Continue restarts an unfinished interlude. The last apartment
  section records completion after the hold and fade. Journey remains open
  to every location.

## Direction by chapter

| Setting | What changed |
| --- | --- |
| Modena | Nur approaches Enrico on entry. The first four lines lead to the seated exchange and beers. The departure action or forward arrow after the greeting plays four evenings at Goblet, then the Windsor discussion and onward travel. The montage has no literal date label. |
| Windsor | Automatic call, one optional home conversation with the silent reaction, then the Long Walk reflection and optional silent reading. **Read** holds the open book until movement. The destination survives the close. |
| Spring 2020 | Two dated broadcast captions, two calls and a direct fade to the Turin square. Vignola stays off-screen. |
| Turin | Quiet square, two private apartment sections and all six hair and beard frames. Dinner brings Friso and Ale into the room. Giulia shouts off-screen and all four cover their ears. Friso stays for the optional stove exchange. |
| London | The rotation call leads into the concert walk. The first Vonder kitchen moves from the oven to the air fryer. The TV still opens the two-player platformer. |
| Birthday | Nur narrates, Enrico plays Prince Charming and Paul enters from the door. The friends action stages the questioning, flirtation and gathering. |
| Castle and Hanoi | Retained hall poses, repeat rope cue and optional belayed climb. The seated Hanoi exchange at Concon House has a quiet closing fade. Its save ID remains `tokyo-night`. |
| Vonder return | The May interview, June phone check, July rejection and renewed applications use the same apartment and sofa. The return has no kitchen opening or TV action. |
| Japan and Tenerife | Osaka plays on entry, preserving one physical translation phone and the theft. Both paddles, the wasp, ice cream and optional water rides remain. The beach conversation introduces the pending decision. |
| Uniqlo and Amsterdam | Enrico receives the incoming call. Nur joins the frame. Pauses separate the fragments before both reactions. The canal walk leads home. The appliances from Vonder sit on the sideboard. The last exchange, hold and gentle fade end the story. |

## Artwork and sources

The [original prompts](../art-source/narrative/production.json) and
[follow-up prompts](../art-source/narrative/polish.json) stay outside the game.
The [character compiler](../scripts/build-cast.py) uses the new portraits
as references for small registered changes to the existing drawings, including
the brow, eyes, hair and beard. It registers the revised cover on the original
two-handed grip. Clothing, hand contacts and gait come from the same sources.

| Runtime sheet | Contents |
| --- | --- |
| `assets/ui/cutaways.webp` | Both callers in calm and joyful expressions, and the broadcast desk still. |
| `assets/characters/story-poses.webp` | Eleven party guests, Ale, all four dinner reactions, the street gesture, two phone checks and three pairs of seated conversation poses. |
| `assets/characters/supporting-friso.webp` | Friso at rest, cooking and reacting. |
| Wembley and Amsterdam | The environment compiler registers two small repainted regions, including the permanent appliances on glass and on the sideboard. Only the cooking effects animate. |

In Osaka the front left table leg and apron use the original room pixels
above Yugo. In Wembley the sofa seats use measured foot and cushion contacts.
The broadcast portrait remains still. The emphasis and motion are in the caption and fades.
The words in the March excerpt match the [La7 broadcast report](https://www.la7.it/aggiornamenti-sul-coronavirus/video/emergenza-coronavirus-giuseppe-conte-tutta-italia-diventa-zona-protetta-09-03-2020-312227).
The April excerpt matches the [Stadionews report](https://www.stadionews.it/conte-lautocertificazione-rimarra-vietati-spostamenti-verso-altre-regioni/).
Each excerpt starts with a capital in the game. Both reports print the words within a longer sentence. No archival footage or
recorded speech is included.

## Pending personal material

Only put approved **display** images in [storyPhotos.ts](../src/content/storyPhotos.ts).
Register paths relative to `public/` and refresh the asset inventory. An
empty group skips without a frame, a wait or a reward. The Modena action
stays hidden until a matching image exists. No photos ship in this build.

| Existing memory | Awaiting approval |
| --- | --- |
| `modena-evenings` | First trip and Lake Garda, 27–28 September 2019. Confirm whether these are the same occasion. A shared file appears once. |
| `vonder-birthday` | Vonder group picture, occasion and attendee list. Confirm Lisa and Alina’s placement. |
| `osaka-table-memory` | The 2024, 2025 and 2026 encounters, in that order. |

Keep **likeness references** separate. Ollie, Sophie,
Paul, Jonathan, Bianca, Candice, Aeneias, Mathilde, Vasilis, Lisa and Alina
each have an individual temporary design. Friso and Ale now use the
supplied reference photos. Yingruo’s unnamed belayer still has a registered contact and no
visible model. Giulia is deliberately off-screen. No personal letter or
additional closing message is part of this script.

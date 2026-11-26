# Current location inventory - v0.9

**17 playable settings** in six thematic worlds. This file and the registry
`src/content/scenes.ts` define the existing scene inventory and stable runtime IDs.
All dialogue and scripted scenes come only from `src/content/story-script.yaml`;
older script notes do not override it. Source beats are integrated in every
setting; remaining staging/art gaps are listed in SCRIPT_INTEGRATION.md.

| # | Country / city | Setting | Scene ID |
|---:|---|---|---|
| 1 | Italy / Modena | Piazza della Pomposa and Goblet's outdoor tables | modena-2019 |
| 2 | UK / Windsor | Town centre, shopping arch and High Street | windsor-town |
| 3 | UK / Windsor | The Long Walk | windsor-long-walk |
| 4 | Italy / Turin | Square below the apartment | turin-square |
| 5 | Italy / Turin | Nur and Giulia's apartment, including the glass dining table | turin-apartment |
| 6 | UK / London | Wembley: Olympic Way | wembley-olympic-way |
| 7 | UK / London | Vonder apartment | vonder-apartment |
| 8 | UK / London | Vonder common room | vonder-common |
| 9 | UK / London | Castle garden / exterior | castle-garden |
| 10 | UK / London | Castle indoor top-rope hall | castle-top-rope |
| 11 | Japan / Tokyo | Night street | tokyo-night |
| 12 | Japan / Osaka | Wooden sushi restaurant / seated meal | osaka-sushi |
| 13 | Japan / Toya | Lake / canoeing | toya-lake |
| 14 | Japan / Toya | Ice-cream shop grounds / festival park | toya-farm |
| 15 | Netherlands / Amsterdam | Generic canal street | amsterdam-canal |
| 16 | Netherlands / Amsterdam | Apartment: living / dining / kitchen | amsterdam-apartment |
| 17 | Spain / Tenerife | Beach and sea: Nur surfing, Enrico windsurfing | tenerife-coast |

Amsterdam's kitchen is not an extra scene. Tenerife's land and water phases share
one setting. Goblet's table and piazza share one setting. Revisit years will reuse
existing settings rather than automatically create new maps.

The table numbers identify the existing registry inventory, not master-script
scene numbers or a new chronology. The master numbers Tenerife 15 and Amsterdam
16–17; existing Journey access preserves Tenerife's optional branch from the
canal. `src/content/journey.ts` owns that provisional navigation order. The YAML's
`runtime_id` bindings preserve both inventories without making Tenerife mandatory
or silently rearranging authored beats. SCRIPT_INTEGRATION.md lists every binding.

## Fixed location scope

The latest user says these could be all. Freeze on 17 pending review; don't
silently build more. Vignola/family, a Windsor apartment/office and a London pub
were earlier ideas, NOT current playable settings or automatic additions.
Sicily, Sardinia, other trips, concerts and friendships can be photo/interaction
content. The user can explicitly reopen a location decision later.

The Turin square name remains neutral pending the user's confirmation. The Castle
is the London climbing centre, never Windsor Castle. The Amsterdam apartment is
the new home's photo reference, not the earlier Vonder apartment.

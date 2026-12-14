# V2 artwork and prompt index

These raster sources were generated with the **built-in image_gen tool**
using existing approved game illustrations as identity/style references. No CLI,
paid API or original private photograph was used. Exact final prompts and
registration notes are preserved in the linked production JSON files.

| Complete source asset | Exact prompt / registration | Runtime output |
| --- | --- | --- |
| [Nur's Windsor facepalm](../art-source/characters/likeness/nur-facepalm.png) | [Exact prompt and portrait reference](../art-source/characters/likeness/nur-facepalm-production.json) | nurFacepalm shows the silent phone reaction in the dialogue portrait slot. |
| [Six-frame Enrico timelapse](../art-source/characters/likeness/enrico-timelapse.png) | [Production JSON](../art-source/characters/likeness/enrico-timelapse-production.json) | public/assets/characters/enrico-timelapse.png |
| Final Turin appearance | The sixth drawing from that timelapse supplies the five distinct standing and walking cells. They use its existing foot contact and the shared cast gait. | public/assets/characters/enrico-turin-walk.webp |
| [Natsumi and Naru sushi theft](../art-source/characters/likeness/meal-family-steal.png) | [Production JSON](../art-source/characters/likeness/meal-family-steal-production.json) | public/assets/characters/meal-family-steal.png |
| [Nur climbing](../art-source/characters/likeness/nur-climb-rear.png) | [Pose source prompt](../art-source/characters/likeness/nur-climb-rear-production.json), [pelvis pins](../art-source/characters/likeness/climbing.json) | Nur’s sports atlas packs three whole climbing poses after its six floor cells. |
| [Nur and Enrico holding controllers](../art-source/characters/likeness/couch-gaming.png) | [Production JSON](../art-source/characters/likeness/couch-gaming-production.json) | couchGaming: two complete static seated bodies with inward-facing controls and wrapped fingers |
| [Seated high-five](../art-source/characters/likeness/couch-high-five.png) | [Production JSON](../art-source/characters/likeness/couch-high-five-production.json) | Two inward-facing whole figures. Their raised palms meet above the blue sofa before they stand. |
| [Enrico holding closed/open book](../art-source/characters/likeness/enrico-reading-pair.png) | [Production JSON](../art-source/characters/likeness/enrico-reading-pair-production.json), [registration](../art-source/characters/likeness/reading-pair.json) | enricoReading: two registered complete poses; the book is part of each illustration |
| [Nur and Enrico holding ice creams](../art-source/characters/likeness/icecream-holding-pixel-v2.png) | [Production JSON](../art-source/characters/likeness/icecream-holding-pixel-v2-production.json), [registration](../art-source/characters/likeness/icecream-holding.json) | icecreamHolding packs two complete figures. The cones stay in their illustrated grips throughout the pause. |
| [Modena foreground paving](../art-source/environments/modena-paving-v2.png) | [Production JSON](../art-source/environments/modena-paving-v2-production.json) | backdrop: new stone texture blended into the original empty foreground |
| [Modena walkway and café details](../art-source/environments/modena-crowd-detail-v3.png) | [Exact prompt and patch bounds](../art-source/environments/modena-crowd-detail-v3-production.json) | backdrop: remove the pale walkway figure and restore the café patron's face within two bounded regions |
| [Modena left terrace details](../art-source/environments/modena-left-terrace-retouch-v4.png) | [Exact prompt and patch contours](../art-source/environments/modena-left-terrace-retouch-v4-production.json) | backdrop: complete the pedestrian's second trouser leg and shoe, restore the adjacent seated patron, and clear the detached marks from the paving |
| [Modena Goblet chairs and drinks](../art-source/environments/modena-goblet-furniture-v1.png) | [Exact prompt and crop registration](../art-source/environments/modena-goblet-furniture-v1-production.json) | The two chairs reuse one drawing. The glass and candle are separate cuts in the table atlas. |
| [Modena Goblet pavement-bar table](../art-source/environments/modena-goblet-bar-table-v2.png) | [Exact prompt and crop registration](../art-source/environments/modena-goblet-bar-table-v2-production.json) | The thin enamel top and narrow iron pedestal fit the existing seating and drink contacts. |
| [Concon House exterior in Hanoi](../art-source/environments/hanoi-concon-house.png) | [Exact prompt and reference notes](../art-source/environments/hanoi-concon-house-production.json) | hanoiConconHouse: evening alley with clear stair treads for the two seated sprites |

The single `scripts/build-cast.py` selects and prepares these whole sheets.
It also registers small pupil details inside previously empty lenses. The reading
book uses teal dye on both cloth covers and ochre on the spine in the two poses.
The measured surfaces and registered pupil crops are in the
[retouch recipe](../art-source/characters/likeness/face-detail-retouches.json).
Enrico's beard grades from short cheek hair into the fuller chin and moustache.
The [floor and portrait source](../art-source/characters/beard-trim/floor-gradient-production.json)
records the built-in image edit and its registration at native sprite scale.
The three floor atlases also supply Enrico's moving Vonder avatar.
The [contextual poses](../art-source/characters/beard-trim/context/gradient/production.json)
and [six Turin frames](../art-source/characters/beard-trim/timelapse/cheek-side-density-v2-production.json)
have their own registered cheek detail to match their face angles and lighting.
The Castle uses the complete rope-corrected hall. Its painted front and side
walls keep their original hold shapes, lighting and density.
[Room painting](../art-source/environments/castle-interior-ropes-v1.png) ·
[Original source prompt](../art-source/environments/castle-refinement-production.json)

The cooperative TV level is original code-native pixel artwork, as requested by V2.

Runtime PNG/WebP choices and asset IDs are recorded in [RUNTIME_ASSETS.json](RUNTIME_ASSETS.json).
The original authoring PNGs remain provenance, even where a smaller lossless
runtime file is selected. No photograph is bundled.

Final aesthetic/likeness approval remains the author's. Missing supporting-person
references remain pending; no invented guest likeness was generated.

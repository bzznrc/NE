# Declutter sources and prompts

The design was defined in [DECLUTTER_PASS.md](DECLUTTER_PASS.md) before implementation.
The restrained pixel style and approved likeness family remain unchanged.

| New selected raster | Purpose | Exact built-in imagegen prompt |
| --- | --- | --- |
| art-source/characters/declutter/enrico-reading-source.png | One complete Enrico city-clothes reading pose, compiled with the existing seated scale/pivot | [Reading provenance](../art-source/characters/declutter/enrico-reading-production.json) |
| art-source/final-places/amsterdam-canal-repaired-v1.png | Continuous paving replacing the person-shaped cloned patch | [Amsterdam provenance](../art-source/final-places/amsterdam-canal-repair-production.json) |
| art-source/environments/modena-backdrop-repaired-v1.png | Repaired rectangular façade/lamp and paving seams | [Modena provenance](../art-source/environments/modena-backdrop-repair-production.json) |

The seven other cells in the reading generation are not consumed. The existing
likeness sources still supply all ordinary outfits and other poses.
build-cast.py is the one character compiler. The environment builders copy the
selected repaired plates intact; the old canal cloning polygon is retired.
Previous plates and exact prompts are retained. Original personal photos are not bundled.

The complete [17-background audit](DECLUTTER_ENVIRONMENT_AUDIT.md) records native
dimensions and visual findings. Backgrounds are drawn to the canonical logical
1672×941 view by the shared renderer, including the generated one-pixel width rounding.

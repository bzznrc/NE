# Character and scene scale

The Castle hall is the reference shot. At a fresh arrival, the standing-equivalent
height is 256 pixels for Nur and about 273 pixels for Enrico on the 1672 × 941
painting. The same rule covers the five diners' seating plane in Osaka, the Hanoi
steps and the Toya waterline. A seated figure occupies less vertical space. A
return to a saved floor position uses the perspective at those feet.

## Register the drawing

Use the physical model heights in `src/actors/castProportions.ts`. The standing
atlases contain the height difference already. A separate complete pose uses
its upright source measurement. For a bent or seated adult, measure crown to
chin and register the entire drawing against the Castle adult reference of
about 29% of upright height. Keep the person's own face, hair, width and pose.
Register the pelvis, soles and any prop in that same drawing. A child retains
their own proportions. All transformations of a figure are uniform.

## Register the painting

1. Place the two arrivals on clear floor at the same camera depth. In a tightly
   framed apartment, use the open floor closer to the back of the room. Keep
   shoes clear of the action row and leave enough space for both silhouettes.
2. In `src/content/scaleProfiles.ts`, identify one adult-sized reference at
   another depth, such as a door, person or chair. Record its upright adult
   height, both limits of the visible floor and the reason for the measurement.
   `projectFloor` fits one line through that landmark and the arrival. Actors,
   shadows, followers, movement speed and stride use that projection.
3. Use a separate plane for a raised seat, a vertical wall or a distant board
   when screen Y no longer measures floor depth. The lake waterline uses the
   floor projection directly. Project the whole craft, its occupants and their
   equipment together.
4. For fixed furniture, check the pelvis on the seat, each shoe on the floor or
   tread and each hand on its prop. In Osaka the three rear adults share the
   arrival plane. Yugo's end stool sits slightly nearer. Naru has a separate
   angled high chair and footrest. Foreground wood covers only the part of each
   figure physically behind it.

## Review

Run `npm run test:scale`, `npm run test:contact-scale` and `npm run test:appearance`.
The arrival test enters all 17 locations and checks each visible lead, including
the seated and canoe presentations. In the running game, F3 shows navigation
and F4 shows the floor references. Inspect faces, furniture and soles on both
sides of a turn, at the rear and front of the floor, and through gesture changes.
For the browser commands and visual captures, see [the polish checklist](POLISH_CHECKLIST.md).

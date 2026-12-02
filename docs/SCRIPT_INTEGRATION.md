# V2 script contract ? 1 December 2026

[`src/content/story-script-v2.yaml`](../src/content/story-script-v2.yaml) is the
sole authoritative source. It contains 17 settings, 28 sections, 80 ordinary
scene dialogue beats and four Uniqlo call lines. The two approved
`activity_completion` entries send players back to the same room and supply
Enrico's one line after a successful climb. The source check verifies the rest
against the original V2 bytes. Review statuses and open WIP/TBD beats are retained.

`script-source.mjs` validates strict YAML for both builds. `masterScript.ts`
verifies runtime IDs/interaction bindings and exports `storyFlow`/`interludes`.
`ScriptedStory` orders a setting's sections by source flow, ignores optional
prerequisites, and restricts Vonder sections to their authored visit. Directions
are enacted or explicitly recorded as preserved gaps; they are never speech.

## Staging

- Modena seats the couple with beers. Lake Garda awaits the author's photograph;
  departure writing remains WIP, with no substitute conversation or new memory ID.
- Windsor keeps Nur on the phone, rather than adding her to the town. The Long
  Walk approaches the bench safely, opens Sapiens, reads silently with quiet bliss,
  then closes it. No reading speech remains.
- Turin retains Friso's authorised placeholder, dinner/seats and arrival luggage.
  The separate stove gag triggers the exact carbonara shout and Enrico retreat.
  Six whole-body timelapse drawings progressively grow Enrico's hair/beard;
  seasonal windows and accumulated everyday props share the six source frames.
- Vonder gaming opens the original cooperative platformer after the short
  authored title. Reaching the exit together fades back to the apartment. The
  Barilla conversation occupies only the later revisit.
- The January 2025 murder mystery preserves every approved party line and Paul's
  entrance/stare cues. Ollie, Sophie, Jonathan, Paul and the French group have
  explicit reference-pending integration roles. No culprit/clue puzzle is invented.
- Castle's Yingruo/Flora/Namrata moments retain source order, independent cast,
  ropes and contacts. The optional four-limb activity is separate and Enrico belays.
  After Nur reaches the top, the game fades to the hall and Enrico says “Taaac brava!”
- Tokyo remains exploratory with no legacy dialogue. Osaka has one translation
  phone, dedicated coordinated mother/child typing/reach/eating poses and sushi
  transfer while Natsumi is distracted. Naru remains a child in a high chair.
- Toya's actual A/L input now owns the frantic paddling after the wasp dialogue.
  The farm remains a narrative ice-cream stop. Tenerife has independent optional
  surfing and windsurfing markers, with no invented beach conversation.
- Uniqlo uses source directions and exact lines on black between Tenerife and
  Amsterdam. Amsterdam's provisional home dialogue is carried verbatim; the final
  personal-message direction remains unwritten.

## Author input still needed

The departure exchange, Tokyo dialogue/gameplay, Tenerife arrival dialogue,
murder-mystery clues/culprit/accusations, Lake Garda photograph, final personal
message and review of provisional Amsterdam lines remain open in V2. The
Verdi-versus-stout callback inconsistency is deliberately preserved.

Unreferenced party guests, unnamed Graduates and Yingruo's unnamed belayer need
reference photographs/final art. Friso remains the explicitly authorised draft.
Existing climbers and newly generated poses remain subject to likeness review.
Some directions (for example dedicated arrival bags outdoors or a pointing pose)
still lack specific art; inspect the runtime direction ledger for exact limits.

Legacy memories and stable save IDs remain readable without collection rewards.
See [locations](LOCATIONS.md), [architecture](ARCHITECTURE.md) and
[verification](TEST_REPORT.md). Previous narrative and art reports are historical.

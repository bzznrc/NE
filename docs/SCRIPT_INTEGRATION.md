# V2 script contract - 2 December 2026

[`src/content/story-script-v2.yaml`](../src/content/story-script-v2.yaml) is the
sole authoritative source. It contains 17 settings, 28 sections, 80 ordinary
scene dialogue beats and four Uniqlo call lines. The two approved
`activity_completion` entries send players back to the same room and supply
Enrico's one line after a successful climb. Review statuses and open WIP/TBD
beats are retained.

`script-source.mjs` validates strict YAML for both builds. `masterScript.ts`
verifies runtime IDs/interaction bindings and exports `storyFlow`/`interludes`.
`ScriptedStory` starts `trigger: entry` sections in visit order on first arrival.
An entry can have a repeat button that appears after completion. `entry_only`
lines play on that first entry and are skipped on subsequent clicks. An entry
interrupted by travel can play again on return. Vonder actions are scoped to
their authored visits. Directions stay separate from spoken lines.
Completed choices are removed from the room. A manual entry repeat is consumed
only when played, and activity choices are consumed on success. Replay restarts
the current visit and its choices from the authored opening.

## Staging

- Modena seats the couple with beers. Lake Garda awaits the author's photograph;
  departure writing remains WIP, with no substitute conversation or new memory ID.
- Windsor shows Nur's silent facepalm in the phone portrait slot before Enrico replies.
  The Long Walk opens with the after-run
  call, and a separate button plays the silent Sapiens sequence.
- Turin's square is a quiet crossing. The apartment opens with the 240-square-metre
  exchange and “rimango qualche giorno”, then six seasonal and hair-growth frames.
  Friso cooks while Nur and Enrico stand. The stove button plays the carbonara
  shout and retreat. The arrival no longer uses luggage or extra timelapse props.
- Vonder gaming opens the original cooperative platformer after the short
  authored title. Reaching the exit together fades back to the apartment. The
  Barilla conversation occupies only the later revisit.
- The January 2025 murder mystery preserves every approved party line and Paul's
  entrance/stare cues. Ollie, Sophie, Jonathan, Paul and the French group have
  explicit reference-pending integration roles. No culprit/clue puzzle is invented.
- Castle's Yingruo/Flora/Namrata moments retain source order, independent cast,
  ropes and contacts. The optional four-limb activity is separate and Enrico belays.
  Yingruo's first entry includes “Trovata.” Her later button repeats the shout
  and rope cue.
  After Nur reaches the top, the game fades to the hall and Enrico says “Taaac brava!”
- Nur and Enrico sit on the steps outside Concon House in Hanoi at evening.
  The difficult discussion awaits dialogue. Osaka has one translation phone,
  dedicated coordinated mother/child typing/reach/eating poses and sushi transfer
  while Natsumi is distracted. Naru remains a child in a high chair.
- Toya's actual A/L input now owns the frantic paddling after the wasp dialogue.
  The farm remains a narrative ice-cream stop. Tenerife has independent optional
  surfing and windsurfing markers, with no invented beach conversation.
- Uniqlo uses source directions and exact lines on black between Tenerife and
  Amsterdam. Amsterdam's provisional home dialogue is carried verbatim; the final
  personal-message direction remains unwritten.

## Author input still needed

The departure exchange, the Hanoi discussion, Tenerife arrival dialogue,
murder-mystery clues/culprit/accusations, Lake Garda photograph, final personal
message and review of provisional Amsterdam lines remain open in V2. The
Verdi-versus-stout callback inconsistency is deliberately preserved.

Unreferenced party guests, unnamed Graduates and Yingruo's unnamed belayer need
reference photographs/final art. Friso remains the explicitly authorised draft.
Existing climbers and newly generated poses remain subject to likeness review.
Some directions, including a dedicated pointing pose, still need specific art.
The runtime direction ledger lists those limits.

Legacy memories and stable save IDs remain readable without collection rewards.
See [locations](LOCATIONS.md), [architecture](ARCHITECTURE.md) and
[verification](TEST_REPORT.md). Previous narrative and art reports are historical.

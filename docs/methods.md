# Methods

Each example uses the tag shown in the scan log.

| Method | Tag | How it works | Coded | Key | Message |
| --- | --- | --- | --- | --- | --- |
| Vigenère | VIG | Each letter is shifted by the matching key letter | `LXFOPVEFRNHR` | `LEMON` | `ATTACKATDAWN` |
| Beaufort | BEA | The message is subtracted from the key | `CKMPVCPVWPIWUJOGIUAPVWRIWUUK` | `FORTIFICATION` | `DEFENDTHEEASTWALLOFTHECASTLE` |
| Autokey | AUT | Vigenère, but the message continues the key | `QNXEPVYTWTWP` | `QUEENLY` | `ATTACKATDAWN` |
| Keyword alphabet | KEY | The key, then the unused letters, replaces A to Z | `SIAA ZQ LKBA` | `ZEBRAS` | `FLEE AT ONCE` |
| Playfair | PLF | Pairs of letters move around a 5 by 5 square | `BMODZBXDNABEKUDMUIXMMOUVIF` | `PLAYFAIREXAMPLE` | `HIDETHEGOLDINTHETREXESTUMP` |
| Columnar | COL | The message is written in rows, then read by column | `EVLNACDTESEAROFODEECWIREE` | `ZEBRAS` | `WEAREDISCOVEREDFLEEATONCE` |

## Good to know

- **Only A to Z count.** Digits, punctuation and accented letters are never decoded and don't use up a key letter.
- **Spaces and capitals** are kept by the first four methods. Playfair and columnar return plain capitals
  with no spaces, because their letters are paired or moved.
- **Playfair** treats I and J as the same letter and may leave an extra X.
- **Columnar** handles a short last row and equal key letters (left to right).
- Double-coded messages, number codes and codes with no keyword are not supported.

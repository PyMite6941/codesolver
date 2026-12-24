# Methods

Tags are the short names shown in the scan log.

## No keyword needed

| Method | Tag | What it opens | Coded | Message |
| --- | --- | --- | --- | --- |
| Caesar | CAE | Every letter moved the same number of places, all 25 shifts (ROT13 included) | `VWDQ LV QRW ZKDW KH VHHPV` | `STAN IS NOT WHAT HE SEEMS` |
| Atbash | ATB | The alphabet mirrored, A for Z, with or without a shift | `Svool, Dliow!` | `Hello, World!` |
| A1Z26 | NUM | 1 is A, 26 is Z | `8-5-12-12-15 23-15-18-12-4` | `HELLO WORLD` |
| Backwards | REV | The whole message, or each word | `olleH, dlroW!` | `Hello, World!` |
| Morse | MOR | Dots and dashes, either way round | `.... .. / - .... . .-. .` | `HI THERE` |
| Computer codes | BIN | Binary, hex, character numbers, Base64 | `01001000 01101001` | `Hi` |
| Tap code / Polybius | TAP | Pairs of numbers from 1 to 5 | `52 11 44 15 42` | `WATER` |
| Bacon | BAC | Groups of five As and Bs, or 0s and 1s | `AABBB AABAA ABABA ABABA ABBAB` | `HELLO` |
| Rail fence | RAI | Written in a zigzag over 2 to 10 rows | `WECRUOERDSOEERNTNEAIVDAC` | `WEAREDISCOVEREDRUNATONCE` |
| Hidden letters | HID | First or last letters of words or lines, or odd capitals | `the hiLls arE green And the riVer runs dEep` | `LEAVE` |
| Cryptogram | CRY | Any swapped alphabet, worked out from letter patterns | | |

All of these are ticked at first except Cryptogram, which always finds *something* and can look
convincing on short messages. It usually gets nearly every letter right from about 80 letters up; expect a
few wrong rare letters, and little luck under 60.

## Tried with your keywords

| Method | Tag | How it works | Coded | Key | Message |
| --- | --- | --- | --- | --- | --- |
| Vigenère | VIG | Each letter is shifted by the matching key letter | `LXFOPVEFRNHR` | `LEMON` | `ATTACKATDAWN` |
| Beaufort | BEA | The message is subtracted from the key | `CKMPVCPVWPIWUJOGIUAPVWRIWUUK` | `FORTIFICATION` | `DEFENDTHEEASTWALLOFTHECASTLE` |
| Autokey | AUT | Vigenère, but the message continues the key | `QNXEPVYTWTWP` | `QUEENLY` | `ATTACKATDAWN` |
| Keyword alphabet | KEY | The key, then the unused letters, replaces A to Z | `SIAA ZQ LKBA` | `ZEBRAS` | `FLEE AT ONCE` |
| Playfair | PLF | Pairs of letters move around a 5 by 5 square | `BMODZBXDNABEKUDMUIXMMOUVIF` | `PLAYFAIREXAMPLE` | `HIDETHEGOLDINTHETREXESTUMP` |
| Columnar | COL | The message is written in rows, then read by column | `EVLNACDTESEAROFODEECWIREE` | `ZEBRAS` | `WEAREDISCOVEREDFLEEATONCE` |

## Good to know

- **Only A to Z count** for keyword methods. Digits, punctuation and accented letters are never decoded and don't use up a key letter.
- **Spaces and capitals** are kept by the first four keyword methods. Playfair and columnar return plain capitals
  with no spaces, because their letters are paired or moved.
- **Playfair** treats I and J as the same letter and may leave an extra X.
- **Columnar** handles a short last row and equal key letters (left to right).
- **Number codes** (1 to 26) are turned into letters first, so every letter method works on them too. Use dashes
  inside words and spaces between them: `8-5-12-12-15 23-15-18-12-4`.
- **Messages coded twice** open only when one of these covers it, such as a number code that was also mirrored
  and shifted. Anagrams, book codes and colour codes are not supported.

## Gravity Falls

The end-credits codes use Caesar, then Atbash, then A1Z26, then all three at once (Atbash opens that one, with
the numbers left as they are). The second season moves to Vigenère, which needs the episode's keyword.

**Symbols** (Bill's, the Author's, the journal's and others) can't be read from an image. If you have a chart of
the alphabet, type the letters. If you don't, give each different symbol its own letter, always the same one,
type the message that way and tick **Cryptogram**.

## Twenty One Pilots

Try Morse, Hidden letters and Computer codes first, then the keyword methods with the band's pack ticked.

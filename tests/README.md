# Practice puzzles

Twenty-one coded messages to try in Code Solver. **No answers on this page.**

1. Open the app and pick **Text**, **Image**, **Video** or **Audio** at the top.
2. For text, open the file and paste what is inside. For the others, choose the file.
3. Tick the keyword packs and methods you want, then press **Start scanning**.

| # | File | Level | Hint |
| --- | --- | --- | --- |
| 1 | [text/01-first-contact.txt](text/01-first-contact.txt) | Easy | Leave every setting as it is. |
| 2 | [text/02-upside-down.txt](text/02-upside-down.txt) | Easy | The key is a girl from a town full of mysteries. The key is subtracted *from*. |
| 3 | [text/03-old-alphabet.txt](text/03-old-alphabet.txt) | Easy | Each letter always turns into the same other letter. |
| 4 | [text/04-snowball.txt](text/04-snowball.txt) | Medium | The message feeds itself. |
| 5 | [text/05-square-dance.txt](text/05-square-dance.txt) | Medium | Letters travel in pairs. Expect a stray X. |
| 6 | [text/06-column-inches.txt](text/06-column-inches.txt) | Medium | Count the letters: plenty of E and T. They only moved. |
| 7 | [text/07-your-own-guess.txt](text/07-your-own-guess.txt) | Hard | No pack will help. Vigenère, and the key is a light you carry by its handle. |
| 8 | [photos/08-poster.png](photos/08-poster.png) | Easy | One member of a masked, yellow-taped group. |
| 9 | [photos/09-chalkboard.png](photos/09-chalkboard.png) | Medium | Same trick as number 3. |
| 10 | [photos/10-crooked-note.png](photos/10-crooked-note.png) | Hard | Check the letters that were read before you scan. |
| 11 | [videos/11-typewriter.mp4](videos/11-typewriter.mp4) | Medium | Wait for the whole message. |
| 12 | [videos/12-three-cards.mp4](videos/12-three-cards.mp4) | Hard | Three screens, one message. |

The rest need no keyword, only the right method.

| # | File | Level | Hint |
| --- | --- | --- | --- |
| 13 | [text/13-end-credits.txt](text/13-end-credits.txt) | Easy | Everyone moved up the same number of places. |
| 14 | [text/14-triple-locked.txt](text/14-triple-locked.txt) | Hard | Numbers, then a mirror, then a shift. The app does the numbers for you. |
| 15 | [text/15-night-radio.txt](text/15-night-radio.txt) | Easy | Short and long. |
| 16 | [text/16-odd-letter.txt](text/16-odd-letter.txt) | Medium | Whoever typed this had trouble with the Shift key. |
| 17 | [text/17-knocking.txt](text/17-knocking.txt) | Medium | Two knocks for every letter, and never more than five. |
| 18 | [text/18-new-alphabet.txt](text/18-new-alphabet.txt) | Hard | Any letter can be any other. Tick Cryptogram, and expect a stray wrong letter. |
| 19 | [text/19-zigzag.txt](text/19-zigzag.txt) | Medium | Up and down, up and down. |
| 20 | [photos/20-number-sign.png](photos/20-number-sign.png) | Easy | Count through the alphabet. |
| 21 | [audio/21-dead-air.wav](audio/21-dead-air.wav) | Easy | Short beeps and long beeps. |

Stuck? Tick every pack and every method. That opens all of them except number 7.

Finished? The answers are in [answers.json](answers.json).

## For developers

`npm test` checks that the solver opens every puzzle. To add one, edit the list in
[make_puzzles.py](make_puzzles.py) and run it; the notes at the top say what it needs.

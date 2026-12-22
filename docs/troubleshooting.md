# Troubleshooting

**The top result is nonsense.**
The key or the method isn't in the scan. Tick more packs and all six methods, and add your own guesses.
Check the coded text for missing or extra letters, above all if it came from a photo.

**The start of the message is right and the rest is nonsense.**
A letter is missing or extra at the point where it goes wrong.

**The right answer isn't first.**
Common with very short messages. Use the dial to look through all ten guesses.

**"No letters found in that photo."**
Crop to the letters, use a sharper or straighter picture, or type the code in.

**"This browser cannot open that photo" or "cannot play that video".**
Convert it. PNG, JPEG and MP4 (H.264) work nearly everywhere. iPhone HEIC photos often don't.

**"The text reader could not load."**
The first photo or video needs a connection to fetch the reader. Try again.

**A banner says "Demo mode".**
The decoder in `packages/core` didn't load, so results are placeholders. Start the site with `npm start`
from the project folder; the browser console shows the reason.

**Scans start slowly.**
Each worker has to load first. On a busy computer choose Saver, or Sequential in Settings.

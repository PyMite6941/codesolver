# Images, video and audio

Pick **Image** or **Video** at the top, then choose a file. (For sound, see [Audio](#audio).) The app reads the letters
into the text box, you check them, and then you scan as usual.

**Always compare the text box with the picture.** For most methods one missing or extra letter ruins
everything after it.

## What works best

- Printed letters, sharp and well lit, photographed straight on
- Dark on light or light on dark
- Letters filling most of the picture; crop away the rest

Handwriting, decorative fonts, strong angles and symbols that aren't letters are often misread. Type those in.

## Limits

| | Image | Video |
| --- | --- | --- |
| Largest file | 25 MB | 300 MB |
| Formats | What your browser opens: PNG, JPEG, WebP | What your browser plays: MP4, WebM |
| How it is read | Once | A frame every half second, up to 90 frames |

Videos longer than 45 seconds are sampled further apart, so text shown briefly can be missed. Trim the clip
to the part with the code. Sound is ignored.

## How a video becomes one message

- Frames where nothing changed are skipped.
- Text that stays on screen is kept once.
- Text that is being typed out ends as the full message.
- Separate screens are joined in the order they appear. Two screens in a row with nearly the same text
  count as one, so check the result.

## Audio

Pick **Audio** and choose a sound file, or a video to use its sound. Up to 50 MB and 10 minutes.

- **Morse beeps** are found and typed out as dots and dashes. Then press **Start scanning**. This needs steady
  beeps of one pitch; hand-sent, very noisy or flashing-light Morse may not be recognised.
- **Backwards** plays the sound from end to start, for reversed speech.
- **Sound picture** draws pitch over time. Some artists hide words or shapes there.

Speech is not turned into text. If you hear a code, type it in.

## Privacy

Reading happens in the page with [Tesseract](https://github.com/naptha/tesseract.js), which the site hosts
itself. It downloads about 7 MB the first time you use it. Your files are never uploaded.

"""Rebuilds the practice puzzles in this folder.

    pip install pillow          (and have ffmpeg installed, for the videos)
    python tests/make_puzzles.py            (all of them)
    python tests/make_puzzles.py 16 20      (only these pictures and files)

The encryption here is written separately from the solver on purpose: when the solver opens
these puzzles, two independent pieces of code agree. SPOILERS: the answers are below.
"""
import json
import math
import shutil
import subprocess
import sys
import tempfile
import wave
from array import array
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).parent
AZ = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"

PUZZLES = [
    # id, level, kind, method, key, message
    ("01-first-contact", "easy", "text", "vigenere", "CLANCY",
     "If you can read this, the radio is working. Welcome to the night shift."),
    ("02-upside-down", "easy", "text", "beaufort", "MABEL",
     "The map is under the third floorboard. Bring a flashlight and do not tell anyone."),
    ("03-old-alphabet", "easy", "text", "keyed-alphabet", "KRYPTOS",
     "Every letter has a new name today, but the spaces still give the game away."),
    ("04-snowball", "medium", "text", "autokey", "TRENCH",
     "The message becomes its own key, so one wrong letter ruins everything after it."),
    ("05-square-dance", "medium", "text", "playfair", "PALIMPSEST",
     "Two by two the letters march around the square until morning comes"),
    ("06-column-inches", "medium", "text", "columnar", "TORCHBEARER",
     "Nothing was replaced here. Every letter is still itself, only standing in the wrong place."),
    ("07-your-own-guess", "hard", "text", "vigenere", "LANTERN",
     "No keyword pack has this word. You had to look at the clue and guess it yourself."),
    ("08-poster", "easy", "photo", "vigenere", "BANDITO",
     "MEET AT THE OLD STATION WHEN THE CLOCK STRIKES NINE"),
    ("09-chalkboard", "medium", "photo", "keyed-alphabet", "GIDEON",
     "THE TEACHER LEFT THIS ON THE BOARD AND WALKED AWAY SMILING"),
    ("10-crooked-note", "hard", "photo", "beaufort", "SHADOW",
     "SOMEONE TOOK THIS PICTURE IN A HURRY BUT IT STILL WORKS"),
    ("11-typewriter", "medium", "video", "vigenere", "VESSEL",
     "WATCH UNTIL THE VERY END OR YOU WILL MISS HALF OF IT"),
    ("12-three-cards", "hard", "video", "autokey", "AXOLOTL",
     "THREE CARDS MAKE ONE LONG MESSAGE SO KEEP THEM ALL IN ORDER"),
    # No keyword needed. The key names the setting that opens it, spelled as the app shows it.
    ("13-end-credits", "easy", "text", "caesar", "SHIFT 3",
     "Stay out of the woods after dark, and never shake hands with a triangle."),
    ("14-triple-locked", "hard", "text", "atbash", "A=Z, SHIFT 3",
     "THE LAST PAGE OF THE JOURNAL IS UNDER THE VENDING MACHINE"),
    ("15-night-radio", "easy", "text", "morse", "DOT=.",
     "WE ARE STILL AWAKE ON THE OTHER SIDE OF THE WALL"),
    ("16-odd-letter", "medium", "text", "hidden", "CAPITALS",
     "FOLLOWTHEYELLOWTAPE"),
    ("17-knocking", "medium", "text", "square", "NO K (TAP)",
     "JUST BEFORE NOON THE GUARD FALLS ASLEEP SO DIG THEN"),
    ("18-new-alphabet", "hard", "text", "cryptogram", "",
     "Nobody in town remembers who carved these symbols into the old stone wall, but every summer another "
     "line appears. We copied them down one by one, gave each symbol its own letter, and waited for the "
     "pattern to show itself. The shortest words came first."),
    ("19-zigzag", "medium", "text", "rail-fence", "4 RAILS",
     "The bridge goes up and down but the letters stay the same"),
    ("20-number-sign", "easy", "photo", "a1z26", "A=1",
     "BRING A TORCH AND FOLLOW THE RIVER"),
    ("21-dead-air", "easy", "audio", "morse", "DOT=.",
     "KEEP LISTENING AFTER MIDNIGHT"),
]

MORSE = dict(zip("ABCDEFGHIJKLMNOPQRSTUVWXYZ", (
    ".- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --..").split()))
# Ordinary writing for puzzle 16; the message is spelled by turning letters of it into capitals.
COVER = ("we left the fire burning low and walked along the river until morning. nobody spoke. the wind took "
         "the smoke eastward, the birds went quiet, and by noon the city was only a pale line behind us. nobody "
         "looked back. we took turns carrying the map and the lantern, and we kept to the yellow path.")


def letters(text):
    return [AZ.index(c) for c in text.upper() if c in AZ]


def in_place(text, new):
    """Put new letters back where the old ones were, keeping spaces and capitals."""
    new = iter(new)
    return "".join((AZ[next(new)] if c.isupper() else AZ[next(new)].lower()) if c.upper() in AZ else c for c in text)


def keyed(key, drop=""):
    return "".join(dict.fromkeys(c for c in key + AZ if c not in drop))


def encrypt(method, key, text):
    if method == "hidden":
        code, at = list(COVER), -3
        for c in text:
            at = COVER.index(c.lower(), at + 3)  # a few letters apart, so it reads naturally
            code[at] = c
        return "".join(code)
    if method == "morse":
        return " / ".join(" ".join(MORSE[c] for c in word) for word in text.split())
    if method == "a1z26":
        return " ".join("-".join(str(x + 1) for x in letters(word)) for word in text.split())
    if method == "square":
        tap = "ABCDEFGHIJLMNOPQRSTUVWXYZ"
        return " / ".join(" ".join("%d%d" % (tap.index(c) // 5 + 1, tap.index(c) % 5 + 1) for c in word)
                          for word in text.replace("K", "C").split())
    if method == "caesar":
        return in_place(text, [(x + int(key.split()[1])) % 26 for x in letters(text)])
    if method == "atbash":  # shift, then mirror, then write as numbers
        shift = int(key.split()[-1])
        return " ".join("-".join(str(25 - (x + shift) % 26 + 1) for x in letters(word)) for word in text.split())
    if method == "cryptogram":
        swapped = "QWERTYUIOPASDFGHJKLZXCVBNM"
        return in_place(text, [AZ.index(swapped[x]) for x in letters(text)])
    if method == "rail-fence":
        rails, rows, row, step = int(key.split()[0]), {}, 0, 1
        for x in letters(text):
            rows.setdefault(row, []).append(AZ[x])
            if row + step not in range(rails):
                step = -step
            row += step
        return groups("".join("".join(rows[r]) for r in sorted(rows)))
    p, k = letters(text), letters(key)
    if method == "vigenere":
        return in_place(text, [(x + k[i % len(k)]) % 26 for i, x in enumerate(p)])
    if method == "beaufort":
        return in_place(text, [(k[i % len(k)] - x) % 26 for i, x in enumerate(p)])
    if method == "autokey":
        return in_place(text, [(x + y) % 26 for x, y in zip(p, k + p)])
    if method == "keyed-alphabet":
        return in_place(text, [AZ.index(keyed(key)[x]) for x in p])
    if method == "columnar":
        plain = "".join(AZ[x] for x in p)
        order = sorted(range(len(key)), key=lambda c: (key[c], c))
        return groups("".join(plain[c::len(key)] for c in order))
    if method == "playfair":
        plain, pairs = "".join(AZ[x] for x in p).replace("J", "I"), []
        while plain:
            a, b = plain[0], plain[1:2]
            pairs.append((a, b if b and b != a else "X"))
            plain = plain[2 if b and b != a else 1:]
        sq, out = keyed(key.replace("J", "I"), drop="J"), ""
        for a, b in pairs:
            (ar, ac), (br, bc) = divmod(sq.index(a), 5), divmod(sq.index(b), 5)
            if ar == br:
                out += sq[ar * 5 + (ac + 1) % 5] + sq[br * 5 + (bc + 1) % 5]
            elif ac == bc:
                out += sq[(ar + 1) % 5 * 5 + ac] + sq[(br + 1) % 5 * 5 + bc]
            else:
                out += sq[ar * 5 + bc] + sq[br * 5 + ac]
        return groups(out)
    raise ValueError(method)


def groups(text):
    return " ".join(text[i:i + 5] for i in range(0, len(text), 5))


def wrap(text, width):
    lines = [""]
    for word in text.split():
        if len(lines[-1]) + len(word) + 1 > width and lines[-1]:
            lines.append("")
        lines[-1] = f"{lines[-1]} {word}".strip()
    return "\n".join(lines)


def card(text, size=(1280, 720), ink="#1b1b1b", paper="#f3ead2", px=72, width=20):
    img = Image.new("RGB", size, paper)
    draw = ImageDraw.Draw(img)
    # Pillow's own font, so the pictures come out the same on any computer.
    draw.multiline_text((80, 90), wrap(text, width), fill=ink, font=ImageFont.load_default(px), spacing=36)
    return img


def photo(name, code):
    if name == "09-chalkboard":
        img = card(code, ink="#f2f2ea", paper="#1f3b30")
    elif name == "10-crooked-note":
        img = card(code, paper="#d9d2c0", ink="#3a3440").rotate(2, resample=Image.BICUBIC, expand=True, fillcolor="#d9d2c0")
        img = img.filter(ImageFilter.GaussianBlur(1.2))
    else:
        img = card(code, ink="#b3261e")
    img.save(HERE / "photos" / f"{name}.png", optimize=True)


def video(name, code):
    fps = 10
    if name == "11-typewriter":
        full = wrap(code, 20)
        shown = [full[:n] for n in range(1, len(full) + 1)]
        frames = [card_raw(t) for t in shown] + [card_raw(full)] * (fps * 2)
    else:
        words = code.split()
        third = -(-len(words) // 3)
        cards = [" ".join(words[i:i + third]) for i in range(0, len(words), third)]
        frames = [card(c, ink="#ffd23f", paper="#141414") for c in cards for _ in range(fps * 2)]
    with tempfile.TemporaryDirectory() as tmp:
        for i, frame in enumerate(frames):
            frame.save(Path(tmp) / f"{i:04}.png")
        subprocess.run([shutil.which("ffmpeg") or "ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps),
                        "-i", str(Path(tmp) / "%04d.png"), "-c:v", "libx264", "-pix_fmt", "yuv420p",
                        "-movflags", "+faststart", str(HERE / "videos" / f"{name}.mp4")], check=True)


def audio(name, code):
    """Morse beeps at 15 words a minute (80 ms dots) over a faint hum."""
    rate, dot, sound = 11025, 0.08, []
    def add(seconds, loud):
        for i in range(int(rate * seconds)):
            fade = min(1, i / 60, (rate * seconds - i) / 60)  # no clicks
            t = len(sound) / rate
            sound.append(0.5 * loud * fade * math.sin(2 * math.pi * 620 * t) + 0.02 * math.sin(2 * math.pi * 100 * t))
    add(0.5, 0)
    for word in code.split(" / "):
        for letter in word.split():
            for mark in letter:
                add(dot if mark == "." else 3 * dot, 1)
                add(dot, 0)
            add(2 * dot, 0)
        add(4 * dot, 0)
    with wave.open(str(HERE / "audio" / f"{name}.wav"), "wb") as out:
        out.setnchannels(1), out.setsampwidth(2), out.setframerate(rate)
        out.writeframes(array("h", (int(v * 32767) for v in sound)).tobytes())


def card_raw(text):
    """A card whose lines are already split, so typing never makes words jump."""
    img = Image.new("RGB", (1280, 720), "#f3ead2")
    ImageDraw.Draw(img).multiline_text((80, 90), text, fill="#1b1b1b", font=ImageFont.load_default(72), spacing=36)
    return img


def main():
    answers = []
    for name, level, kind, method, key, message in PUZZLES:
        code = encrypt(method, key, message)
        folder = {"text": "text", "photo": "photos", "video": "videos", "audio": "audio"}[kind]
        suffix = {"text": "txt", "photo": "png", "video": "mp4", "audio": "wav"}[kind]
        (HERE / folder).mkdir(exist_ok=True)
        if sys.argv[1:] and name[:2] not in sys.argv[1:]:
            pass  # its answer is still listed below
        elif kind == "text":
            (HERE / folder / f"{name}.txt").write_text(code + "\n", encoding="utf-8", newline="\n")
        else:
            {"photo": photo, "video": video, "audio": audio}[kind](name, code)
        answers.append({"file": f"{folder}/{name}.{suffix}", "level": level, "kind": kind,
                        "method": method, "key": key, "code": code, "message": message})
        print(f"{folder}/{name}.{suffix}")
    (HERE / "answers.json").write_text(json.dumps(answers, indent=2) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()

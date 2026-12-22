"""Rebuilds the practice puzzles in this folder.

    pip install pillow          (and have ffmpeg installed, for the videos)
    python tests/make_puzzles.py

The encryption here is written separately from the solver on purpose: when the solver opens
these puzzles, two independent pieces of code agree. SPOILERS: the answers are below.
"""
import json
import shutil
import subprocess
import tempfile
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
]


def letters(text):
    return [AZ.index(c) for c in text.upper() if c in AZ]


def in_place(text, new):
    """Put new letters back where the old ones were, keeping spaces and capitals."""
    new = iter(new)
    return "".join((AZ[next(new)] if c.isupper() else AZ[next(new)].lower()) if c.upper() in AZ else c for c in text)


def keyed(key, drop=""):
    return "".join(dict.fromkeys(c for c in key + AZ if c not in drop))


def encrypt(method, key, text):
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


def card_raw(text):
    """A card whose lines are already split, so typing never makes words jump."""
    img = Image.new("RGB", (1280, 720), "#f3ead2")
    ImageDraw.Draw(img).multiline_text((80, 90), text, fill="#1b1b1b", font=ImageFont.load_default(72), spacing=36)
    return img


def main():
    answers = []
    for name, level, kind, method, key, message in PUZZLES:
        code = encrypt(method, key, message)
        folder = {"text": "text", "photo": "photos", "video": "videos"}[kind]
        suffix = {"text": "txt", "photo": "png", "video": "mp4"}[kind]
        (HERE / folder).mkdir(exist_ok=True)
        if kind == "text":
            (HERE / folder / f"{name}.txt").write_text(code + "\n", encoding="utf-8", newline="\n")
        else:
            (photo if kind == "photo" else video)(name, code)
        answers.append({"file": f"{folder}/{name}.{suffix}", "level": level, "kind": kind,
                        "method": method, "key": key, "code": code, "message": message})
        print(f"{folder}/{name}.{suffix}")
    (HERE / "answers.json").write_text(json.dumps(answers, indent=2) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()

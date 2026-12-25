"""Images de l'installateur (NSIS), composées à partir de l'icône et des couleurs de l'application."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src-tauri" / "icons"
NIGHT, VIOLET, PINK = (30, 27, 75), (124, 58, 237), (236, 72, 153)


def font(size, bold=True):
    for name in (("segoeuib.ttf", "DejaVuSans-Bold.ttf") if bold else ("segoeui.ttf", "DejaVuSans.ttf")):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


def gradient(w, h, stops):
    img = Image.new("RGB", (w, h))
    draw = ImageDraw.Draw(img)
    for y in range(h):
        t = y / max(h - 1, 1) * (len(stops) - 1)
        i = min(int(t), len(stops) - 2)
        a, b, k = stops[i], stops[i + 1], t - i
        draw.line([(0, y), (w, y)], fill=tuple(round(a[c] + (b[c] - a[c]) * k) for c in range(3)))
    return img


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    icon = Image.open(ROOT / "build" / "icon.png").convert("RGBA")
    # dessin en 4 fois plus grand puis réduction, pour des bords nets
    s = 4
    side = gradient(164 * s, 314 * s, [NIGHT, VIOLET, PINK])
    mark = icon.resize((96 * s, 96 * s), Image.LANCZOS)
    side.paste(mark, (34 * s, 62 * s), mark)
    draw = ImageDraw.Draw(side)
    draw.text((82 * s, 192 * s), "Skript", font=font(30 * s), fill="white", anchor="mm")
    draw.text((82 * s, 226 * s), "Draft", font=font(30 * s), fill="white", anchor="mm")
    side.resize((164, 314), Image.LANCZOS).save(OUT / "sidebar.bmp")

    head = Image.new("RGB", (150 * s, 57 * s), "white")
    small = icon.resize((41 * s, 41 * s), Image.LANCZOS)
    head.paste(small, (6 * s, 8 * s), small)
    ImageDraw.Draw(head).text((55 * s, 29 * s), "Skript Draft", font=font(15 * s), fill=NIGHT, anchor="lm")
    head.resize((150, 57), Image.LANCZOS).save(OUT / "header.bmp")


if __name__ == "__main__":
    main()

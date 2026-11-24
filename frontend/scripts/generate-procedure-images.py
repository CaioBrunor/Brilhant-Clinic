"""Gera as imagens da seção Procedimentos a partir dos originais.

Entrada: frontend/assets-source/procedimentos/<slug>.png, 1024 x 1024, geradas por IA
(veja docs/decisoes-tecnicas.md, item 14).
Saída: frontend/public/images/procedimentos/<slug>.webp, 800 x 800.

Uso, na pasta frontend/: python -I scripts/generate-procedure-images.py
"""

from pathlib import Path

from PIL import Image

FRONTEND = Path(__file__).resolve().parent.parent
SOURCE = FRONTEND / "assets-source" / "procedimentos"
OUTPUT = FRONTEND / "public" / "images" / "procedimentos"
SIZE = 800
QUALITY = 80

# Mesma ordem de frontend/src/content/procedures.js.
SLUGS = (
    "design-de-sorriso",
    "facetas",
    "facetas-em-resina",
    "clareamento-dental",
    "botox",
    "bioestimulador-de-colageno",
    "rinomodelacao",
    "bigode-chines",
)


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for slug in SLUGS:
        source = SOURCE / f"{slug}.png"
        with Image.open(source) as image:
            if image.format != "PNG" or image.size != (1024, 1024):
                raise SystemExit(
                    f"{source.name}: esperado PNG de 1024 x 1024, veio {image.format} {image.size}"
                )
            rgb = image.convert("RGB")
        target = OUTPUT / f"{slug}.webp"
        rgb.resize((SIZE, SIZE), Image.LANCZOS).save(target, "WEBP", quality=QUALITY, method=6)
        print(f"{target.relative_to(FRONTEND).as_posix()}  {target.stat().st_size // 1024} kB")


if __name__ == "__main__":
    main()

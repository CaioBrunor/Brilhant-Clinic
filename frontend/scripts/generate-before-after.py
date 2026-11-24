"""
Gera as imagens do comparador de antes e depois (seção "Sobre a clínica").

Origem: assets-source/antes-depois/IMG_0378.jpg (1320 x 2346), foto real de paciente, com o
        "antes" em cima e o "depois" embaixo, na mesma imagem. Publicada com autorização
        escrita da paciente (confirmada pelo usuário em 2026-11-19; docs/requisitos.md).
Saídas: public/images/antes-e-depois/antes-{720,1320}.webp e depois-{720,1320}.webp

O script só corta e reduz. Não mexe em cor, brilho nem pele das duas metades: um antes e
depois retocado induziria o público ao erro (CLAUDE.md, seção 2). As duas metades já têm o
mesmo enquadramento (pupilas a menos de 1% de distância uma da outra), então nenhuma é
deslocada nem ampliada. A imagem é gravada de novo sem metadados (EXIF, local, software).

Uso, a partir da pasta frontend/:
    python scripts/generate-before-after.py

Requer Python 3 com Pillow e numpy.
"""

from pathlib import Path

import numpy as np
from PIL import Image

FRONTEND = Path(__file__).resolve().parent.parent
SOURCE = FRONTEND / "assets-source" / "antes-depois" / "IMG_0378.jpg"
OUTPUT_DIR = FRONTEND / "public" / "images" / "antes-e-depois"
WIDTHS = (1320, 720)
WEBP_QUALITY = 84

# Na emenda há 2 ou 3 linhas de transição entre as duas fotos: ficam de fora das duas.
SEAM_MARGIN = 2


def find_seam(pixels):
    """A emenda é a linha, perto do meio, com o maior salto entre linhas vizinhas."""
    height = pixels.shape[0]
    jumps = np.abs(pixels[1:] - pixels[:-1]).mean(axis=(1, 2))
    low, high = int(height * 0.4), int(height * 0.6)
    return low + int(np.argmax(jumps[low:high])) + 1


def save_widths(image, name):
    for width in WIDTHS:
        height = round(image.height * width / image.width)
        resized = image if width == image.width else image.resize((width, height), Image.Resampling.LANCZOS)
        # Uma imagem nova, sem os metadados da original.
        clean = Image.new("RGB", resized.size)
        clean.paste(resized)
        clean.save(OUTPUT_DIR / f"{name}-{width}.webp", quality=WEBP_QUALITY, method=6)


def main():
    source = Image.open(SOURCE).convert("RGB")
    pixels = np.asarray(source).astype(float)
    seam = find_seam(pixels)

    before = source.crop((0, 0, source.width, seam - SEAM_MARGIN))
    after = source.crop((0, seam + SEAM_MARGIN, source.width, source.height))
    # As duas com a mesma altura: o comparador sobrepõe uma à outra.
    height = min(before.height, after.height)
    before = before.crop((0, 0, before.width, height))
    after = after.crop((0, after.height - height, after.width, after.height))

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    save_widths(before, "antes")
    save_widths(after, "depois")
    print(f"Emenda na linha {seam}; antes e depois com {before.width} x {height} px.")


if __name__ == "__main__":
    main()

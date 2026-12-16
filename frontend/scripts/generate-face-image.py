"""
Gera as versões otimizadas da imagem do rosto do agendamento.

Origem e saídas (em src/assets/rosto/):
    assets-source/rosto/rosto-agendamento.png (1024 x 1280)
        -> rosto-agendamento-800.avif / .webp, -560.avif / .webp e -400.avif / .webp

A origem é a ilustração original gerada por IA (ver docs/decisoes-tecnicas.md, item 30). O recorte
(CROP) fica só com a cabeça, o pescoço e o início dos ombros: 800 x 1040 px, o rosto centrado
(o eixo do rosto é x = 512 na origem e x = 400 no recorte). As regiões clicáveis de
src/components/FaceMap/faceMapArt.js estão em coordenadas deste recorte; se o CROP mudar, as
coordenadas de lá precisam acompanhar.

Uso, a partir da pasta frontend/:
    python scripts/generate-face-image.py

A imagem fica abaixo da dobra (passo de região do agendamento): o componente a carrega de forma
preguiçosa (`loading="lazy"`, `decoding="async"`) e informa `width` e `height` para não saltar.

Requer Python 3 com Pillow (com suporte a AVIF e WebP). Só precisa ser executado de novo se a
imagem de origem ou o recorte mudar.
"""

from pathlib import Path

from PIL import Image

FRONTEND = Path(__file__).resolve().parent.parent
SOURCE = FRONTEND / "assets-source" / "rosto" / "rosto-agendamento.png"
OUTPUT_DIR = FRONTEND / "src" / "assets" / "rosto"
PREFIX = "rosto-agendamento"

# Recorte (esquerda, topo, direita, base) na imagem de 1024 x 1280: 800 x 1040, simétrico em x = 512.
CROP = (112, 0, 912, 1040)
# Larguras de saída: a do recorte (telas de 2x), uma intermediária e a de celular de 1x.
WIDTHS = (800, 560, 400)

# A pele lisa mostra faixas (banding) com qualidade baixa demais; estes valores foram conferidos
# a olho, no tamanho exibido, e a margem de tamanho de arquivo continua folgada.
WEBP_QUALITY = 80
AVIF_QUALITY = 58
AVIF_SPEED = 4


def save(image, output, **options):
    image.save(output, **options)
    print(f"{output.relative_to(FRONTEND)}: {image.width}x{image.height}, {output.stat().st_size / 1024:.0f} kB")


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    cropped = Image.open(SOURCE).convert("RGB").crop(CROP)

    for width in WIDTHS:
        height = round(cropped.height * width / cropped.width)
        image = cropped if width == cropped.width else cropped.resize((width, height), Image.Resampling.LANCZOS)
        save(image, OUTPUT_DIR / f"{PREFIX}-{width}.webp", quality=WEBP_QUALITY, method=6)
        save(image, OUTPUT_DIR / f"{PREFIX}-{width}.avif", quality=AVIF_QUALITY, speed=AVIF_SPEED)


if __name__ == "__main__":
    main()

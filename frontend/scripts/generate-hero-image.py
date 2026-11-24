"""
Gera as versões otimizadas das imagens do hero.

Origens e saídas (em src/assets/hero/):
    assets-source/hero-figura-dourada-mao.png (1456 x 1024)
        -> figura-dourada-mao-1456.webp e figura-dourada-mao-910.webp
           Hero e seção Sobre. É a figura original com uma faixa de 432 px à direita, onde
           fica a mão (no hero a imagem é espelhada, e a mão aparece à esquerda do braço).
    (A figura quadrada, assets-source/hero-figura-dourada.png, é a base desta. As versões
    quadradas para o site saíram em 2026-11-19: o painel do login passou a usar a foto da
    profissional; ver scripts/generate-login-photo.py.)

Uso, a partir da pasta frontend/:
    python scripts/generate-hero-image.py

As bordas de cima, da esquerda e da direita são escurecidas até a cor do fundo da imagem.
No hero a imagem usa `mix-blend-mode: lighten`: o fundo escuro some e, sem esse degradê,
terminariam numa borda reta visível os feixes pintados (cima e esquerda) e as pontas dos
dedos (direita). O hero espelha a figura na horizontal, e então a borda direita da imagem
vira a borda esquerda, no meio da tela.

Requer Python 3 com Pillow e numpy. Só precisa ser executado de novo se uma imagem de
origem for trocada.
"""

from pathlib import Path

import numpy as np
from PIL import Image

FRONTEND = Path(__file__).resolve().parent.parent
SOURCES = FRONTEND / "assets-source"
OUTPUT_DIR = FRONTEND / "src" / "assets" / "hero"

# Figuras: origem, prefixo das saídas e larguras em pixels (tela cheia e celular).
FIGURES = (
    ("hero-figura-dourada-mao.png", "figura-dourada-mao", (1456, 910)),
)
WEBP_QUALITY = 82

# Cor do fundo liso da imagem (medida nos cantos sem luz).
BACKGROUND = (23, 10, 2)

# Profundidade do degradê, em pixels da imagem de 1024 de altura. O rosto fica a partir de
# x = 290 e a cabeça e o cabelo a partir de y = 30 (x >= 430): o degradê do alto
# encurta com x e some antes de chegar à cabeça.
TOP_FADE_DEPTH = 240
TOP_FADE_FULL_UNTIL_X = 260
TOP_FADE_NONE_FROM_X = 400
LEFT_FADE_DEPTH = 230
# Borda direita: as pontas dos dedos chegam a x = 1385 e o degradê começa em 1386 (era 210 px,
# que apagava o antebraço inteiro; desde 2026-11-18, a pedido do usuário, só a ponta).
RIGHT_FADE_DEPTH = 70


def smoothstep(values):
    values = np.clip(values, 0.0, 1.0)
    return values * values * (3 - 2 * values)


def fade_edges(image):
    """Escurece até BACKGROUND uma faixa junto às bordas de cima, da esquerda e da direita."""
    height, width = image.shape[:2]
    ys, xs = np.mgrid[0:height, 0:width].astype(np.float32)

    top_depth = TOP_FADE_DEPTH * np.clip(
        (TOP_FADE_NONE_FROM_X - xs) / (TOP_FADE_NONE_FROM_X - TOP_FADE_FULL_UNTIL_X), 0, 1
    )
    top = smoothstep(1 - ys / np.maximum(top_depth, 1e-3)) * (top_depth > 0)
    left = smoothstep(1 - xs / LEFT_FADE_DEPTH)
    right = smoothstep(1 - (width - 1 - xs) / RIGHT_FADE_DEPTH)
    weight = np.maximum(np.maximum(top, left), right)[..., None]

    background = np.array(BACKGROUND, dtype=np.float32)
    return image * (1 - weight) + background * weight


def save_webp(image, output, quality):
    image.save(output, quality=quality, method=6)
    print(f"{output.relative_to(FRONTEND)}: {image.width}x{image.height}, {output.stat().st_size / 1024:.0f} kB")


def generate_figure(source_name, prefix, widths):
    pixels = np.asarray(Image.open(SOURCES / source_name).convert("RGB"), dtype=np.float32)
    source = Image.fromarray(np.clip(fade_edges(pixels), 0, 255).round().astype(np.uint8))

    for width in widths:
        height = round(source.height * width / source.width)
        image = source if width == source.width else source.resize((width, height), Image.Resampling.LANCZOS)
        save_webp(image, OUTPUT_DIR / f"{prefix}-{width}.webp", WEBP_QUALITY)


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    for source_name, prefix, widths in FIGURES:
        generate_figure(source_name, prefix, widths)


if __name__ == "__main__":
    main()

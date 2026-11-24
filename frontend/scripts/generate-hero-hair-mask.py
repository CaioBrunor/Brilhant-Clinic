"""
Gera a máscara de movimento do cabelo da imagem do hero.

Origem:  definida neste arquivo, em polígonos com coordenadas normalizadas
         (0 a 1) sobre a figura quadrada original (1024 x 1024), que ocupa os
         1024 px da esquerda de assets-source/hero-figura-dourada-mao.png
         (1456 x 1024; a faixa da direita é a mão).
Saída:   src/assets/hero/figura-dourada-cabelo.png (364 x 256, tons de cinza),
         alinhada à imagem com a mão: o shader lê imagem e máscara com as mesmas
         coordenadas.

Valores da máscara: 0 (preto) = parado; 255 (branco) = movimento máximo.
Só o cabelo fica claro. A intensidade cresce da raiz (couro cabeludo e
orelha) até a base da imagem, e a borda externa solta se move um pouco mais
que a parte encostada nas costas. Rosto, orelha, pescoço, ombro, braço e
vestido ficam pretos, com margem de segurança em volta do braço, da orelha
e do rosto. A faixa da mão fica toda preta. As bordas são suavizadas por
desfoque gaussiano.

O shader do hero usa esta máscara para mover só os pixels do cabelo.

Uso, a partir da pasta frontend/:
    python scripts/generate-hero-hair-mask.py
    python scripts/generate-hero-hair-mask.py --preview PASTA

Com --preview, grava também overlay.png (imagem escurecida com a máscara em
vermelho) e mask-1024.png (máscara ampliada) na PASTA indicada.

Requer Python 3 com Pillow e numpy. Só precisa ser executado de novo se a
imagem de origem ou os polígonos mudarem.
"""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

FRONTEND = Path(__file__).resolve().parent.parent
SOURCE = FRONTEND / "assets-source" / "hero-figura-dourada-mao.png"
OUTPUT = FRONTEND / "src" / "assets" / "hero" / "figura-dourada-cabelo.png"

WORK_SIZE = 1024  # altura de trabalho e lado da figura quadrada; os polígonos são normalizados a ele
WORK_WIDTH = 1456  # largura da imagem com a mão
OUTPUT_HEIGHT = 256
OUTPUT_WIDTH = OUTPUT_HEIGHT * WORK_WIDTH // WORK_SIZE  # 364: mesma proporção da imagem
SAFETY_MARGIN = 8  # px (escala 1024) de folga em relação a braço, orelha e rosto
BLUR_RADIUS = 8  # px (escala 1024) do desfoque gaussiano das bordas

ROOT_Y = 0.04  # altura (0 a 1) em que o movimento começa a crescer
RAMP_POWER = 1.4  # >1 deixa a raiz mais firme e concentra o movimento nas pontas
OUTER_BOOST = 0.25  # acréscimo máximo de movimento na borda externa do cabelo

# Cabelo visível. Cada polígono é uma lista de pontos (x, y) normalizados.
HAIR_POLYGONS = [
    # Cabelo do alto da cabeça e atrás da orelha, até a altura do ombro.
    [
        (0.430, 0.040), (0.470, 0.028), (0.520, 0.035), (0.565, 0.065),
        (0.600, 0.120), (0.630, 0.200), (0.660, 0.300), (0.690, 0.400),
        (0.710, 0.470), (0.725, 0.540), (0.600, 0.540), (0.560, 0.400),
        (0.510, 0.330), (0.505, 0.250), (0.500, 0.180), (0.470, 0.130),
        (0.440, 0.090),
    ],
    # Cabelo abaixo do braço, entre as costas/vestido e a borda solta, até a base.
    [
        (0.555, 0.600), (0.700, 0.620), (0.725, 0.640), (0.745, 0.720),
        (0.765, 0.820), (0.780, 0.920), (0.790, 1.000), (0.745, 1.000),
        (0.715, 0.960), (0.665, 0.900), (0.610, 0.800), (0.570, 0.700),
    ],
]

# Áreas que nunca se movem. Cada polígono é engrossado pela margem de segurança.
KEEP_STILL_POLYGONS = [
    # Orelha.
    [(0.450, 0.170), (0.510, 0.170), (0.515, 0.240), (0.470, 0.245)],
    # Braço, do ombro até a borda da figura quadrada (a mão vem depois, sem cabelo).
    [
        (0.470, 0.390), (0.540, 0.375), (0.600, 0.410), (0.700, 0.500),
        (0.800, 0.620), (1.000, 0.730), (1.000, 0.880), (0.800, 0.800),
        (0.640, 0.650), (0.570, 0.580), (0.470, 0.520),
    ],
]


def to_pixels(polygon):
    return [(x * WORK_SIZE, y * WORK_SIZE) for x, y in polygon]


def draw_polygons(polygons):
    layer = Image.new("L", (WORK_WIDTH, WORK_SIZE), 0)
    canvas = ImageDraw.Draw(layer)
    for polygon in polygons:
        canvas.polygon(to_pixels(polygon), fill=255)
    return layer


def build_gradient(shape):
    """Intensidade 0..1 por pixel: cresce com a altura e na borda externa."""
    height, width = shape
    y = np.linspace(0, 1, height)[:, None]
    ramp = np.clip((y - ROOT_Y) / (1 - ROOT_Y), 0, 1) ** RAMP_POWER
    return np.broadcast_to(ramp, shape)


def outer_edge_factor(hair):
    """1 na borda direita de cada linha do cabelo, 0 na borda esquerda."""
    columns = np.arange(hair.shape[1])[None, :]
    present = hair > 127
    left = np.where(present, columns, hair.shape[1]).min(axis=1)[:, None]
    right = np.where(present, columns, -1).max(axis=1)[:, None]
    span = np.maximum(right - left, 1)
    return np.clip((columns - left) / span, 0, 1)


def build_mask():
    hair = draw_polygons(HAIR_POLYGONS)
    still = draw_polygons(KEEP_STILL_POLYGONS).filter(
        ImageFilter.MaxFilter(2 * SAFETY_MARGIN + 1)
    )
    hair_array = np.asarray(hair, dtype=np.float32)
    hair_array[np.asarray(still) > 127] = 0

    gradient = build_gradient(hair_array.shape)
    boost = 1 - OUTER_BOOST + OUTER_BOOST * outer_edge_factor(hair_array)
    strength = np.clip(gradient * boost, 0, 1)

    shape = Image.fromarray(hair_array.astype(np.uint8)).filter(
        ImageFilter.GaussianBlur(BLUR_RADIUS)
    )
    mask = np.asarray(shape, dtype=np.float32) / 255 * strength
    return Image.fromarray(np.round(mask * 255).astype(np.uint8), "L")


def write_previews(mask, folder):
    folder.mkdir(parents=True, exist_ok=True)
    source = Image.open(SOURCE).convert("RGB")
    darkened = Image.eval(source, lambda value: value * 0.45)
    red = Image.new("RGB", source.size, (255, 0, 0))
    overlay = Image.composite(red, darkened, mask.point(lambda v: v * 0.6))
    overlay.save(folder / "overlay.png")
    mask.save(folder / "mask-1024.png")


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[1])
    parser.add_argument("--preview", type=Path, help="pasta para as prévias de conferência")
    args = parser.parse_args()

    mask = build_mask()
    if args.preview:
        write_previews(mask, args.preview)

    small = mask.resize((OUTPUT_WIDTH, OUTPUT_HEIGHT), Image.Resampling.LANCZOS)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    small.save(OUTPUT, optimize=True)
    print(f"{OUTPUT.relative_to(FRONTEND)}: {OUTPUT_WIDTH}x{OUTPUT_HEIGHT}, {OUTPUT.stat().st_size / 1024:.1f} kB")


if __name__ == "__main__":
    main()

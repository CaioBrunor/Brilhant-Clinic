"""
Gera os arquivos de marca derivados da logo fornecida pela clínica.

Origem:  assets-source/logo/image.png (logo dourada sobre fundo creme, como a
         clínica enviou; fica fora de public/ para não ser publicada no site)
Saídas:  src/assets/brand/emblem.webp       emblema com fundo transparente (cabeçalho)
         public/icons/icon-192.png          ícones da PWA
         public/icons/icon-512.png
         public/icons/icon-maskable-512.png
         public/icons/apple-touch-icon.png
         public/icons/favicon-32.png        ícone da aba: emblema com fundo transparente
         public/icons/favicon-48.png

Uso, a partir da pasta frontend/:
    python scripts/generate-brand-assets.py

Requer Python 3 com Pillow e numpy. Só precisa ser executado de novo se a
clínica fornecer outra versão da logo.
"""

from pathlib import Path

import numpy as np
from PIL import Image

FRONTEND = Path(__file__).resolve().parent.parent
SOURCE = FRONTEND / "assets-source" / "logo" / "image.png"
EMBLEM_OUTPUT = FRONTEND / "src" / "assets" / "brand" / "emblem.webp"
ICONS_DIR = FRONTEND / "public" / "icons"

# Diferença mínima (soma dos canais) para um pixel contar como parte da logo.
INK_THRESHOLD = 40
# Diferença a partir da qual o pixel é considerado dourado "cheio".
SOLID_THRESHOLD = 200
EMBLEM_MARGIN = 6
# Nos ícones da aba (16-48 px) o contorno oval fica com menos de 1 px e quase some. Elevar a
# opacidade a esta potência reforça só os traços finos; o que já é opaco não muda.
FAVICON_ALPHA_BOOST = 0.55
# Fundo dos ícones da PWA: o espresso do cabeçalho do site (theme_color do manifesto), para o
# emblema aparecer como na barra do site. Pedido do usuário em 2026-11-28; antes era o creme da logo.
ICON_BACKGROUND = (0x1A, 0x12, 0x0B)


def find_emblem_box(pixels, background):
    """A logo é empilhada: emblema, nome e "CLINIC". O emblema é a 1ª faixa."""
    ink = np.abs(pixels - background).sum(axis=2) > INK_THRESHOLD
    rows_with_ink = ink.any(axis=1)

    top = int(np.argmax(rows_with_ink))
    bottom = top
    while bottom + 1 < len(rows_with_ink) and rows_with_ink[bottom + 1]:
        bottom += 1

    columns = np.where(ink[top : bottom + 1].any(axis=0))[0]
    return int(columns.min()), top, int(columns.max()) + 1, bottom + 1


def fit_gold(pixels, solid):
    """Ajusta o degradê dourado (plano por canal) a partir dos pixels cheios."""
    ys, xs = np.nonzero(solid)
    design = np.column_stack([np.ones_like(xs), xs, ys]).astype(float)
    coefficients, *_ = np.linalg.lstsq(design, pixels[solid], rcond=None)

    height, width = solid.shape
    grid_y, grid_x = np.mgrid[0:height, 0:width]
    full = np.column_stack([np.ones(height * width), grid_x.ravel(), grid_y.ravel()])
    return (full @ coefficients).reshape(height, width, 3)


def extract_emblem(source):
    """Recorta o emblema e troca o fundo creme por transparência."""
    pixels = np.asarray(source.convert("RGB")).astype(float)
    background = pixels[2, 2]

    left, top, right, bottom = find_emblem_box(pixels, background)
    left, top = left - EMBLEM_MARGIN, top - EMBLEM_MARGIN
    right, bottom = right + EMBLEM_MARGIN, bottom + EMBLEM_MARGIN
    crop = pixels[top:bottom, left:right]

    solid = np.abs(crop - background).sum(axis=2) > SOLID_THRESHOLD
    gold = fit_gold(crop, solid)

    # Cada pixel é uma mistura de dourado e fundo: alpha = fração de dourado.
    gold_offset = gold - background
    alpha = ((crop - background) * gold_offset).sum(axis=2) / (gold_offset**2).sum(axis=2)
    alpha = np.clip(alpha, 0.0, 1.0)

    # Pixels cheios mantêm a cor original; as bordas usam o dourado ajustado,
    # o que evita um contorno claro quando o emblema fica sobre fundo escuro.
    color = np.where((alpha > 0.98)[..., None], crop, gold)
    rgba = np.dstack([np.clip(color, 0, 255), alpha * 255]).round().astype(np.uint8)

    return Image.fromarray(rgba, "RGBA"), tuple(int(v) for v in background)


def make_favicon(emblem, size):
    """
    Ícone da aba: o emblema inteiro, sem fundo, como no cabeçalho (pedido do usuário em
    2026-11-18). Ocupa toda a altura do quadrado; os traços finos são reforçados.
    """
    alpha = np.asarray(emblem)[..., 3]
    ys, xs = np.nonzero(alpha > 8)
    trimmed = emblem.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))

    width = round(trimmed.width * size / trimmed.height)
    scaled = np.asarray(trimmed.resize((width, size), Image.Resampling.LANCZOS)).astype(float)
    scaled[..., 3] = 255 * (scaled[..., 3] / 255) ** FAVICON_ALPHA_BOOST
    scaled = Image.fromarray(scaled.round().clip(0, 255).astype(np.uint8), "RGBA")

    icon = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    icon.alpha_composite(scaled, ((size - width) // 2, 0))
    return icon


def make_icon(artwork, background, size, height_ratio):
    """Ícone quadrado da PWA: arte centralizada sobre a cor de fundo escolhida."""
    target_height = round(size * height_ratio)
    target_width = round(artwork.width * target_height / artwork.height)
    scaled = artwork.resize((target_width, target_height), Image.Resampling.LANCZOS)

    icon = Image.new("RGBA", (size, size), background + (255,))
    icon.alpha_composite(scaled, ((size - target_width) // 2, (size - target_height) // 2))
    return icon


def main():
    emblem, background = extract_emblem(Image.open(SOURCE))

    EMBLEM_OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    ICONS_DIR.mkdir(parents=True, exist_ok=True)

    emblem.save(EMBLEM_OUTPUT, quality=92, method=6)

    icons = {
        "icon-192.png": make_icon(emblem, ICON_BACKGROUND, 192, 0.74),
        "icon-512.png": make_icon(emblem, ICON_BACKGROUND, 512, 0.74),
        # Maskable: o sistema recorta o ícone; o emblema fica na área segura.
        "icon-maskable-512.png": make_icon(emblem, ICON_BACKGROUND, 512, 0.56),
        "apple-touch-icon.png": make_icon(emblem, ICON_BACKGROUND, 180, 0.74),
        "favicon-32.png": make_favicon(emblem, 32),
        "favicon-48.png": make_favicon(emblem, 48),
    }
    for name, icon in icons.items():
        icon.save(ICONS_DIR / name, optimize=True)

    print(f"Emblema: {EMBLEM_OUTPUT.relative_to(FRONTEND)} ({emblem.width}x{emblem.height})")
    print(f"Ícones:  {', '.join(icons)}")
    print(f"Cor de fundo da logo: #{background[0]:02x}{background[1]:02x}{background[2]:02x}")


if __name__ == "__main__":
    main()

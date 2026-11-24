"""
Gera a foto e o banner do card da profissional na tela Agendar (ProfessionalCard).

Origens, em assets-source/agendamento/ (fora do Git; da profissional, enviadas pelo usuário em
2026-11-24 com a autorização dela, segundo ele):
  - brunna-agendamento.jpg (1284 x 2230): retrato em pé.
  - banner-brunna.jpg (1320 x 767): a profissional na recepção, com o consultório ao fundo.
    O original traz EXIF; ele é descartado.
Saídas, em public/images/agendamento/, sem metadados:
  - brunna-foto-{160,320}.webp: recorte quadrado do retrato, centrado no rosto (cabeça, ombros
    e a gola do terno, sem as mãos), para o círculo de 3,5 rem do card.
  - brunna-banner-{720,1320}.webp: o banner inteiro, só reduzido (1320 é a largura original, sem
    ampliar). O recorte em faixa de 4:1 e 6:1 é feito no CSS (`object-position`).
Nenhum retoque de cor.

Uso, a partir da pasta frontend/:
    python -I scripts/generate-agendamento-photos.py

Requer Python 3 com Pillow.
"""

from pathlib import Path

from PIL import Image, ImageOps

FRONTEND = Path(__file__).resolve().parent.parent
SOURCE_DIR = FRONTEND / "assets-source" / "agendamento"
OUTPUT_DIR = FRONTEND / "public" / "images" / "agendamento"
WEBP_QUALITY = 84

PHOTO_SOURCE = SOURCE_DIR / "brunna-agendamento.jpg"
PHOTO_SIZES = (320, 160)
# Região quadrada do retrato original, em pixels: centro no rosto e lado que mostra a cabeça
# com folga, os ombros e a gola (sem as mãos).
PHOTO_CENTER = (650, 800)
PHOTO_SIDE = 760

BANNER_SOURCE = SOURCE_DIR / "banner-brunna.jpg"
BANNER_WIDTHS = (1320, 720)


def load(path):
    # Aplica a rotação do EXIF antes de descartar os metadados.
    return ImageOps.exif_transpose(Image.open(path)).convert("RGB")


def save_clean(image, name):
    # Cola os pixels numa imagem nova: nada do arquivo de origem (EXIF, perfil) vai junto.
    clean = Image.new("RGB", image.size)
    clean.paste(image)
    clean.save(OUTPUT_DIR / name, quality=WEBP_QUALITY, method=6)
    print(f"{name}: {image.width} x {image.height}")


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    photo = load(PHOTO_SOURCE)
    half = PHOTO_SIDE // 2
    left = PHOTO_CENTER[0] - half
    top = PHOTO_CENTER[1] - half
    square = photo.crop((left, top, left + PHOTO_SIDE, top + PHOTO_SIDE))
    for size in PHOTO_SIZES:
        save_clean(square.resize((size, size), Image.Resampling.LANCZOS), f"brunna-foto-{size}.webp")

    banner = load(BANNER_SOURCE)
    for width in BANNER_WIDTHS:
        if width > banner.width:
            raise SystemExit(f"{width} px é maior que o banner original ({banner.width} px)")
        height = round(banner.height * width / banner.width)
        resized = banner if width == banner.width else banner.resize((width, height), Image.Resampling.LANCZOS)
        save_clean(resized, f"brunna-banner-{width}.webp")


if __name__ == "__main__":
    main()

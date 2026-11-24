"""
Gera a foto do painel da página de criar conta (AuthShell com photo="full").

Origem: assets-source/login/brunna-register.jpg (2688 x 4032), a profissional, foto inteira,
        sem recorte. Enviada pelo usuário em 2026-11-20.
Saídas: public/images/login/brunna-register-{720,1200}.webp, a imagem inteira só reduzida
        (sem corte, sem ajuste de cor), gravada sem metadados.

Uso, a partir da pasta frontend/:
    python scripts/generate-register-photo.py

Requer Python 3 com Pillow.
"""

from pathlib import Path

from PIL import Image, ImageOps

FRONTEND = Path(__file__).resolve().parent.parent
SOURCE = FRONTEND / "assets-source" / "login" / "brunna-register.jpg"
OUTPUT_DIR = FRONTEND / "public" / "images" / "login"
WIDTHS = (1200, 720)
WEBP_QUALITY = 84


def main():
    # Aplica a rotação do EXIF antes de descartar os metadados.
    source = ImageOps.exif_transpose(Image.open(SOURCE)).convert("RGB")
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    for width in WIDTHS:
        height = round(source.height * width / source.width)
        image = source.resize((width, height), Image.Resampling.LANCZOS)
        clean = Image.new("RGB", image.size)
        clean.paste(image)
        clean.save(OUTPUT_DIR / f"brunna-register-{width}.webp", quality=WEBP_QUALITY, method=6)
        print(f"brunna-register-{width}.webp: {width} x {height}")


if __name__ == "__main__":
    main()

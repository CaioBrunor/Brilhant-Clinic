"""
Gera a foto do painel das páginas de entrar e criar conta (AuthShell).

Origem: assets-source/login/brunna-recorte.png, a profissional sentada, já recortada com a
        cadeira e com fundo transparente. Foto enviada pelo usuário em 2026-11-19, com a
        concordância dela. O recorte foi feito no Adobe (remover fundo, mais a seleção "a
        poltrona em que ela está sentada" unida à pessoa) e cortado na caixa do recorte; a
        cor e a pele não foram alteradas.
Saídas: public/images/login/brunna-{560,900}.webp, com transparência, gravadas sem metadados.

Uso, a partir da pasta frontend/:
    python scripts/generate-login-photo.py

Requer Python 3 com Pillow.
"""

from pathlib import Path

from PIL import Image

FRONTEND = Path(__file__).resolve().parent.parent
SOURCE = FRONTEND / "assets-source" / "login" / "brunna-recorte.png"
OUTPUT_DIR = FRONTEND / "public" / "images" / "login"
WIDTHS = (900, 560)
WEBP_QUALITY = 86


def main():
    source = Image.open(SOURCE).convert("RGBA")
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    for width in WIDTHS:
        height = round(source.height * width / source.width)
        image = source.resize((width, height), Image.Resampling.LANCZOS)
        clean = Image.new("RGBA", image.size)
        clean.paste(image)
        clean.save(OUTPUT_DIR / f"brunna-{width}.webp", quality=WEBP_QUALITY, method=6)
        print(f"brunna-{width}.webp: {width} x {height}")


if __name__ == "__main__":
    main()

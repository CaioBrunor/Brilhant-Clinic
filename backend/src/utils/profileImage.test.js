import { describe, expect, it } from "vitest";
import {
  WEBP_FLAGS,
  jpegExifSegment,
  jpegSegment,
  jpegXmpSegment,
  makeJpeg,
  makeWebp,
  webpChunk,
} from "../../test/images.js";
import { PROFILE_IMAGE_MAX_BYTES, PROFILE_IMAGE_SIZE, inspectProfileImage } from "./profileImage.js";

const JPEG = "image/jpeg";
const WEBP = "image/webp";
const ok = { ok: true };
const refused = (reason) => ({ ok: false, reason });

describe("inspectProfileImage: constantes", () => {
  it("a foto tem 256 x 256 e no maximo 100 KB", () => {
    expect(PROFILE_IMAGE_SIZE).toBe(256);
    expect(PROFILE_IMAGE_MAX_BYTES).toBe(102400);
  });
});

describe("inspectProfileImage: JPEG", () => {
  it("aceita um JPEG baseline de 256 x 256", () => {
    expect(inspectProfileImage(makeJpeg(), JPEG)).toEqual(ok);
  });

  it("aceita um JPEG progressivo (SOF2) de 256 x 256", () => {
    expect(inspectProfileImage(makeJpeg({ sof: 0xc2 }), JPEG)).toEqual(ok);
  });

  it.each([
    ["largura", { width: 255 }],
    ["altura", { height: 257 }],
    ["as duas, maiores", { width: 512, height: 512 }],
    ["retangular", { width: 256, height: 128 }],
  ])("recusa dimensao errada (%s)", (_name, size) => {
    expect(inspectProfileImage(makeJpeg(size), JPEG)).toEqual(refused("WRONG_SIZE"));
  });

  it("recusa JPEG com segmento APP1 Exif", () => {
    expect(inspectProfileImage(makeJpeg({ before: [jpegExifSegment()] }), JPEG)).toEqual(refused("HAS_METADATA"));
  });

  it("recusa JPEG com segmento APP1 XMP", () => {
    expect(inspectProfileImage(makeJpeg({ before: [jpegXmpSegment()] }), JPEG)).toEqual(refused("HAS_METADATA"));
  });

  it("recusa o Exif mesmo depois do quadro ou depois da varredura", () => {
    expect(inspectProfileImage(makeJpeg({ afterScan: [jpegExifSegment()] }), JPEG)).toEqual(refused("HAS_METADATA"));
  });

  it("recusa o segmento APP13 (IPTC/Photoshop)", () => {
    const iptc = jpegSegment(0xed, Buffer.from("Photoshop 3.0\0", "latin1"));
    expect(inspectProfileImage(makeJpeg({ before: [iptc] }), JPEG)).toEqual(refused("HAS_METADATA"));
  });

  it("aceita um perfil de cor (APP2), que nao guarda localizacao", () => {
    const icc = jpegSegment(0xe2, Buffer.from("ICC_PROFILE\0\x01\x01", "latin1"));
    expect(inspectProfileImage(makeJpeg({ before: [icc] }), JPEG)).toEqual(ok);
  });

  it("recusa JPEG truncado (sem o fim da imagem)", () => {
    const whole = makeJpeg();
    expect(inspectProfileImage(whole.subarray(0, whole.length - 2), JPEG)).toEqual(refused("BAD_FORMAT"));
  });

  it("recusa JPEG cortado antes do quadro", () => {
    expect(inspectProfileImage(makeJpeg().subarray(0, 30), JPEG)).toEqual(refused("BAD_FORMAT"));
  });

  it("recusa bytes depois do fim da imagem", () => {
    const extra = Buffer.concat([makeJpeg(), jpegExifSegment()]);
    expect(inspectProfileImage(extra, JPEG)).toEqual(refused("BAD_FORMAT"));
  });

  it("recusa JPEG sem quadro (so cabecalho e fim)", () => {
    expect(inspectProfileImage(Buffer.from([0xff, 0xd8, 0xff, 0xd9]), JPEG)).toEqual(refused("BAD_FORMAT"));
  });

  it("recusa segmento com tamanho maior que o arquivo", () => {
    const broken = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0xff, 0xff, 0x00, 0x00]);
    expect(inspectProfileImage(broken, JPEG)).toEqual(refused("BAD_FORMAT"));
  });
});

describe("inspectProfileImage: WebP", () => {
  it.each([["lossy"], ["lossless"], ["extended"]])("aceita WebP %s de 256 x 256", (kind) => {
    expect(inspectProfileImage(makeWebp({ kind }), WEBP)).toEqual(ok);
  });

  it("aceita VP8X com transparencia e perfil de cor", () => {
    const image = makeWebp({ kind: "extended", flags: WEBP_FLAGS.alpha | WEBP_FLAGS.icc });
    expect(inspectProfileImage(image, WEBP)).toEqual(ok);
  });

  it.each([
    ["VP8 (lossy), largura", { kind: "lossy", width: 200 }],
    ["VP8 (lossy), altura", { kind: "lossy", height: 300 }],
    ["VP8L (lossless)", { kind: "lossless", width: 256, height: 255 }],
    ["VP8X", { kind: "extended", width: 128, height: 128 }],
  ])("recusa dimensao errada: %s", (_name, options) => {
    expect(inspectProfileImage(makeWebp(options), WEBP)).toEqual(refused("WRONG_SIZE"));
  });

  it.each([
    ["EXIF", WEBP_FLAGS.exif],
    ["XMP", WEBP_FLAGS.xmp],
    ["animacao", WEBP_FLAGS.animation],
  ])("recusa VP8X com a flag de %s", (_name, flags) => {
    expect(inspectProfileImage(makeWebp({ kind: "extended", flags }), WEBP)).toEqual(refused("HAS_METADATA"));
  });

  it.each([["EXIF"], ["XMP "], ["ANIM"], ["ANMF"]])("recusa o chunk %s mesmo sem a flag", (fourcc) => {
    const image = makeWebp({ kind: "extended", extra: [webpChunk(fourcc, Buffer.from("dados"))] });
    expect(inspectProfileImage(image, WEBP)).toEqual(refused("HAS_METADATA"));
  });

  it("recusa chunk desconhecido", () => {
    const image = makeWebp({ kind: "extended", extra: [webpChunk("ZZZZ", Buffer.from("dados"))] });
    expect(inspectProfileImage(image, WEBP)).toEqual(refused("BAD_FORMAT"));
  });

  it("recusa WebP truncado", () => {
    const whole = makeWebp();
    expect(inspectProfileImage(whole.subarray(0, whole.length - 4), WEBP)).toEqual(refused("BAD_FORMAT"));
  });

  it("recusa bytes depois do fim do arquivo RIFF", () => {
    expect(inspectProfileImage(Buffer.concat([makeWebp(), Buffer.from("extra")]), WEBP)).toEqual(
      refused("BAD_FORMAT"),
    );
  });

  it("recusa RIFF que nao e WebP", () => {
    const wave = makeWebp();
    wave.write("WAVE", 8, "latin1");
    expect(inspectProfileImage(wave, WEBP)).toEqual(refused("BAD_FORMAT"));
  });

  it("recusa WebP sem chunk de imagem", () => {
    const image = Buffer.from(makeWebp({ kind: "extended" }));
    // Troca o chunk VP8 por um ICCP: sobra so o cabecalho estendido.
    const onlyHeader = image.subarray(0, 12 + 8 + 10);
    onlyHeader.writeUInt32LE(onlyHeader.length - 8, 4);
    expect(inspectProfileImage(onlyHeader, WEBP)).toEqual(refused("BAD_FORMAT"));
  });
});

describe("inspectProfileImage: assinatura e tipo", () => {
  it("recusa JPEG declarado como WebP", () => {
    expect(inspectProfileImage(makeJpeg(), WEBP)).toEqual(refused("BAD_FORMAT"));
  });

  it("recusa WebP declarado como JPEG", () => {
    expect(inspectProfileImage(makeWebp(), JPEG)).toEqual(refused("BAD_FORMAT"));
  });

  it("recusa PNG, GIF e texto, mesmo com o tipo certo", () => {
    const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
    expect(inspectProfileImage(png, JPEG)).toEqual(refused("BAD_FORMAT"));
    expect(inspectProfileImage(png, WEBP)).toEqual(refused("BAD_FORMAT"));
    expect(inspectProfileImage(Buffer.from("GIF89a"), JPEG)).toEqual(refused("BAD_FORMAT"));
    expect(inspectProfileImage(Buffer.from("<script>alert(1)</script>"), WEBP)).toEqual(refused("BAD_FORMAT"));
  });

  it("recusa vazio, curto demais e tipo nao permitido", () => {
    expect(inspectProfileImage(Buffer.alloc(0), JPEG)).toEqual(refused("BAD_FORMAT"));
    expect(inspectProfileImage(Buffer.from([0xff]), JPEG)).toEqual(refused("BAD_FORMAT"));
    expect(inspectProfileImage(Buffer.from("RIFF"), WEBP)).toEqual(refused("BAD_FORMAT"));
    expect(inspectProfileImage(makeJpeg(), "image/png")).toEqual(refused("BAD_FORMAT"));
    expect(inspectProfileImage(undefined, JPEG)).toEqual(refused("BAD_FORMAT"));
  });
});

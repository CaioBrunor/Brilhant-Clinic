// Validacao do binario da foto de perfil da equipe. O navegador ja corta, reduz para 256 x 256 e
// recodifica (o que tira os metadados), mas o backend nao confia no cliente: le o proprio arquivo
// e confere assinatura, dimensoes e a ausencia de metadados. Funcoes puras, sem biblioteca de
// imagem (sem dependencia nova). Le so os cabecalhos: nao decodifica os pixels.
//
// A foto e servida com Content-Type fixo, nosniff e CSP sandbox, so a quem tem permissao, e so
// aparece numa tag <img>; a decodificacao dos pixels e do navegador.

export const PROFILE_IMAGE_SIZE = 256;
export const PROFILE_IMAGE_MAX_BYTES = 100 * 1024;
export const PROFILE_IMAGE_TYPES = Object.freeze(["image/webp", "image/jpeg"]);

const OK = Object.freeze({ ok: true });
const BAD_FORMAT = Object.freeze({ ok: false, reason: "BAD_FORMAT" });
const WRONG_SIZE = Object.freeze({ ok: false, reason: "WRONG_SIZE" });
const HAS_METADATA = Object.freeze({ ok: false, reason: "HAS_METADATA" });

const hasExpectedSize = (width, height) => width === PROFILE_IMAGE_SIZE && height === PROFILE_IMAGE_SIZE;

// ---- JPEG ----

// Quadros aceitos: SOF0 (baseline) e SOF2 (progressivo).
const JPEG_FRAME_MARKERS = new Set([0xc0, 0xc2]);
// APP1 guarda Exif (GPS e dados da camera) e XMP; APP13 guarda IPTC/Photoshop. Recusados por
// completo, sem olhar o conteudo: um JPEG gerado por canvas nao traz nenhum dos dois.
const JPEG_METADATA_MARKERS = new Set([0xe1, 0xed]);
const JPEG_SOS = 0xda;
const JPEG_EOI = 0xd9;

function inspectJpeg(buffer) {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) return BAD_FORMAT;

  let dimensions = null;
  let inScan = false;
  let pos = 2;

  while (pos < buffer.length) {
    if (buffer[pos] !== 0xff) {
      // Dentro da varredura ha bytes de imagem entre os marcadores; fora dela, e arquivo corrompido.
      if (inScan) {
        pos += 1;
        continue;
      }
      return BAD_FORMAT;
    }
    if (pos + 1 >= buffer.length) return BAD_FORMAT;
    const marker = buffer[pos + 1];

    if (marker === 0xff) {
      pos += 1; // byte de enchimento antes do marcador
      continue;
    }
    if (marker === 0x00) {
      if (!inScan) return BAD_FORMAT;
      pos += 2; // 0xFF "recheado" nos dados da varredura
      continue;
    }
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
      pos += 2; // marcadores sem corpo (reinicio)
      continue;
    }
    if (marker === JPEG_EOI) {
      // O fim da imagem e o ultimo byte do arquivo: nada escondido depois dele.
      if (pos + 2 !== buffer.length || dimensions === null) return BAD_FORMAT;
      return hasExpectedSize(dimensions.width, dimensions.height) ? OK : WRONG_SIZE;
    }
    if (marker === 0xd8) return BAD_FORMAT;

    if (pos + 4 > buffer.length) return BAD_FORMAT;
    const length = buffer.readUInt16BE(pos + 2);
    const end = pos + 2 + length;
    if (length < 2 || end > buffer.length) return BAD_FORMAT;

    if (JPEG_METADATA_MARKERS.has(marker)) return HAS_METADATA;
    if (JPEG_FRAME_MARKERS.has(marker)) {
      if (dimensions !== null || length < 8 || buffer[pos + 4] !== 8) return BAD_FORMAT;
      dimensions = { height: buffer.readUInt16BE(pos + 5), width: buffer.readUInt16BE(pos + 7) };
    } else if (marker >= 0xc1 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return BAD_FORMAT; // outros tipos de quadro (aritmetico, hierarquico, sem perdas)
    }

    inScan = marker === JPEG_SOS;
    pos = end;
  }
  return BAD_FORMAT; // acabou sem o marcador de fim: truncado
}

// ---- WebP ----

// Chunks que carregam metadado ou animacao: recusados com ou sem a flag no VP8X.
const WEBP_METADATA_CHUNKS = new Set(["EXIF", "XMP ", "ANIM", "ANMF"]);
const WEBP_IMAGE_CHUNKS = new Set(["VP8 ", "VP8L"]);
// Permitidos alem dos de imagem: o cabecalho estendido, o perfil de cor e o canal alfa.
const WEBP_OTHER_CHUNKS = new Set(["VP8X", "ICCP", "ALPH"]);
// Flags do VP8X: 0x20 ICC, 0x10 alfa, 0x08 EXIF, 0x04 XMP, 0x02 animacao.
const VP8X_METADATA_FLAGS = 0x08 | 0x04 | 0x02;

const ascii = (buffer, start, end) => buffer.toString("latin1", start, end);

// Dimensoes do quadro de um chunk de imagem, ou null se o cabecalho nao e valido.
function webpImageSize(fourcc, payload) {
  if (fourcc === "VP8 ") {
    const isKeyFrame = payload.length >= 10 && (payload[0] & 0x01) === 0;
    const hasStartCode = isKeyFrame && payload[3] === 0x9d && payload[4] === 0x01 && payload[5] === 0x2a;
    if (!hasStartCode) return null;
    return { width: payload.readUInt16LE(6) & 0x3fff, height: payload.readUInt16LE(8) & 0x3fff };
  }
  // VP8L: assinatura 0x2F e depois largura-1 e altura-1, 14 bits cada.
  if (payload.length < 5 || payload[0] !== 0x2f) return null;
  const bits = payload.readUInt32LE(1);
  return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
}

function inspectWebp(buffer) {
  if (buffer.length < 20 || ascii(buffer, 0, 4) !== "RIFF" || ascii(buffer, 8, 12) !== "WEBP") return BAD_FORMAT;
  // O tamanho do RIFF cobre o arquivo todo: menor = truncado; maior = bytes escondidos no fim.
  if (buffer.readUInt32LE(4) + 8 !== buffer.length) return BAD_FORMAT;

  let canvas = null;
  let image = null;
  let pos = 12;

  while (pos < buffer.length) {
    if (pos + 8 > buffer.length) return BAD_FORMAT;
    const fourcc = ascii(buffer, pos, pos + 4);
    const size = buffer.readUInt32LE(pos + 4);
    const start = pos + 8;
    const end = start + size;
    const next = end + (size & 1); // o chunk e preenchido ate um tamanho par
    if (next > buffer.length) return BAD_FORMAT;

    if (WEBP_METADATA_CHUNKS.has(fourcc)) return HAS_METADATA;
    const isImage = WEBP_IMAGE_CHUNKS.has(fourcc);
    if (!isImage && !WEBP_OTHER_CHUNKS.has(fourcc)) return BAD_FORMAT;
    // O primeiro chunk e sempre o cabecalho estendido ou a propria imagem.
    if (pos === 12 && fourcc !== "VP8X" && !isImage) return BAD_FORMAT;

    const payload = buffer.subarray(start, end);
    if (fourcc === "VP8X") {
      if (pos !== 12 || size < 10) return BAD_FORMAT;
      if (payload[0] & VP8X_METADATA_FLAGS) return HAS_METADATA;
      canvas = { width: payload.readUIntLE(4, 3) + 1, height: payload.readUIntLE(7, 3) + 1 };
    } else if (isImage) {
      if (image !== null) return BAD_FORMAT;
      image = webpImageSize(fourcc, payload);
      if (image === null) return BAD_FORMAT;
    }
    pos = next;
  }

  if (image === null) return BAD_FORMAT;
  if (!hasExpectedSize(image.width, image.height)) return WRONG_SIZE;
  if (canvas !== null && !hasExpectedSize(canvas.width, canvas.height)) return WRONG_SIZE;
  return OK;
}

// ---- Entrada ----

// Confere o binario contra o tipo declarado. Devolve { ok: true } ou { ok: false, reason }:
//   BAD_FORMAT   assinatura diferente do tipo, arquivo truncado, corrompido ou nao suportado;
//   WRONG_SIZE   dimensoes diferentes de 256 x 256;
//   HAS_METADATA Exif, XMP, IPTC ou animacao.
// O limite de bytes (PROFILE_IMAGE_MAX_BYTES) e do leitor do corpo, na rota.
export function inspectProfileImage(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || !PROFILE_IMAGE_TYPES.includes(mimeType)) return BAD_FORMAT;
  return mimeType === "image/jpeg" ? inspectJpeg(buffer) : inspectWebp(buffer);
}

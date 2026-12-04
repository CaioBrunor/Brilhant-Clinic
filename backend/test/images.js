// Binarios minimos de imagem para os testes da foto de perfil. Trazem so o cabecalho que o
// validador le (assinatura, dimensoes, segmentos e chunks); nao sao imagens decodificaveis.

// ---- JPEG ----

export function jpegSegment(marker, payload = Buffer.alloc(0)) {
  const header = Buffer.from([0xff, marker, 0, 0]);
  header.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([header, payload]);
}

export const jpegExifSegment = () =>
  jpegSegment(0xe1, Buffer.concat([Buffer.from("Exif\0\0", "latin1"), Buffer.from("II*\0 GPS", "latin1")]));
export const jpegXmpSegment = () =>
  jpegSegment(0xe1, Buffer.from("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>", "latin1"));

// `sof`: 0xC0 (baseline) ou 0xC2 (progressivo). `before`/`afterScan`: segmentos extras antes do
// quadro e depois da varredura (para testar metadados em qualquer posicao).
export function makeJpeg({ width = 256, height = 256, sof = 0xc0, before = [], afterScan = [] } = {}) {
  const frame = Buffer.alloc(9);
  frame[0] = 8; // precisao
  frame.writeUInt16BE(height, 1);
  frame.writeUInt16BE(width, 3);
  frame[5] = 1; // um componente
  frame.set([0x01, 0x11, 0x00], 6);
  const jfif = jpegSegment(0xe0, Buffer.from("JFIF\0\x01\x01\x00\x00\x01\x00\x01\x00\x00", "latin1"));
  const scanHeader = jpegSegment(0xda, Buffer.from([0x01, 0x01, 0x00, 0x00, 0x3f, 0x00]));
  // Dados da varredura com um byte "recheado" (FF 00) e um marcador de reinicio (FF D0).
  const scanData = Buffer.from([0x12, 0x34, 0xff, 0x00, 0x56, 0xff, 0xd0, 0x78]);
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    jfif,
    ...before,
    jpegSegment(sof, frame),
    scanHeader,
    scanData,
    ...afterScan,
    Buffer.from([0xff, 0xd9]),
  ]);
}

// ---- WebP ----

export function webpChunk(fourcc, payload) {
  const header = Buffer.alloc(8);
  header.write(fourcc, 0, "latin1");
  header.writeUInt32LE(payload.length, 4);
  const pad = payload.length % 2 === 1 ? Buffer.alloc(1) : Buffer.alloc(0);
  return Buffer.concat([header, payload, pad]);
}

export function webpFile(chunks) {
  const body = Buffer.concat([Buffer.from("WEBP", "latin1"), ...chunks]);
  const header = Buffer.alloc(8);
  header.write("RIFF", 0, "latin1");
  header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}

export function lossyPayload(width, height) {
  const payload = Buffer.alloc(16);
  payload.set([0x50, 0x02, 0x00, 0x9d, 0x01, 0x2a], 0); // quadro-chave e codigo de inicio
  payload.writeUInt16LE(width, 6);
  payload.writeUInt16LE(height, 8);
  return payload;
}

export function losslessPayload(width, height) {
  const payload = Buffer.alloc(11);
  payload[0] = 0x2f;
  payload.writeUInt32LE(((width - 1) | ((height - 1) << 14)) >>> 0, 1);
  return payload;
}

export function extendedPayload(width, height, flags = 0) {
  const payload = Buffer.alloc(10);
  payload[0] = flags;
  payload.writeUIntLE(width - 1, 4, 3);
  payload.writeUIntLE(height - 1, 7, 3);
  return payload;
}

export const WEBP_FLAGS = { icc: 0x20, alpha: 0x10, exif: 0x08, xmp: 0x04, animation: 0x02 };

// `kind`: "lossy" (VP8), "lossless" (VP8L) ou "extended" (VP8X + VP8). `flags` so vale no extended.
export function makeWebp({ width = 256, height = 256, kind = "lossy", flags = 0, extra = [] } = {}) {
  if (kind === "lossless") return webpFile([webpChunk("VP8L", losslessPayload(width, height))]);
  if (kind === "extended") {
    return webpFile([
      webpChunk("VP8X", extendedPayload(width, height, flags)),
      ...extra,
      webpChunk("VP8 ", lossyPayload(width, height)),
    ]);
  }
  return webpFile([webpChunk("VP8 ", lossyPayload(width, height))]);
}

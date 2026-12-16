// Catalogo FIXO das regioes do rosto (docs/painel-administrativo.md, 17.4). As chaves nunca sao
// renomeadas nem removidas: ficam gravadas nas consultas. Os nomes saem da API; o desenho do site
// conhece so as chaves. A consulta e sempre por Map: um objeto comum deixaria "constructor" e
// "__proto__" passarem por chave valida.
export const FACE_REGIONS = Object.freeze(
  [
    ["testa", "Testa"],
    ["glabela", "Entre as sobrancelhas"],
    ["pes-de-galinha", "Pés de galinha"],
    ["olheiras", "Olheiras"],
    ["nariz", "Nariz"],
    ["macas-do-rosto", "Maçãs do rosto"],
    ["bigode-chines", "Bigode chinês"],
    ["boca", "Boca e lábios"],
    ["queixo", "Queixo"],
    ["mandibula", "Mandíbula"],
    ["pescoco", "Pescoço"],
  ].map(([key, label]) => Object.freeze({ key, label })),
);

export const FACE_REGION_KEYS = Object.freeze(FACE_REGIONS.map((region) => region.key));

const LABELS = new Map(FACE_REGIONS.map((region) => [region.key, region.label]));
const ORDER = new Map(FACE_REGIONS.map((region, index) => [region.key, index]));

export const isFaceRegionKey = (key) => typeof key === "string" && LABELS.has(key);

export const faceRegionLabel = (key) => (isFaceRegionKey(key) ? LABELS.get(key) : null);

// Posicao da chave no catalogo (para ordenar); chave desconhecida vai para o fim.
export const faceRegionOrder = (key) => (isFaceRegionKey(key) ? ORDER.get(key) : FACE_REGIONS.length);

// Linhas do banco ({ regionKey }) -> [{ key, label }] na ordem do catalogo. Chave que nao esta no
// catalogo (dado antigo ou adulterado) e ignorada. Nunca leva preco: serve a agenda e ao paciente.
export function toRegionViews(rows) {
  return (rows ?? [])
    .filter((row) => isFaceRegionKey(row.regionKey))
    .sort((a, b) => faceRegionOrder(a.regionKey) - faceRegionOrder(b.regionKey))
    .map((row) => ({ key: row.regionKey, label: LABELS.get(row.regionKey) }));
}

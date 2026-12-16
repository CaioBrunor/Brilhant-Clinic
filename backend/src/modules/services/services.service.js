import { faceRegionLabel, faceRegionOrder, isFaceRegionKey } from "../faceRegions/faceRegions.catalog.js";
import * as repository from "./services.repository.js";

// Regioes ligadas do procedimento, na ordem do catalogo, com nome e preco (nulo = a confirmar com a
// clinica). Chave fora do catalogo, vinda do banco, e ignorada. [] = procedimento sem rosto.
const toPublicRegions = (rows) =>
  rows
    .filter((row) => isFaceRegionKey(row.regionKey))
    .sort((a, b) => faceRegionOrder(a.regionKey) - faceRegionOrder(b.regionKey))
    .map((row) => ({
      key: row.regionKey,
      label: faceRegionLabel(row.regionKey),
      priceCents: row.priceCents,
    }));

export async function listServices() {
  const rows = await repository.listActiveServices();
  return rows.map(({ faceRegions, ...service }) => ({ ...service, faceRegions: toPublicRegions(faceRegions) }));
}

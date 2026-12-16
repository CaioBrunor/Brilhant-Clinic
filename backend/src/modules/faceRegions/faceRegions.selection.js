import { AppError } from "../../utils/errors.js";
import { validationError } from "../../utils/validate.js";
import { faceRegionOrder, isFaceRegionKey } from "./faceRegions.catalog.js";

export const FACE_REGIONS_CHANGED_MESSAGE =
  "As regiões ou os preços deste procedimento mudaram. Escolha as regiões de novo.";

const changed = () => new AppError(409, "FACE_REGIONS_CHANGED", FACE_REGIONS_CHANGED_MESSAGE);

// Confere a escolha de regioes contra o que esta LIGADO agora para o procedimento e copia o preco
// de cada regiao (T9). Puro: quem chama le `enabled` do banco DENTRO da transacao de reserva, depois
// das travas. O cliente nunca manda preco; `displayedTotalCents` (so no pedido do site) e so o total que o site
// mostrou: se o do servidor for outro, 409 e o site recarrega os procedimentos.
//
// - enabled: [{ regionKey, priceCents }] ligadas para o procedimento (chave fora do catalogo, vinda
//   do banco, e ignorada);
// - keys: chaves escolhidas; deferred: "prefiro decidir na consulta";
// - requireChoice: pedido do site com regioes ligadas exige regioes OU "decidir"; a consulta por
//   fora aceita nenhuma ("vazio e vazio").
// Devolve { rows: [{ regionKey, priceCents }], deferred }, na ordem do catalogo.
export function resolveFaceRegionSelection({
  enabled,
  keys = [],
  deferred = false,
  displayedTotalCents,
  requireChoice,
}) {
  if (new Set(keys).size !== keys.length) {
    throw validationError("faceRegions", "Região repetida.");
  }

  const available = new Map(
    enabled.filter((row) => isFaceRegionKey(row.regionKey)).map((row) => [row.regionKey, row.priceCents]),
  );

  if (available.size === 0) {
    // Procedimento sem regioes ligadas (ou que deixou de ter): nao ha o que escolher.
    if (keys.length > 0 || deferred) throw changed();
    return { rows: [], deferred: false };
  }

  if (deferred) {
    if (keys.length > 0) throw changed();
    return { rows: [], deferred: true };
  }

  if (keys.length === 0) {
    if (requireChoice) throw changed();
    return { rows: [], deferred: false };
  }

  if (!keys.every((key) => available.has(key))) throw changed();

  const rows = [...keys]
    .sort((a, b) => faceRegionOrder(a) - faceRegionOrder(b))
    .map((regionKey) => ({ regionKey, priceCents: available.get(regionKey) }));

  // Total das que tem preco; nulo e 0 querem dizer o mesmo: nenhuma tinha preco.
  const total = rows.reduce((sum, row) => sum + (row.priceCents ?? 0), 0);
  if (displayedTotalCents !== undefined && (displayedTotalCents ?? 0) !== total) throw changed();

  return { rows, deferred: false };
}

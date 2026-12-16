import { faceRegionLabel, faceRegionOrder } from "../faceRegions/faceRegions.catalog.js";
import { MAX_AMOUNT_CENTS } from "./finance.policy.js";

// Valor sugerido da consulta (docs/painel-administrativo.md, 17.4). Funcao pura.
//  - soma dos precos COPIADOS no pedido das regioes que tinham preco (a copia, nao o preco de hoje);
//  - sem nenhuma regiao com preco: o preco atual do procedimento (nulo quando ha regioes ligadas);
//  - senao: nulo.
// A soma acima do teto do `PUT /income` (R$ 1 milhao) vira nulo: o dialogo nunca vem preenchido com
// um valor que a API recusa (a lista de regioes continua na resposta).
// `regions` = linhas de appointment_face_regions ({ regionKey, priceCents }). Chave fora do catalogo
// (dado adulterado) e ignorada. A resposta traz cada regiao com o preco copiado e quantas ficaram
// sem preco (o bloco "Regioes escolhidas" e a "Soma" do dialogo de valor).
export function buildSuggestion({ regions, servicePriceCents }) {
  const views = regions
    .filter((region) => faceRegionLabel(region.regionKey) !== null)
    .sort((a, b) => faceRegionOrder(a.regionKey) - faceRegionOrder(b.regionKey))
    .map((region) => ({
      key: region.regionKey,
      label: faceRegionLabel(region.regionKey),
      priceCents: region.priceCents ?? null,
    }));
  const priced = views.filter((region) => region.priceCents !== null);
  const regionsWithoutPrice = views.length - priced.length;

  if (priced.length > 0) {
    const amount = priced.reduce((sum, region) => sum + region.priceCents, 0);
    return { suggestedAmountCents: amount <= MAX_AMOUNT_CENTS ? amount : null, suggestion: { source: "REGIONS", regions: views, regionsWithoutPrice } };
  }
  if (servicePriceCents !== null && servicePriceCents !== undefined) {
    return {
      suggestedAmountCents: servicePriceCents,
      suggestion: { source: "SERVICE", regions: views, regionsWithoutPrice },
    };
  }
  return { suggestedAmountCents: null, suggestion: { source: null, regions: views, regionsWithoutPrice } };
}

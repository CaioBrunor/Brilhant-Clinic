import { toStockAlert } from "./stock.dto.js";
import { MAX_QUANTITY } from "./stock.policy.js";
import * as repository from "./stock.repository.js";

// Consumo automatico do estoque (docs/painel-administrativo.md, 18.3). Chamado DENTRO da transacao
// de quem conclui a consulta (compareceu e valor recebido) e de quem a reabre. A consulta ja esta
// travada por quem chama; aqui os produtos sao travados em ordem crescente de id (sem ciclo).

// Desconta os usos do procedimento da consulta. So produtos ATIVOS e com quantidade conferida
// (`quantityKnown`): produto vindo do estoque antigo e pulado, sem movimento nem aviso, para nao
// gerar um "acabou" falso. Estoque insuficiente NAO trava a conclusao: a quantidade para em 0 e o que
// faltou fica no movimento. A chave unica (consulta, produto) e o `UPDATE` condicional do estado de
// quem chama garantem um consumo por consulta.
// Devolve { stockAlerts, stockItems, stockShortfall }.
//
// Os usos sao lidos ANTES de travar cada produto: se alguem editar os usos ao mesmo tempo, esta
// consulta pode usar o `perAppointment` antigo. Aceito: a edicao vale para as proximas consultas e o
// consumo desta fica registrado no movimento.
export async function consumeForAppointment(tx, { appointmentId, serviceId, staffId, now }) {
  const usages = await repository.findUsagesToConsume(tx, serviceId);
  const alerts = [];
  let consumedItems = 0;
  let anyShortfall = false;

  for (const usage of usages) {
    if (!(await repository.lockItem(tx, usage.stockItemId))) continue;
    // Relido depois da trava: o produto pode ter sido removido ou corrigido no meio.
    const item = await repository.readItemState(tx, usage.stockItemId);
    if (!item.active || !item.quantityKnown) continue;

    const used = Math.min(item.quantity, usage.perAppointment);
    const shortfall = usage.perAppointment - used;
    const balanceAfter = item.quantity - used;
    if (used > 0 && !(await repository.addQuantity(tx, item.id, -used))) {
      throw new Error("Estoque alterado durante o consumo.");
    }
    await repository.createMovement(tx, {
      stockItemId: item.id,
      kind: "CONSUMPTION",
      occurredAt: now,
      createdByStaffId: staffId,
      quantityDelta: -used,
      balanceAfter,
      shortfall: shortfall > 0 ? shortfall : null,
      appointmentId,
      serviceId,
    });

    consumedItems += 1;
    if (shortfall > 0) anyShortfall = true;
    if (balanceAfter === 0) alerts.push(toStockAlert({ itemId: item.id, name: item.name, unit: item.unit, shortfall }));
  }

  return { stockAlerts: alerts, stockItems: consumedItems, stockShortfall: anyShortfall };
}

// Reabrir uma consulta concluida: soma de volta EXATAMENTE o que cada consumo tirou (mesmo que
// tenha havido reposicao no meio) e apaga esses movimentos. Produto removido depois recebe a
// devolucao assim mesmo. Consulta que nao consumiu nada (ou veio de falta): nada a devolver.
// A quantidade nunca passa de 99.999: se uma reposicao grande no meio faria passar, a devolucao e
// cortada no teto e `clipped` avisa (vai para a auditoria; os movimentos apagados nao guardam isso).
// Devolve { returned: quantos produtos receberam de volta, clipped }.
export async function returnConsumptionOf(tx, appointmentId) {
  const consumptions = await repository.findConsumptionsOf(tx, appointmentId);
  let clipped = false;
  for (const consumption of consumptions) {
    if (!(await repository.lockItem(tx, consumption.stockItemId))) continue;
    const used = -consumption.quantityDelta;
    if (used <= 0) continue;
    const { quantity } = await repository.readItemState(tx, consumption.stockItemId);
    const giveBack = Math.min(used, MAX_QUANTITY - quantity);
    if (giveBack < used) clipped = true;
    if (giveBack > 0) await repository.addQuantity(tx, consumption.stockItemId, giveBack);
  }
  await repository.deleteMovements(tx, consumptions.map((consumption) => consumption.id));
  return { returned: consumptions.length, clipped };
}

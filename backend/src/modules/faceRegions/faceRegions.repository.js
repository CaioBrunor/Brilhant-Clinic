// Regioes do rosto ligadas a um procedimento, lidas pelo cliente da transacao de quem chama (a
// reserva do site e a consulta por fora leem DENTRO da transacao, depois das travas). Aqui o preco
// aparece: so quem copia o preco para o pedido usa esta funcao.
export const findEnabledRegions = (db, serviceId) =>
  db.serviceFaceRegion.findMany({ where: { serviceId }, select: { regionKey: true, priceCents: true } });

// So os nomes (chaves) das regioes da consulta: NUNCA appointment_face_regions.price_cents. Entra no
// select da agenda e do paciente.
export const appointmentRegionsSelect = { select: { regionKey: true } };

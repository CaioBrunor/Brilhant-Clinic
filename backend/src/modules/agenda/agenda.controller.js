import { sendData } from "../../utils/response.js";
import * as service from "./agenda.service.js";
import {
  parseEmptyBody,
  parseIdParam,
  parseListQuery,
  parseOffsiteInput,
  parsePendingQuery,
} from "./agenda.validator.js";

// O controller le a requisicao, valida a entrada e monta a resposta; a regra fica no service.
// `now` e injetado por createApp (relogio falso nos testes). A pessoa vem do req.staff (sessao),
// nunca do corpo.
export function createAgendaController({ now }) {
  return {
    async list(req, res) {
      const { from, to, status } = parseListQuery(req.query);
      sendData(res, await service.listAppointments({ staff: req.staff, from, to, statuses: status, now: now() }));
    },

    async detail(req, res) {
      const appointment = await service.getAppointment({
        staff: req.staff,
        id: parseIdParam(req.params),
        now: now(),
      });
      sendData(res, { appointment });
    },

    async pending(req, res) {
      const { cursor } = parsePendingQuery(req.query);
      sendData(res, await service.listPending({ staff: req.staff, cursor, now: now() }));
    },

    async pendingCount(req, res) {
      sendData(res, await service.countPending({ staff: req.staff, now: now() }));
    },

    async createOffsite(req, res) {
      const appointment = await service.createOffsiteAppointment({
        staff: req.staff,
        input: parseOffsiteInput(req.body),
        now: now(),
      });
      sendData(res, { appointment }, 201);
    },

    // Uma funcao por acao (confirm, decline, approve, reject, withdraw, cancel, complete, noShow,
    // reopen). Sem corpo: nunca recebe valor nem outro dado.
    transition: (action) => async (req, res) => {
      parseEmptyBody(req.body);
      // { appointment } e, em `complete`, tambem { stockAlerts } (avisos de estoque, sem dinheiro).
      sendData(
        res,
        await service.transition({ staff: req.staff, id: parseIdParam(req.params), action, now: now() }),
      );
    },

    async services(req, res) {
      sendData(res, await service.listServices());
    },

    async professionals(req, res) {
      sendData(res, await service.listProfessionals());
    },
  };
}

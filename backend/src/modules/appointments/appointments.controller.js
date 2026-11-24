import { sendData } from "../../utils/response.js";
import * as service from "./appointments.service.js";
import { parseCreateInput, parseIdParam, parseListQuery } from "./appointments.validator.js";

// `now` e injetado por createApp (relogio falso nos testes).
export function createAppointmentsController({ now }) {
  return {
    async create(req, res) {
      const input = parseCreateInput(req.body);
      const appointment = await service.createAppointment({
        ...input,
        patientId: req.auth.user.id,
        now: now(),
      });
      sendData(res, { appointment }, 201);
    },

    async list(req, res) {
      const { scope, cursor } = parseListQuery(req.query);
      sendData(
        res,
        await service.listAppointments({ patientId: req.auth.user.id, scope, cursor, now: now() }),
      );
    },

    async cancel(req, res) {
      const appointment = await service.cancelAppointment({
        patientId: req.auth.user.id,
        id: parseIdParam(req.params),
        now: now(),
      });
      sendData(res, { appointment });
    },
  };
}

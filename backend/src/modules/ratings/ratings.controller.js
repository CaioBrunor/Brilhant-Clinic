import { sendData } from "../../utils/response.js";
import * as service from "./ratings.service.js";
import { parseIdParam, parseRatingInput } from "./ratings.validator.js";

// O paciente vem sempre da sessao (req.auth), nunca do corpo. `now` e injetado por createApp.
export function createRatingsController({ now }) {
  return {
    async pending(req, res) {
      sendData(res, await service.getPending({ patientId: req.auth.user.id, now: now() }));
    },

    async rate(req, res) {
      const id = parseIdParam(req.params);
      const { score } = parseRatingInput(req.body);
      sendData(res, await service.rate({ patientId: req.auth.user.id, id, score, now: now() }), 201);
    },
  };
}

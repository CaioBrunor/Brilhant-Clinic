import { sendData } from "../../utils/response.js";
import * as service from "./availability.service.js";
import { parseDaysQuery, parseSlotsQuery } from "./availability.validator.js";

// `now` e injetado por createApp (relogio falso nos testes).
export function createAvailabilityController({ now }) {
  return {
    async days(req, res) {
      const query = parseDaysQuery(req.query);
      sendData(res, await service.listDays({ ...query, now: now() }));
    },
    async slots(req, res) {
      const query = parseSlotsQuery(req.query);
      sendData(res, await service.listSlots({ ...query, now: now() }));
    },
  };
}

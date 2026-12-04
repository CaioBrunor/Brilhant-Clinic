import { sendData } from "../../utils/response.js";
import * as service from "./settings.service.js";
import { parseHoursQuery, parseIdParam, parsePatchService, parsePutHours } from "./settings.validator.js";

export function createSettingsController({ now }) {
  return {
    async services(req, res) {
      sendData(res, await service.listServices());
    },

    async updateService(req, res) {
      const id = parseIdParam(req.params);
      const patch = parsePatchService(req.body);
      sendData(res, await service.updateService({ staff: req.staff, id, patch, now: now() }));
    },

    async workingHours(req, res) {
      sendData(res, await service.getWorkingHours(parseHoursQuery(req.query)));
    },

    async putWorkingHours(req, res) {
      const input = parsePutHours(req.body);
      sendData(res, await service.putWorkingHours({ staff: req.staff, input, now: now() }));
    },
  };
}

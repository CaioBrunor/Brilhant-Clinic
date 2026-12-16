import { sendData } from "../../utils/response.js";
import { parseQuery } from "./indicators.validator.js";
import * as service from "./indicators.service.js";

export function createIndicatorsController({ now }) {
  return {
    async indicators(req, res) {
      sendData(res, await service.getIndicators({ ...parseQuery(req.query), now: now() }));
    },

    async financeIndicators(req, res) {
      sendData(res, await service.getFinanceIndicators({ ...parseQuery(req.query), now: now() }));
    },
  };
}

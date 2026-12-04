import { sendData } from "../../utils/response.js";
import { parseBlockInput, parseBlocksQuery, parseIdParam } from "../agenda/agenda.validator.js";
import * as service from "./blocks.service.js";

export function createBlocksController({ now }) {
  return {
    async list(req, res) {
      sendData(res, await service.listBlocks(parseBlocksQuery(req.query)));
    },

    async create(req, res) {
      const result = await service.createBlock({
        staff: req.staff,
        input: parseBlockInput(req.body),
        now: now(),
      });
      sendData(res, result, 201);
    },

    async remove(req, res) {
      await service.deleteBlock({ staff: req.staff, id: parseIdParam(req.params), now: now() });
      res.status(204).end();
    },
  };
}

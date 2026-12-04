import { sendData } from "../../utils/response.js";
import * as service from "./stock.service.js";
import {
  parseCreateItem,
  parseEvent,
  parseIdParam,
  parseListQuery,
  parsePatchItem,
} from "./stock.validator.js";

export function createStockController({ now }) {
  return {
    async list(req, res) {
      sendData(res, await service.listItems(parseListQuery(req.query)));
    },

    async create(req, res) {
      const input = parseCreateItem(req.body);
      sendData(res, await service.createItem({ staff: req.staff, input, now: now() }), 201);
    },

    async update(req, res) {
      const id = parseIdParam(req.params);
      const patch = parsePatchItem(req.body);
      sendData(res, await service.updateItem({ staff: req.staff, id, patch, now: now() }));
    },

    async record(req, res) {
      const id = parseIdParam(req.params);
      const { kind } = parseEvent(req.body);
      sendData(res, await service.recordEvent({ staff: req.staff, id, kind, now: now() }), 201);
    },

    async undo(req, res) {
      sendData(res, await service.undoEvent({ staff: req.staff, id: parseIdParam(req.params), now: now() }));
    },
  };
}

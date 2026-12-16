import { sendData } from "../../utils/response.js";
import * as service from "./stock.service.js";
import {
  parseCorrection,
  parseCreateItem,
  parseIdParam,
  parseListQuery,
  parsePatchItem,
  parseRestock,
} from "./stock.validator.js";

export function createStockController({ now }) {
  return {
    async list(req, res) {
      sendData(res, await service.listItems({ staff: req.staff, ...parseListQuery(req.query) }));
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

    async remove(req, res) {
      sendData(res, await service.removeItem({ staff: req.staff, id: parseIdParam(req.params), now: now() }));
    },

    async restock(req, res) {
      const id = parseIdParam(req.params);
      const input = parseRestock(req.body);
      sendData(res, await service.restockItem({ staff: req.staff, id, input, now: now() }), 201);
    },

    async correct(req, res) {
      const id = parseIdParam(req.params);
      const input = parseCorrection(req.body);
      sendData(res, await service.correctItem({ staff: req.staff, id, input, now: now() }), 201);
    },

    async movements(req, res) {
      sendData(res, await service.listMovements({ id: parseIdParam(req.params) }));
    },
  };
}

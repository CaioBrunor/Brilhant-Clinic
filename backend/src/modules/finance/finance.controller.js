import { sendData } from "../../utils/response.js";
import * as fixedService from "./finance.fixed.service.js";
import * as service from "./finance.service.js";
import {
  parseCreateEntry,
  parseCreateFixedExpense,
  parseDashboardQuery,
  parseEntriesQuery,
  parseIdParam,
  parseIncome,
  parseMissingQuery,
  parsePatchEntry,
  parsePatchFixedExpense,
} from "./finance.validator.js";

// O controller le a requisicao, valida a entrada e monta a resposta; a regra fica no service.
export function createFinanceController({ now }) {
  return {
    async dashboard(req, res) {
      const { month } = parseDashboardQuery(req.query);
      sendData(res, await service.getDashboard({ month, now: now() }));
    },

    async entries(req, res) {
      const { month, kind, expenseType, cursor } = parseEntriesQuery(req.query);
      sendData(res, await service.listEntries({ month, kind, expenseType, cursor, now: now() }));
    },

    async categories(req, res) {
      sendData(res, await service.listCategories({ now: now() }));
    },

    async createEntry(req, res) {
      const input = parseCreateEntry(req.body);
      sendData(res, await service.createEntry({ staff: req.staff, input, now: now() }), 201);
    },

    async updateEntry(req, res) {
      const id = parseIdParam(req.params);
      const patch = parsePatchEntry(req.body);
      sendData(res, await service.updateEntry({ staff: req.staff, id, patch, now: now() }));
    },

    async deleteEntry(req, res) {
      await service.deleteEntry({ staff: req.staff, id: parseIdParam(req.params), now: now() });
      res.status(204).end();
    },

    async fixedExpenses(req, res) {
      sendData(res, await fixedService.listFixedExpenses({ now: now() }));
    },

    async createFixedExpense(req, res) {
      const input = parseCreateFixedExpense(req.body);
      sendData(res, await fixedService.createFixedExpense({ staff: req.staff, input, now: now() }), 201);
    },

    async updateFixedExpense(req, res) {
      const id = parseIdParam(req.params);
      const patch = parsePatchFixedExpense(req.body);
      sendData(res, await fixedService.updateFixedExpense({ staff: req.staff, id, patch, now: now() }));
    },

    async endFixedExpense(req, res) {
      const id = parseIdParam(req.params);
      sendData(res, await fixedService.endFixedExpense({ staff: req.staff, id, now: now() }));
    },

    async deleteFixedExpense(req, res) {
      const id = parseIdParam(req.params);
      sendData(res, await fixedService.deleteFixedExpense({ staff: req.staff, id, now: now() }));
    },

    async missingIncome(req, res) {
      const { month, cursor } = parseMissingQuery(req.query);
      sendData(res, await service.listMissingIncome({ staff: req.staff, month, cursor, now: now() }));
    },

    async getIncome(req, res) {
      sendData(res, await service.getIncome({ id: parseIdParam(req.params) }));
    },

    async putIncome(req, res) {
      const id = parseIdParam(req.params);
      const input = parseIncome(req.body);
      sendData(res, await service.putIncome({ staff: req.staff, id, input, now: now() }));
    },
  };
}

import { sendData } from "../../utils/response.js";
import {
  parseAppointmentParam,
  parseEmptyBody,
  parseIdParam,
  parseRecordCreate,
  parseRecordUpdate,
  parseTemplateCreate,
  parseTemplatePut,
  parseVisibility,
} from "./anamnesis.validator.js";

// O controller le a requisicao, valida a entrada e monta a resposta; a regra fica no service. A pessoa
// vem do req.staff (sessao), nunca do corpo. Nada aqui registra corpo, titulo ou resposta.
export function createAnamnesisController({ service, now }) {
  return {
    async templates(req, res) {
      sendData(res, await service.listTemplates({ staff: req.staff }));
    },

    async template(req, res) {
      sendData(res, await service.getTemplate({ staff: req.staff, id: parseIdParam(req.params) }));
    },

    async createTemplate(req, res) {
      const input = parseTemplateCreate(req.body);
      sendData(res, await service.createTemplate({ staff: req.staff, input, now: now() }), 201);
    },

    async updateTemplate(req, res) {
      const id = parseIdParam(req.params);
      const input = parseTemplatePut(req.body);
      sendData(res, await service.updateTemplate({ staff: req.staff, id, input, now: now() }));
    },

    async setTemplateActive(req, res) {
      const id = parseIdParam(req.params);
      const { active } = parseVisibility(req.body);
      sendData(res, await service.setTemplateActive({ staff: req.staff, id, active, now: now() }));
    },

    async reviewTemplate(req, res) {
      const id = parseIdParam(req.params);
      parseEmptyBody(req.body);
      sendData(res, await service.reviewTemplate({ staff: req.staff, id, now: now() }));
    },

    async appointmentRecords(req, res) {
      const appointmentId = parseAppointmentParam(req.params);
      sendData(res, await service.listForAppointment({ staff: req.staff, appointmentId, now: now() }));
    },

    async record(req, res) {
      sendData(res, await service.readRecord({ staff: req.staff, id: parseIdParam(req.params), now: now() }));
    },

    async createRecord(req, res) {
      const input = parseRecordCreate(req.body);
      sendData(res, await service.createRecord({ staff: req.staff, input, now: now() }), 201);
    },

    async updateRecord(req, res) {
      const id = parseIdParam(req.params);
      const input = parseRecordUpdate(req.body);
      sendData(res, await service.updateRecord({ staff: req.staff, id, input, now: now() }));
    },
  };
}

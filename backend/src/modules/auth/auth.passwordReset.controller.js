import { sendData } from "../../utils/response.js";
import { MESSAGES } from "./auth.policy.js";
import {
  parsePasswordResetConfirmInput,
  parsePasswordResetRequestInput,
} from "./auth.validator.js";

export function createPasswordResetController(service) {
  return {
    async request(req, res) {
      const { email } = parsePasswordResetRequestInput(req.body);
      const deliver = await service.requestReset(email);
      sendData(res, { message: MESSAGES.passwordResetRequested }, 202);
      // Depois de a resposta sair: o tempo dela nao pode depender de a conta existir.
      deliver?.();
    },

    async confirm(req, res) {
      await service.confirmReset(parsePasswordResetConfirmInput(req.body));
      sendData(res, { message: MESSAGES.passwordChanged });
    },
  };
}

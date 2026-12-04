import { sendData } from "../../utils/response.js";
import {
  clearStaffSessionCookie,
  readStaffToken,
  setStaffSessionCookie,
} from "./staff.cookie.js";
import { permissionsFor } from "./staff.permissions.js";
import {
  parseChangePasswordInput,
  parseLoginInput,
  parseReauthInput,
  parseSetupCompleteInput,
  parseSetupStartInput,
} from "./staff.validator.js";

// O controller so le a requisicao, valida a entrada e monta a resposta; a regra fica no service.
export function createStaffController(service) {
  return {
    async login(req, res) {
      const { email, password, code } = parseLoginInput(req.body);
      const { token, ...result } = await service.login({
        email,
        password,
        code,
        ip: req.ip ?? null,
        previousToken: readStaffToken(req),
      });
      setStaffSessionCookie(res, token);
      sendData(res, result);
    },

    async logout(req, res) {
      await service.logout(readStaffToken(req));
      clearStaffSessionCookie(res);
      res.status(204).end();
    },

    async me(req, res) {
      sendData(res, {
        staff: await service.getProfile(req.staff.id),
        permissions: permissionsFor(req.staff.role),
      });
    },

    async changePassword(req, res) {
      const { currentPassword, newPassword, code } = parseChangePasswordInput(req.body);
      await service.changePassword({
        staffId: req.staff.id,
        tokenHash: req.staffSession.tokenHash,
        currentPassword,
        newPassword,
        code,
      });
      res.status(204).end();
    },

    async regenerateRecoveryCodes(req, res) {
      const { code } = parseReauthInput(req.body);
      const recoveryCodes = await service.regenerateRecoveryCodes({ staffId: req.staff.id, code });
      sendData(res, { recoveryCodes });
    },

    async revokeOtherSessions(req, res) {
      const { code } = parseReauthInput(req.body);
      await service.revokeOtherSessions({
        staffId: req.staff.id,
        tokenHash: req.staffSession.tokenHash,
        code,
      });
      res.status(204).end();
    },

    async setupStart(req, res) {
      sendData(res, await service.setupStart(parseSetupStartInput(req.body)));
    },

    async setupComplete(req, res) {
      const input = parseSetupCompleteInput(req.body);
      sendData(res, await service.setupComplete({ ...input, ip: req.ip ?? null }));
    },
  };
}

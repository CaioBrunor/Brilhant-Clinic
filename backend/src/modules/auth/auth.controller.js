import { sendData } from "../../utils/response.js";
import { clearSessionCookie, readSessionToken, setSessionCookie } from "./auth.cookie.js";
import { MESSAGES } from "./auth.policy.js";
import * as service from "./auth.service.js";
import { parseLoginInput, parseProfileInput, parseRegisterInput } from "./auth.validator.js";

export async function register(req, res) {
  await service.registerPatient(parseRegisterInput(req.body));
  sendData(res, { message: MESSAGES.registerReceived }, 202);
}

export async function login(req, res) {
  const { email, password, remember } = parseLoginInput(req.body);
  const { user, token } = await service.login({
    email,
    password,
    remember,
    previousToken: readSessionToken(req),
  });
  setSessionCookie(res, token, { remember });
  sendData(res, { user });
}

export async function logout(req, res) {
  await service.logout(readSessionToken(req));
  clearSessionCookie(res);
  res.status(204).end();
}

export function me(req, res) {
  sendData(res, { user: req.auth.user });
}

export async function updateMe(req, res) {
  const user = await service.updateProfile(req.auth.user.id, parseProfileInput(req.body));
  sendData(res, { user });
}

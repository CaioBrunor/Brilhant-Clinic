import { sendData } from "../../utils/response.js";
import * as repository from "./professionals.repository.js";

export async function list(req, res) {
  sendData(res, { professionals: await repository.listActiveProfessionals() });
}

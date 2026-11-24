import { sendData } from "../../utils/response.js";
import * as repository from "./services.repository.js";

export async function list(req, res) {
  sendData(res, { services: await repository.listActiveServices() });
}

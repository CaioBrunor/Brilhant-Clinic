import { sendData } from "../../utils/response.js";
import * as service from "./services.service.js";

export async function list(req, res) {
  sendData(res, { services: await service.listServices() });
}

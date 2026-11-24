// Formato padrao de sucesso: { data }. Erros: { error: { code, message, details? } }
// (ver middlewares/errorHandler.js).
export function sendData(res, data, status = 200) {
  return res.status(status).json({ data });
}

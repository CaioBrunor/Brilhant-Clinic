// Erro esperado, com resposta HTTP definida. Tudo o que nao for AppError vira 500 generico.
export class AppError extends Error {
  constructor(status, code, message, { details, headers } = {}) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.headers = headers;
  }
}

// Log JSON, uma linha por evento. Quem chama e responsavel por nao passar dados pessoais:
// nunca corpo, cookie, e-mail, telefone, senha, token ou IP.
export function createLogger(write = (line) => process.stdout.write(`${line}\n`)) {
  const emit = (level) => (event, fields = {}) =>
    write(JSON.stringify({ time: new Date().toISOString(), level, event, ...fields }));
  return { info: emit("info"), error: emit("error") };
}

export const silentLogger = { info() {}, error() {} };

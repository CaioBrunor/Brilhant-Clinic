// Trabalho que roda depois de a resposta sair (ex.: gravar o codigo de recuperacao e enviar o
// e-mail). Assim a resposta nao espera o trabalho e o tempo dela nao revela nada sobre ele.
// Falha vai so para o log, com nome e codigo do erro: a mensagem de erros de SMTP ou de banco
// pode conter e-mail ou outros dados pessoais.
export function createBackgroundTasks(logger) {
  const pending = new Set();

  return {
    run(event, task) {
      const promise = Promise.resolve()
        .then(task)
        .catch((error) => {
          logger.error(event, {
            errorName: error?.name,
            errorCode: error?.code,
            responseCode: error?.responseCode,
          });
        })
        .finally(() => pending.delete(promise));
      pending.add(promise);
    },

    // Espera o que esta em andamento terminar: o encerramento do servidor e os testes usam.
    idle: () => Promise.allSettled([...pending]),
  };
}

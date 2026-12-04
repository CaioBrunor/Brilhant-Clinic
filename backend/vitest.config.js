import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./test/setup.js"],
    // Todos os testes usam o mesmo banco de testes; rodar em serie evita interferencia.
    fileParallelism: false,
    // Nesta maquina Windows, rodadas completas as vezes perdem um arquivo por uma queda nativa
    // (0xC0000409) ao criar ou encerrar o processo dele. Investigado em 2026-11-24 (nao e o bcrypt,
    // o Prisma nem falta de memoria; nao acontece com um arquivo so). Com "forks", a queda perde so
    // aquele arquivo e o Vitest diz qual foi; com "threads", a rodada inteira morre sem mensagem.
    // `npm test` (scripts/run-tests.js) repete sozinho, uma vez, o arquivo que cair assim; um
    // defeito real se repete e reprova. Causa e detalhes: docs/decisoes-tecnicas.md, item 25.
    pool: "forks",
    include: ["src/**/*.test.js"],
  },
});

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./test/setup.js"],
    // Todos os testes usam o mesmo banco de testes; rodar em serie evita interferencia.
    fileParallelism: false,
    include: ["src/**/*.test.js"],
  },
});

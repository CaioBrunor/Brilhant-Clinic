import { describe, expect, it } from "vitest";
import { analyzeOutput } from "../../scripts/run-tests.js";

// Saidas gravadas de rodadas reais do vitest (so os trechos que o script le).
const crashLine = (file) =>
  `Caused by: Error: Worker exited unexpectedly with exit code 3221226505 during started state while running test file ${file}`;
const FILE_A = "C:/Users/Caio Bruno/Downloads/Brilhant-clinic/backend/src/modules/finance/finance.money.test.js";
const FILE_B = "C:/Users/Caio Bruno/Downloads/Brilhant-clinic/backend/src/modules/staff/staff.permissions.test.js";

const crashedRun = (files, { tests = " Tests  999 passed (1001)", extra = "" } = {}) =>
  [
    " ⎯⎯⎯⎯⎯⎯ Unhandled Errors ⎯⎯⎯⎯⎯⎯",
    ...files.flatMap((file) => ["⎯⎯⎯⎯⎯⎯ Unhandled Error ⎯⎯⎯⎯⎯⎯⎯", "Error: [vitest-pool]: Worker forks emitted error.", crashLine(file)]),
    ` Test Files  ${55 - files.length} passed (55)`,
    tests,
    `     Errors  ${files.length} error${files.length > 1 ? "s" : ""}`,
    extra,
  ].join("\n");

describe("scripts/run-tests.js: analyzeOutput", () => {
  it("so queda do ambiente: devolve os arquivos (caminho inteiro, com espaco) e NAO e falha real", () => {
    const result = analyzeOutput(crashedRun([FILE_A, FILE_B]), 1);
    expect(result.crashedFiles).toEqual([FILE_A, FILE_B]);
    expect(result.realFailure).toBe(false);
  });

  it("nao repete o mesmo arquivo se a linha aparece duas vezes", () => {
    const output = `${crashLine(FILE_A)}\n${crashLine(FILE_A)}\n Tests  10 passed (10)\n     Errors  1 error`;
    expect(analyzeOutput(output, 1).crashedFiles).toEqual([FILE_A]);
  });

  it("funciona com cores ANSI na saida", () => {
    const colored = `\u001b[31m${crashLine(FILE_A)}\u001b[39m\n\u001b[2m Tests \u001b[22m 5 passed (5)\n Errors  1 error`;
    expect(analyzeOutput(colored, 1).crashedFiles).toEqual([FILE_A]);
  });

  it("queda + teste que falhou de verdade: FALHA REAL (nunca mascara), e ainda lista a queda", () => {
    const output = crashedRun([FILE_A], { tests: " Tests  2 failed | 997 passed (1001)" });
    const result = analyzeOutput(output, 1);
    expect(result.realFailure).toBe(true);
    expect(result.failedTests).toBe(2);
    expect(result.crashedFiles).toEqual([FILE_A]);
  });

  it("queda + arquivo que falhou ao carregar (mais arquivos com falha que quedas): FALHA REAL", () => {
    const output = crashedRun([FILE_A]).replace("Test Files  54 passed (55)", "Test Files  2 failed | 52 passed (55)");
    expect(analyzeOutput(output, 1).realFailure).toBe(true);
  });

  it("queda + outro erro nao tratado alem das quedas: FALHA REAL", () => {
    const output = crashedRun([FILE_A]).replace("Errors  1 error", "Errors  2 errors");
    expect(analyzeOutput(output, 1).realFailure).toBe(true);
  });

  it("queda + linha FAIL: FALHA REAL", () => {
    const output = `${crashedRun([FILE_A])}\n FAIL  src/x.test.js > grupo > caso`;
    expect(analyzeOutput(output, 1).realFailure).toBe(true);
  });

  it("falha sem nenhuma queda: FALHA REAL, sem arquivos para repetir", () => {
    const result = analyzeOutput(" Tests  1 failed | 10 passed (11)\n FAIL  src/x.test.js > caso", 1);
    expect(result).toMatchObject({ crashedFiles: [], realFailure: true });
  });

  it("saida com codigo diferente de zero e sem queda nem resumo (erro de inicializacao): FALHA REAL", () => {
    expect(analyzeOutput("Startup Error: Cannot find package", 1).realFailure).toBe(true);
  });

  it("so outro codigo de saida nativo (nao e o 3221226505) nao conta como queda conhecida", () => {
    const output = "Worker exited unexpectedly with exit code 3221225477 during started state while running test file x.test.js\n Errors  1 error";
    const result = analyzeOutput(output, 1);
    expect(result.crashedFiles).toEqual([]);
    expect(result.realFailure).toBe(true);
  });

  it("rodada limpa: nada a repetir, sem falha", () => {
    const result = analyzeOutput(" Test Files  59 passed (59)\n      Tests  1075 passed (1075)", 0);
    expect(result).toMatchObject({ crashedFiles: [], realFailure: false });
  });
});

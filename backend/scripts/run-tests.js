// Roda a suite do backend (`vitest run`) e trata a queda nativa do ambiente Windows.
//
//   npm test                       suite inteira
//   npm test -- src/x.test.js      so um arquivo (os argumentos vao direto para o vitest)
//   npm run test:raw               vitest run puro, sem este tratamento
//
// Nesta maquina, rodadas com muitos arquivos as vezes perdem um arquivo por uma queda nativa do
// Windows (codigo 3221226505) ao criar ou encerrar o processo dele; o vitest avisa qual foi
// ("Worker exited unexpectedly ... while running test file <caminho>") e docs/decisoes-tecnicas.md,
// item 25, explica. Este script:
//   1. roda o vitest com os argumentos recebidos, mostrando a saida ao vivo;
//   2. se houver FALHA REAL de teste (ou qualquer erro que nao seja essa queda), sai com codigo
//      diferente de zero, sem mascarar nada (as quedas, se houver, sao listadas);
//   3. se as unicas falhas foram quedas, roda de novo SO os arquivos que cairam, um por vez, uma
//      vez cada. Se todos passarem, sai 0 com um resumo; se algum cair de novo ou falhar, sai 1.
// So Node puro: funciona no Git Bash e no PowerShell.
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(here, "..");
const vitestEntry = path.join(backendDir, "node_modules", "vitest", "vitest.mjs");

const CRASH_CODE = "3221226505";
const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*[A-Za-z]`, "g");
const stripAnsi = (text) => text.replace(ANSI, "");

// Analisa a saida de uma rodada do vitest. Pura (testada com saidas gravadas).
//   crashedFiles: arquivos que cairam pela queda nativa (caminho exato, sem repetir);
//   realFailure:  true se ha qualquer problema que NAO seja so a queda.
export function analyzeOutput(rawOutput, exitCode) {
  const output = stripAnsi(rawOutput);

  const crashed = new Set();
  const pattern = new RegExp(
    `Worker exited unexpectedly with exit code ${CRASH_CODE}[^\\r\\n]*?while running test file ([^\\r\\n]+)`,
    "g",
  );
  for (const match of output.matchAll(pattern)) crashed.add(match[1].trim());

  // Falha real de teste: "Tests  N failed". Arquivo/suite que falhou sem rodar teste (erro de
  // importacao, por exemplo): "Test Files  N failed" acima do numero de quedas.
  const failedTests = Number(output.match(/^\s*Tests\s+.*?(\d+) failed/m)?.[1] ?? 0);
  const failedFiles = Number(output.match(/^\s*Test Files\s+.*?(\d+) failed/m)?.[1] ?? 0);
  // Cada queda gera um erro "nao tratado"; qualquer erro alem das quedas e problema real.
  const totalErrors = Number(output.match(/^\s*Errors\s+(\d+) error/m)?.[1] ?? 0);
  const hasFailLine = /^\s*FAIL\s/m.test(output);

  const realFailure =
    failedTests > 0 ||
    failedFiles > crashed.size ||
    totalErrors > crashed.size ||
    hasFailLine ||
    (exitCode !== 0 && crashed.size === 0);

  return { crashedFiles: [...crashed], realFailure, failedTests, failedFiles, totalErrors };
}

// Executa o vitest com `args`, repassando a saida ao vivo, e devolve { exitCode, output }.
function runVitest(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [vitestEntry, ...args], {
      cwd: backendDir,
      env: process.env,
      stdio: ["inherit", "pipe", "pipe"],
      windowsHide: true,
    });
    let output = "";
    child.stdout.on("data", (chunk) => {
      process.stdout.write(chunk);
      output += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk) => {
      process.stderr.write(chunk);
      output += chunk.toString("utf8");
    });
    child.on("error", reject);
    // exit code nulo = encerrado por sinal: conta como falha.
    child.on("close", (code) => resolve({ exitCode: code ?? 1, output }));
  });
}

// O vitest filtra por parte do caminho: usa o caminho relativo ao backend, com "/".
const filterFor = (file) => path.relative(backendDir, file).split(path.sep).join("/");

const log = (text) => process.stdout.write(`${text}\n`);
const logError = (text) => process.stderr.write(`${text}\n`);

export async function main(args) {
  const first = await runVitest(["run", ...args]);
  if (first.exitCode === 0) return 0;

  const analysis = analyzeOutput(first.output, first.exitCode);

  if (analysis.crashedFiles.length === 0) return first.exitCode || 1;

  if (analysis.realFailure) {
    logError("");
    logError("FALHA REAL nos testes (nao e so a queda do ambiente): a rodada continua falhando.");
    logError(
      `${analysis.crashedFiles.length} arquivo(s) tambem cairam pela falha nativa do ambiente ` +
        `(docs/decisoes-tecnicas.md, item 25) e NAO foram repetidos:`,
    );
    for (const file of analysis.crashedFiles) logError(`  - ${filterFor(file)}`);
    return first.exitCode || 1;
  }

  log("");
  log(
    `${analysis.crashedFiles.length} arquivo(s) cairam pela falha nativa do ambiente ` +
      "(docs/decisoes-tecnicas.md, item 25). Rodando cada um sozinho, uma vez:",
  );

  const passed = [];
  const failed = [];
  for (const file of analysis.crashedFiles) {
    const target = filterFor(file);
    log(`\n--- repetindo ${target}`);
    const again = await runVitest(["run", target]);
    const check = analyzeOutput(again.output, again.exitCode);
    const ok = again.exitCode === 0 && check.crashedFiles.length === 0 && !check.realFailure;
    (ok ? passed : failed).push(target);
  }

  log("");
  if (failed.length === 0) {
    log(
      `${passed.length} arquivo(s) cairam pela falha nativa do ambiente (docs/decisoes-tecnicas.md, ` +
        "item 25) e passaram ao rodar sozinhos:",
    );
    for (const file of passed) log(`  - ${file}`);
    log("Nenhuma falha real de teste.");
    return 0;
  }

  logError("Arquivo(s) que cairam e NAO passaram ao rodar sozinhos (falha real ou queda repetida):");
  for (const file of failed) logError(`  - ${file}`);
  if (passed.length > 0) {
    logError(`Passaram sozinhos (queda do ambiente): ${passed.join(", ")}`);
  }
  return 1;
}

// So executa quando chamado direto (o teste importa analyzeOutput sem rodar a suite).
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error) => {
      logError(`Falha ao rodar os testes: ${error?.message ?? error}`);
      process.exit(1);
    },
  );
}

import { describe, expect, it, vi } from "vitest";
import { createBackgroundTasks } from "./background.js";

function setup() {
  const logger = { info: vi.fn(), error: vi.fn() };
  return { logger, tasks: createBackgroundTasks(logger) };
}

describe("createBackgroundTasks", () => {
  it("nao executa a tarefa antes de quem chamou terminar o trecho sincrono", async () => {
    const { tasks } = setup();
    const task = vi.fn();

    tasks.run("evento", task);
    expect(task).not.toHaveBeenCalled();

    await tasks.idle();
    expect(task).toHaveBeenCalledTimes(1);
  });

  it("idle espera a tarefa em andamento terminar", async () => {
    const { tasks } = setup();
    let finished = false;

    tasks.run("evento", async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      finished = true;
    });
    await tasks.idle();

    expect(finished).toBe(true);
  });

  it("falha vai para o log so com nome, codigo e codigo de resposta, sem a mensagem", async () => {
    const { logger, tasks } = setup();
    const error = Object.assign(new Error("segredo: maria@example.com"), { code: "ETIMEDOUT", responseCode: 421 });

    tasks.run("envio_falhou", () => Promise.reject(error));
    await tasks.idle();

    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error).toHaveBeenCalledWith("envio_falhou", {
      errorName: "Error",
      errorCode: "ETIMEDOUT",
      responseCode: 421,
    });
    expect(JSON.stringify(logger.error.mock.calls)).not.toContain("maria@example.com");
  });

  it("excecao sincrona na tarefa tambem e registrada e nao derruba o processo", async () => {
    const { logger, tasks } = setup();

    tasks.run("evento", () => {
      throw new TypeError("falha");
    });
    await tasks.idle();

    expect(logger.error).toHaveBeenCalledWith("evento", {
      errorName: "TypeError",
      errorCode: undefined,
      responseCode: undefined,
    });
  });

  it("idle volta a ficar vazio depois que as tarefas terminam", async () => {
    const { tasks } = setup();
    tasks.run("evento", () => {});
    await tasks.idle();

    await expect(tasks.idle()).resolves.toEqual([]);
  });
});

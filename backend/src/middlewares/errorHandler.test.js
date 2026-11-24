import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { AppError } from "../utils/errors.js";
import { createLogger } from "../utils/logger.js";
import { errorHandler } from "./errorHandler.js";

function buildApp(lines) {
  const app = express();
  app.get("/boom", () => {
    const error = new Error("select * from users where email = 'maria@example.com' falhou");
    error.code = "P2002";
    throw error;
  });
  app.get("/async-boom", async () => {
    throw new TypeError("detalhe interno");
  });
  app.get("/busy", () => {
    const error = new Error("Transaction already closed: espera de 5000 ms esgotada");
    error.code = "P2028";
    throw error;
  });
  app.get("/app-error", () => {
    throw new AppError(409, "CONFLICT", "Conflito.", { details: [{ field: "x", message: "y" }] });
  });
  app.use(errorHandler(createLogger((line) => lines.push(line))));
  return app;
}

describe("errorHandler", () => {
  it("banco ocupado vira 503 com Retry-After, sem detalhe interno", async () => {
    const lines = [];
    const res = await request(buildApp(lines)).get("/busy");

    expect(res.status).toBe(503);
    expect(res.headers["retry-after"]).toBe("5");
    expect(res.body).toEqual({
      error: { code: "SERVICE_BUSY", message: "Sistema ocupado. Tente novamente em instantes." },
    });
    expect(JSON.stringify(res.body)).not.toContain("Transaction");
  });

  it("erro inesperado vira 500 generico, sem stack, SQL ou mensagem interna", async () => {
    const lines = [];
    const res = await request(buildApp(lines)).get("/boom");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: "INTERNAL_ERROR", message: "Erro interno. Tente novamente mais tarde." },
    });
    const text = JSON.stringify(res.body) + JSON.stringify(res.headers);
    expect(text).not.toMatch(/select|users|P2002|at .*\.js|stack/i);
  });

  it("erro assincrono (Express 5) tambem e tratado", async () => {
    const res = await request(buildApp([])).get("/async-boom");
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain("detalhe interno");
  });

  it("o log guarda nome, codigo e frames, mas nao a mensagem (pode ter dado pessoal)", async () => {
    const lines = [];
    await request(buildApp(lines)).get("/boom");

    const entry = JSON.parse(lines[0]);
    expect(entry.event).toBe("unhandled_error");
    expect(entry.errorName).toBe("Error");
    expect(entry.errorCode).toBe("P2002");
    expect(entry.frames.length).toBeGreaterThan(0);
    expect(lines[0]).not.toContain("maria@example.com");
  });

  it("AppError usa o status, o codigo e os detalhes definidos", async () => {
    const res = await request(buildApp([])).get("/app-error");
    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: { code: "CONFLICT", message: "Conflito.", details: [{ field: "x", message: "y" }] },
    });
  });
});

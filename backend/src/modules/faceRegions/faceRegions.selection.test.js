import { describe, expect, it } from "vitest";
import { resolveFaceRegionSelection } from "./faceRegions.selection.js";

const enabled = [
  { regionKey: "queixo", priceCents: 30000 },
  { regionKey: "testa", priceCents: 50000 },
  { regionKey: "nariz", priceCents: null },
];

const resolve = (overrides) =>
  resolveFaceRegionSelection({ enabled, keys: [], deferred: false, requireChoice: true, ...overrides });

const changed = { status: 409, code: "FACE_REGIONS_CHANGED" };

describe("resolveFaceRegionSelection", () => {
  it("copia o preco de cada regiao do banco, na ordem do catalogo, e aceita preco nulo", () => {
    expect(resolve({ keys: ["queixo", "nariz", "testa"] })).toEqual({
      rows: [
        { regionKey: "testa", priceCents: 50000 },
        { regionKey: "nariz", priceCents: null },
        { regionKey: "queixo", priceCents: 30000 },
      ],
      deferred: false,
    });
  });

  it("'decidir na consulta' nao grava regiao", () => {
    expect(resolve({ deferred: true })).toEqual({ rows: [], deferred: true });
  });

  it("regiao nao ligada para o procedimento: 409 FACE_REGIONS_CHANGED", () => {
    expect(() => resolve({ keys: ["testa", "boca"] })).toThrow(expect.objectContaining(changed));
  });

  it("com regioes ligadas e nenhuma escolha (pedido do site): 409", () => {
    expect(() => resolve({})).toThrow(expect.objectContaining(changed));
  });

  it("com regioes ligadas e nenhuma escolha (consulta por fora): vazio e vazio", () => {
    expect(resolve({ requireChoice: false })).toEqual({ rows: [], deferred: false });
  });

  it("procedimento sem regioes ligadas: sem escolha passa; com escolha ou 'decidir', 409", () => {
    const none = { enabled: [] };
    expect(resolve({ ...none })).toEqual({ rows: [], deferred: false });
    expect(() => resolve({ ...none, keys: ["testa"] })).toThrow(expect.objectContaining(changed));
    expect(() => resolve({ ...none, deferred: true })).toThrow(expect.objectContaining(changed));
  });

  it("regioes e 'decidir na consulta' juntos: 409 (o validador ja recusa antes)", () => {
    expect(() => resolve({ keys: ["testa"], deferred: true })).toThrow(expect.objectContaining(changed));
  });

  it("o total que o site mostrou precisa bater com a soma dos precos de agora", () => {
    expect(resolve({ keys: ["testa", "queixo", "nariz"], displayedTotalCents: 80000 }).rows).toHaveLength(3);
    expect(() => resolve({ keys: ["testa"], displayedTotalCents: 49999 })).toThrow(expect.objectContaining(changed));
    expect(resolve({ keys: ["nariz"], displayedTotalCents: null }).rows).toHaveLength(1);
    expect(resolve({ keys: ["nariz"], displayedTotalCents: 0 }).rows).toHaveLength(1);
    expect(() => resolve({ keys: ["nariz"], displayedTotalCents: 100 })).toThrow(expect.objectContaining(changed));
  });

  it("chave desconhecida vinda do banco nao liga regiao (nem 'constructor')", () => {
    const dirty = [...enabled, { regionKey: "constructor", priceCents: 1 }, { regionKey: "velha", priceCents: 1 }];
    expect(() => resolve({ enabled: dirty, keys: ["velha"] })).toThrow(expect.objectContaining(changed));
    expect(() => resolve({ enabled: dirty, keys: ["constructor"] })).toThrow(expect.objectContaining(changed));
  });

  it("repeticao e erro de validacao (422), nunca soma duas vezes", () => {
    expect(() => resolve({ keys: ["testa", "testa"] })).toThrow(expect.objectContaining({ status: 422 }));
  });
});

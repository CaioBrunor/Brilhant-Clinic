import { describe, expect, it } from "vitest";
import {
  FACE_REGION_KEYS,
  FACE_REGIONS,
  faceRegionLabel,
  isFaceRegionKey,
  toRegionViews,
} from "./faceRegions.catalog.js";

describe("catalogo das regioes do rosto", () => {
  it("tem as 11 chaves, na ordem da especificacao", () => {
    expect(FACE_REGION_KEYS).toEqual([
      "testa",
      "glabela",
      "pes-de-galinha",
      "olheiras",
      "nariz",
      "macas-do-rosto",
      "bigode-chines",
      "boca",
      "queixo",
      "mandibula",
      "pescoco",
    ]);
    expect(FACE_REGIONS).toHaveLength(11);
  });

  it("reconhece so as chaves do catalogo", () => {
    expect(isFaceRegionKey("testa")).toBe(true);
    expect(isFaceRegionKey("Testa")).toBe(false);
    expect(isFaceRegionKey("cabeca")).toBe(false);
    expect(isFaceRegionKey(undefined)).toBe(false);
    expect(isFaceRegionKey(1)).toBe(false);
  });

  it.each(["constructor", "__proto__", "toString", "hasOwnProperty", "valueOf", "prototype"])(
    "nunca aceita a chave herdada de Object: %s",
    (key) => {
      expect(isFaceRegionKey(key)).toBe(false);
      expect(faceRegionLabel(key)).toBeNull();
    },
  );

  it("devolve o nome de cada chave", () => {
    expect(faceRegionLabel("pes-de-galinha")).toBe("Pés de galinha");
    expect(faceRegionLabel("glabela")).toBe("Entre as sobrancelhas");
  });

  it("toRegionViews ordena pelo catalogo e ignora chave desconhecida vinda do banco", () => {
    const rows = [
      { regionKey: "queixo" },
      { regionKey: "antiga-removida" },
      { regionKey: "constructor" },
      { regionKey: "testa" },
    ];
    expect(toRegionViews(rows)).toEqual([
      { key: "testa", label: "Testa" },
      { key: "queixo", label: "Queixo" },
    ]);
    expect(toRegionViews(undefined)).toEqual([]);
  });
});

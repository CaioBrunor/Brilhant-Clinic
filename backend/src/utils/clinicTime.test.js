import { describe, expect, it } from "vitest";
import {
  addDays,
  clinicDateOf,
  clinicLocalToUtc,
  clinicTimeOf,
  daysBetween,
  isValidDateString,
  weekdayOf,
} from "./clinicTime.js";

describe("clinicTime (America/Fortaleza)", () => {
  it("09:00 da clinica e 12:00Z", () => {
    expect(clinicLocalToUtc("2030-03-04", 9 * 60).toISOString()).toBe("2030-03-04T12:00:00.000Z");
  });

  it("converte de volta para data e hora locais", () => {
    const instant = new Date("2030-03-04T02:30:00Z");
    expect(clinicDateOf(instant)).toBe("2030-03-03");
    expect(clinicTimeOf(instant)).toBe("23:30");
  });

  it("meia-noite local nao vira 24:00", () => {
    expect(clinicTimeOf(new Date("2030-03-04T03:00:00Z"))).toBe("00:00");
  });

  it("valida datas reais", () => {
    expect(isValidDateString("2030-02-28")).toBe(true);
    expect(isValidDateString("2030-02-30")).toBe(false);
    expect(isValidDateString("2030-2-3")).toBe(false);
    expect(isValidDateString(20300101)).toBe(false);
  });

  it("soma dias, mede diferencas e acha o dia da semana", () => {
    expect(addDays("2030-02-27", 2)).toBe("2030-03-01");
    expect(daysBetween("2030-03-01", "2030-03-11")).toBe(10);
    expect(weekdayOf("2030-03-03")).toBe(0); // domingo
    expect(weekdayOf("2030-03-04")).toBe(1); // segunda
  });
});

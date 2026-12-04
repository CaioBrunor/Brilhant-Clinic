import { describe, expect, it } from "vitest";
import { offsiteRange, resolveOffsiteSlot } from "./offsite.rules.js";

const P = "prof-1";
const hours = (h) => h * 60;
// Terca-feira 2030-03-05 (weekday 2): 09-12 e 14-19.
const workingHours = [
  { professionalId: P, weekday: 2, startMinute: hours(9), endMinute: hours(12) },
  { professionalId: P, weekday: 2, startMinute: hours(14), endMinute: hours(19) },
];
const base = { date: "2030-03-05", time: "09:00", durationMinutes: 60, professionalId: P, workingHours, blocks: [], appointments: [] };
const iso = (date, time) => new Date(`${date}T${time}:00-03:00`);

describe("offsiteRange", () => {
  it("converte a data e a hora LOCAIS da clinica em instantes UTC, com a duracao do procedimento", () => {
    const range = offsiteRange({ date: "2030-03-05", time: "09:15", durationMinutes: 90 });
    expect(range.startsAt.toISOString()).toBe("2030-03-05T12:15:00.000Z");
    expect(range.endsAt.toISOString()).toBe("2030-03-05T13:45:00.000Z");
    expect(range.startMinute).toBe(555);
    expect(range.endMinute).toBe(645);
  });
});

describe("resolveOffsiteSlot", () => {
  it("aceita um horario livre dentro do expediente", () => {
    const result = resolveOffsiteSlot(base);
    expect(result).toMatchObject({ ok: true });
    expect(result.startsAt.toISOString()).toBe("2030-03-05T12:00:00.000Z");
  });

  it("precisa CABER num periodo: nao atravessa o almoco nem passa do fim", () => {
    expect(resolveOffsiteSlot({ ...base, time: "11:30" })).toEqual({ ok: false, reason: "OUTSIDE_HOURS" });
    expect(resolveOffsiteSlot({ ...base, time: "18:30" })).toEqual({ ok: false, reason: "OUTSIDE_HOURS" });
    expect(resolveOffsiteSlot({ ...base, time: "08:45" })).toEqual({ ok: false, reason: "OUTSIDE_HOURS" });
    expect(resolveOffsiteSlot({ ...base, time: "18:00" }).ok).toBe(true); // termina as 19:00, no limite
  });

  it("dia sem expediente (domingo) e fora do horario", () => {
    expect(resolveOffsiteSlot({ ...base, date: "2030-03-10" })).toEqual({ ok: false, reason: "OUTSIDE_HOURS" });
  });

  it("outsideHours dispensa so o expediente", () => {
    expect(resolveOffsiteSlot({ ...base, date: "2030-03-10", outsideHours: true }).ok).toBe(true);
    const block = { professionalId: P, startsAt: iso("2030-03-10", "09:00"), endsAt: iso("2030-03-10", "10:00") };
    expect(resolveOffsiteSlot({ ...base, date: "2030-03-10", outsideHours: true, blocks: [block] })).toEqual({
      ok: false,
      reason: "BLOCKED",
    });
  });

  it("bloqueio e consulta sobrepostos impedem; adjacentes nao; a duracao conta", () => {
    const row = (from, to) => ({ professionalId: P, startsAt: iso("2030-03-05", from), endsAt: iso("2030-03-05", to) });
    expect(resolveOffsiteSlot({ ...base, blocks: [row("09:30", "10:00")] })).toEqual({ ok: false, reason: "BLOCKED" });
    expect(resolveOffsiteSlot({ ...base, appointments: [row("08:30", "09:15")] })).toEqual({ ok: false, reason: "OCCUPIED" });
    expect(resolveOffsiteSlot({ ...base, appointments: [row("10:00", "11:00")] }).ok).toBe(true);
    expect(resolveOffsiteSlot({ ...base, appointments: [row("08:00", "09:00")] }).ok).toBe(true);
    // Procedimento de 2 h comeca antes de uma consulta e a atinge.
    expect(resolveOffsiteSlot({ ...base, durationMinutes: 120, appointments: [row("10:30", "11:30")] }).reason).toBe("OCCUPIED");
  });

  it("ignora o que e de outra profissional", () => {
    const other = { professionalId: "prof-2", startsAt: iso("2030-03-05", "09:00"), endsAt: iso("2030-03-05", "10:00") };
    expect(resolveOffsiteSlot({ ...base, blocks: [other], appointments: [other] }).ok).toBe(true);
  });
});

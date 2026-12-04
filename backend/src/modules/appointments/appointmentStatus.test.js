import { describe, expect, it } from "vitest";
import {
  OFFSITE_CONFLICT_STATUSES,
  PATIENT_ACTIVE_STATUSES,
  SLOT_HOLDING_STATUSES,
  TRANSITION_ACTIONS,
  evaluateTransition,
} from "./appointmentStatus.js";

const HOUR = 60 * 60 * 1000;
const NOW = new Date("2031-05-10T15:00:00Z");
const past = new Date(NOW.getTime() - 2 * HOUR);
const future = new Date(NOW.getTime() + 2 * HOUR);
const ALL = ["REQUESTED", "PENDING_APPROVAL", "CONFIRMED", "COMPLETED", "NO_SHOW", "CANCELLED", "DECLINED"];

describe("listas de estados", () => {
  it("quem segura o horario: pedido, aguardando aprovacao e confirmado", () => {
    expect([...SLOT_HOLDING_STATUSES].sort()).toEqual(["CONFIRMED", "PENDING_APPROVAL", "REQUESTED"]);
  });

  it("quem conta para o paciente (proximas, limite de 2, cancelamento): so pedido e confirmado", () => {
    expect([...PATIENT_ACTIVE_STATUSES].sort()).toEqual(["CONFIRMED", "REQUESTED"]);
  });

  it("o conflito de consulta por fora soma as realizadas e ignora as faltas", () => {
    expect([...OFFSITE_CONFLICT_STATUSES].sort()).toEqual([
      "COMPLETED",
      "CONFIRMED",
      "PENDING_APPROVAL",
      "REQUESTED",
    ]);
    expect(OFFSITE_CONFLICT_STATUSES).not.toContain("NO_SHOW");
  });
});

describe("maquina de estados (secao 4.2)", () => {
  // acao -> estados de origem permitidos, destino e momento.
  const SPEC = {
    confirm: { from: ["REQUESTED"], to: "CONFIRMED" },
    decline: { from: ["REQUESTED"], to: "DECLINED" },
    approve: { from: ["PENDING_APPROVAL"], to: "CONFIRMED" },
    reject: { from: ["PENDING_APPROVAL"], to: "DECLINED" },
    withdraw: { from: ["PENDING_APPROVAL"], to: "CANCELLED", cancelledBy: "CLINIC" },
    cancel: { from: ["CONFIRMED"], to: "CANCELLED", cancelledBy: "CLINIC", beforeStart: true },
    complete: { from: ["CONFIRMED"], to: "COMPLETED", afterStart: true },
    noShow: { from: ["CONFIRMED"], to: "NO_SHOW", afterStart: true },
    reopen: { from: ["COMPLETED", "NO_SHOW"], to: "CONFIRMED" },
  };

  it("conhece exatamente as acoes da especificacao", () => {
    expect([...TRANSITION_ACTIONS].sort()).toEqual(Object.keys(SPEC).sort());
  });

  for (const [action, rule] of Object.entries(SPEC)) {
    describe(action, () => {
      const startsAt = rule.beforeStart ? future : rule.afterStart ? past : future;

      it.each(rule.from)(`de %s vai para ${rule.to}`, (status) => {
        const result = evaluateTransition(action, { status, startsAt }, NOW);
        expect(result).toMatchObject({ ok: true, to: rule.to });
        expect(result.cancelledBy).toBe(rule.cancelledBy);
      });

      it("qualquer outro estado de origem da INVALID_TRANSITION", () => {
        for (const status of ALL.filter((s) => !rule.from.includes(s))) {
          expect(evaluateTransition(action, { status, startsAt }, NOW), status).toEqual({
            ok: false,
            code: "INVALID_TRANSITION",
          });
        }
      });
    });
  }

  it("confirmar e recusar valem a qualquer momento, inclusive depois do horario", () => {
    for (const action of ["confirm", "decline", "approve", "reject", "withdraw"]) {
      const status = action === "confirm" || action === "decline" ? "REQUESTED" : "PENDING_APPROVAL";
      expect(evaluateTransition(action, { status, startsAt: past }, NOW).ok).toBe(true);
    }
  });

  it("reabrir vale a qualquer momento", () => {
    expect(evaluateTransition("reopen", { status: "NO_SHOW", startsAt: future }, NOW).ok).toBe(true);
  });

  it("compareceu e falta antes do inicio: OUTCOME_TOO_EARLY (a partir do inicio, vale)", () => {
    for (const action of ["complete", "noShow"]) {
      expect(evaluateTransition(action, { status: "CONFIRMED", startsAt: future }, NOW)).toEqual({
        ok: false,
        code: "OUTCOME_TOO_EARLY",
      });
      expect(evaluateTransition(action, { status: "CONFIRMED", startsAt: NOW }, NOW).ok).toBe(true);
    }
  });

  it("o estado errado vence o horario: consulta cancelada antes do inicio e INVALID_TRANSITION", () => {
    expect(evaluateTransition("complete", { status: "CANCELLED", startsAt: future }, NOW).code).toBe(
      "INVALID_TRANSITION",
    );
  });

  it("cancelar pela clinica so antes do inicio", () => {
    expect(evaluateTransition("cancel", { status: "CONFIRMED", startsAt: NOW }, NOW)).toEqual({
      ok: false,
      code: "INVALID_TRANSITION",
    });
    expect(evaluateTransition("cancel", { status: "CONFIRMED", startsAt: new Date(NOW.getTime() + 1) }, NOW).ok).toBe(true);
  });

  it("estados finais (CANCELLED e DECLINED) nao tem saida", () => {
    for (const status of ["CANCELLED", "DECLINED"]) {
      for (const action of TRANSITION_ACTIONS) {
        expect(evaluateTransition(action, { status, startsAt: past }, NOW).ok, `${status} ${action}`).toBe(false);
      }
    }
  });

  it("acao desconhecida e recusada", () => {
    expect(evaluateTransition("delete", { status: "CONFIRMED", startsAt: past }, NOW).ok).toBe(false);
  });
});

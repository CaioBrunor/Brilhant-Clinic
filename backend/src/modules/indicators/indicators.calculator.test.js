import { describe, expect, it } from "vitest";
import { NPS_MIN_RESPONSES, computeFinancial, computeOperational } from "./indicators.calculator.js";

const NOW = new Date("2030-03-15T12:00:00Z"); // meio de marco
const MARCH_END = new Date("2030-04-01T03:00:00Z"); // 00:00 de 1 de abril em Fortaleza
const FEB_END = new Date("2030-03-01T03:00:00Z");

const raw = (overrides = {}) => ({
  completedByProfessional: [],
  noShow: 0,
  completed: 0,
  withoutOutcome: 0,
  cancelledByPatient: 0,
  cancelledByClinic: 0,
  restocksByItem: [],
  ratings: { responses: 0, promoters: 0, detractors: 0 },
  patients: { attended: 0, returning: 0 },
  ...overrides,
});
const operational = (overrides, monthEnd = FEB_END) => computeOperational(raw(overrides), { monthEnd, now: NOW });

describe("atendimentos realizados", () => {
  it("total e uma linha por profissional", () => {
    const result = operational({
      completed: 42,
      completedByProfessional: [
        { professionalId: "p1", name: "Brunna Emanuelly", count: 30 },
        { professionalId: "p2", name: "Outra", count: 12 },
      ],
    });
    expect(result.attendances).toEqual({
      total: 42,
      byProfessional: [
        { professionalId: "p1", name: "Brunna Emanuelly", count: 30 },
        { professionalId: "p2", name: "Outra", count: 12 },
      ],
    });
  });

  it("mes sem atendimento: zero, nao nulo", () => {
    expect(operational().attendances).toEqual({ total: 0, byProfessional: [] });
  });
});

describe("faltas (absenteismo)", () => {
  it("faltas / (realizadas + faltas), arredondado para inteiro", () => {
    expect(operational({ completed: 37, noShow: 3 }).absenteeism).toEqual({
      noShow: 3,
      expected: 40,
      percent: 8, // 7,5 arredonda para 8
      withoutOutcome: 0,
    });
    expect(operational({ completed: 2, noShow: 1 }).absenteeism.percent).toBe(33);
  });

  it("informa quantas consultas ainda estao sem resultado (fora da conta)", () => {
    const result = operational({ completed: 8, noShow: 2, withoutOutcome: 5 });
    expect(result.absenteeism).toMatchObject({ expected: 10, percent: 20, withoutOutcome: 5 });
  });

  // Secao 6.2: o denominador sao so as consultas que deveriam ter acontecido e ja tem resultado;
  // canceladas (pelo paciente ou pela clinica) ficam fora, mesmo existindo no mes.
  it("canceladas existem no mes mas ficam fora do denominador (so realizadas + faltas)", () => {
    const result = operational({ completed: 8, noShow: 2, cancelledByPatient: 5, cancelledByClinic: 3, withoutOutcome: 4 });
    expect(result.absenteeism).toEqual({ noShow: 2, expected: 10, percent: 20, withoutOutcome: 4 });
    expect(result.cancellations).toEqual({ byPatient: 5, byClinic: 3 });
  });

  it("sem base (nenhuma consulta com resultado): percent nulo, nunca zero inventado", () => {
    expect(operational({ withoutOutcome: 2 }).absenteeism).toEqual({
      noShow: 0,
      expected: 0,
      percent: null,
      withoutOutcome: 2,
    });
  });

  it("nenhuma falta com base: 0 por cento (e um zero verdadeiro)", () => {
    expect(operational({ completed: 10 }).absenteeism.percent).toBe(0);
  });
});

describe("cancelamentos", () => {
  it("separados por quem cancelou", () => {
    expect(operational({ cancelledByPatient: 4, cancelledByClinic: 1 }).cancellations).toEqual({
      byPatient: 4,
      byClinic: 1,
    });
  });
});

describe("giro de estoque", () => {
  it("reposicoes do mes, no total e por item", () => {
    const result = operational({
      restocksByItem: [
        { itemId: "i1", name: "Resina", restocks: 2 },
        { itemId: "i2", name: "Luvas", restocks: 1 },
      ],
    });
    expect(result.stockTurnover).toEqual({
      restocks: 3,
      byItem: [
        { itemId: "i1", name: "Resina", restocks: 2 },
        { itemId: "i2", name: "Luvas", restocks: 1 },
      ],
    });
  });

  it("sem reposicao: zero e lista vazia", () => {
    expect(operational().stockTurnover).toEqual({ restocks: 0, byItem: [] });
  });
});

describe("taxa de retorno", () => {
  it("pacientes que voltaram / pacientes atendidos no mes", () => {
    expect(operational({ patients: { attended: 40, returning: 14 } }).returnRate).toEqual({
      attendedPatients: 40,
      returningPatients: 14,
      percent: 35,
    });
  });

  it("sem paciente atendido: percent nulo", () => {
    expect(operational().returnRate).toEqual({ attendedPatients: 0, returningPatients: 0, percent: null });
  });

  it("so a contagem, nunca quem sao os pacientes", () => {
    expect(Object.keys(operational({ patients: { attended: 3, returning: 1 } }).returnRate).sort()).toEqual([
      "attendedPatients",
      "percent",
      "returningPatients",
    ]);
  });
});

describe("NPS (so de mes encerrado e com 5 respostas ou mais)", () => {
  const ratings = (responses, promoters, detractors) => ({ responses, promoters, detractors });

  it("mes encerrado: % de 9-10 menos % de 0-6 (10 respostas, 6 e 2 -> 40)", () => {
    expect(operational({ ratings: ratings(10, 6, 2) }).nps).toEqual({
      responses: 10,
      score: 40,
      promoters: 6,
      detractors: 2,
    });
  });

  it("vai de -100 a 100 e arredonda", () => {
    expect(operational({ ratings: ratings(6, 6, 0) }).nps.score).toBe(100);
    expect(operational({ ratings: ratings(6, 0, 6) }).nps.score).toBe(-100);
    expect(operational({ ratings: ratings(12, 7, 2) }).nps.score).toBe(42); // 41,67
    expect(operational({ ratings: ratings(7, 3, 4) }).nps.score).toBe(-14); // -14,29
  });

  it("neutros (7 e 8) contam nas respostas mas nao no numerador", () => {
    expect(operational({ ratings: ratings(10, 0, 0) }).nps.score).toBe(0);
  });

  it(`com menos de ${NPS_MIN_RESPONSES} respostas: so a contagem, sem nota, promotores nem detratores`, () => {
    expect(operational({ ratings: ratings(4, 4, 0) }).nps).toEqual({
      responses: 4,
      score: null,
      promoters: null,
      detractors: null,
    });
    expect(operational({ ratings: ratings(5, 5, 0) }).nps.score).toBe(100); // 5 ja basta
    expect(operational({ ratings: ratings(0, 0, 0) }).nps).toMatchObject({ responses: 0, score: null });
  });

  it("MES ABERTO: so a contagem, mesmo com muitas respostas (nao da para deduzir a nota de ninguem)", () => {
    const open = operational({ ratings: ratings(20, 15, 1) }, MARCH_END);
    expect(open.nps).toEqual({ responses: 20, score: null, promoters: null, detractors: null });
  });

  it("o mes fecha exatamente na meia-noite local do mes seguinte", () => {
    const at = (now) =>
      computeOperational(raw({ ratings: ratings(10, 6, 2) }), { monthEnd: MARCH_END, now: new Date(now) }).nps.score;
    expect(at("2030-04-01T02:59:59Z")).toBeNull();
    expect(at("2030-04-01T03:00:00Z")).toBe(40);
  });
});

describe("financeiros", () => {
  const fin = (overrides = {}) =>
    computeFinancial({
      incomeCents: 0,
      expenseCents: 0,
      fixedExpenseCents: 0,
      marketingCents: 0,
      missingIncomeCount: 0,
      patients: { attended: 0, returning: 0 },
      ...overrides,
    });

  it("gastos fixos e variaveis separados: a soma e o total de gastos; lucro, ROI e CAC usam o total", () => {
    const result = fin({
      incomeCents: 1000000,
      expenseCents: 400000,
      fixedExpenseCents: 150000,
      marketingCents: 100000,
      patients: { attended: 4, returning: 2 },
    });
    expect(result).toMatchObject({
      expenseCents: 400000,
      fixedExpenseCents: 150000,
      variableExpenseCents: 250000,
      profitCents: 600000,
      roiCentsPerReal: 150,
      cacCents: 50000,
    });
    expect(result.fixedExpenseCents + result.variableExpenseCents).toBe(result.expenseCents);
  });

  it("receita, gastos e lucro (receita menos gastos)", () => {
    expect(fin({ incomeCents: 1000000, expenseCents: 400000 })).toMatchObject({
      revenueCents: 1000000,
      expenseCents: 400000,
      profitCents: 600000,
    });
  });

  it("ROI = lucro / gastos, em centavos por real (150 = R$ 1,50 por R$ 1)", () => {
    expect(fin({ incomeCents: 1000000, expenseCents: 400000 }).roiCentsPerReal).toBe(150);
  });

  it("prejuizo: lucro e ROI negativos", () => {
    const result = fin({ incomeCents: 100000, expenseCents: 400000 });
    expect(result.profitCents).toBe(-300000);
    expect(result.roiCentsPerReal).toBe(-75);
  });

  it("sem gastos: ROI nulo (nunca divisao por zero), mas o lucro existe", () => {
    const result = fin({ incomeCents: 50000 });
    expect(result.roiCentsPerReal).toBeNull();
    expect(result.profitCents).toBe(50000);
  });

  it("o ROI arredonda para inteiro e nunca vira -0", () => {
    expect(fin({ incomeCents: 400000, expenseCents: 400000 }).roiCentsPerReal).toBe(0);
    expect(Object.is(fin({ incomeCents: 400000, expenseCents: 400000 }).roiCentsPerReal, -0)).toBe(false);
    expect(fin({ incomeCents: 1000, expenseCents: 3000 }).roiCentsPerReal).toBe(-67); // -66,67
  });

  it("pacientes novos = atendidos - os que voltaram; CAC = divulgacao / novos", () => {
    const result = fin({ marketingCents: 85000, patients: { attended: 40, returning: 30 } });
    expect(result.newPatients).toBe(10);
    expect(result.marketingCents).toBe(85000);
    expect(result.cacCents).toBe(8500);
  });

  it("CAC arredonda para centavo inteiro", () => {
    expect(fin({ marketingCents: 1000, patients: { attended: 3, returning: 0 } }).cacCents).toBe(333);
  });

  it("sem paciente novo: CAC nulo", () => {
    const result = fin({ marketingCents: 85000, patients: { attended: 5, returning: 5 } });
    expect(result.newPatients).toBe(0);
    expect(result.cacCents).toBeNull();
  });

  it("sem gasto de divulgacao mas com paciente novo: CAC zero, com marketingCents zero", () => {
    const result = fin({ patients: { attended: 4, returning: 1 } });
    expect(result).toMatchObject({ marketingCents: 0, newPatients: 3, cacCents: 0 });
  });

  it("repassa quantas consultas realizadas estao sem valor (a receita pode estar incompleta)", () => {
    expect(fin({ missingIncomeCount: 3 }).missingIncomeCount).toBe(3);
  });

  it("o formato e exatamente o do contrato", () => {
    expect(Object.keys(fin()).sort()).toEqual(
      [
        "cacCents",
        "expenseCents",
        "fixedExpenseCents",
        "marketingCents",
        "missingIncomeCount",
        "newPatients",
        "profitCents",
        "revenueCents",
        "roiCentsPerReal",
        "variableExpenseCents",
      ].sort(),
    );
  });
});

import { CLINIC_TIME_ZONE } from "../config/scheduling.policy.js";

// Conversoes entre instantes (UTC) e data/hora local da clinica, so com Intl: sem dependencia e
// sem fixar "-03:00" (o fuso vem da politica). Datas locais sao textos "AAAA-MM-DD".

const DAY_MS = 24 * 60 * 60 * 1000;
const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: CLINIC_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function localParts(date) {
  const parts = {};
  for (const { type, value } of formatter.formatToParts(date)) parts[type] = Number(value);
  return parts;
}

// Diferenca (local - UTC) em ms no instante dado.
function offsetMs(date) {
  const p = localParts(date);
  const localAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return localAsUtc - Math.floor(date.getTime() / 1000) * 1000;
}

const pad = (value) => String(value).padStart(2, "0");

export function isValidDateString(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

// Data local da clinica ("AAAA-MM-DD") em que o instante cai.
export function clinicDateOf(date) {
  const p = localParts(date);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

// "HH:MM" local da clinica.
export function clinicTimeOf(date) {
  const p = localParts(date);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

// Instante UTC em que o relogio da clinica marca `minuteOfDay` na data local informada.
export function clinicLocalToUtc(dateString, minuteOfDay) {
  const [year, month, day] = dateString.split("-").map(Number);
  const naive = Date.UTC(year, month - 1, day, 0, minuteOfDay);
  // Duas passadas cobrem a troca de offset (horario de verao), caso o fuso volte a ter.
  const first = naive - offsetMs(new Date(naive));
  return new Date(naive - offsetMs(new Date(first)));
}

export function addDays(dateString, days) {
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day) + days * DAY_MS);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

// Diferenca em dias inteiros (to - from).
export function daysBetween(from, to) {
  const toMs = (value) => {
    const [year, month, day] = value.split("-").map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toMs(to) - toMs(from)) / DAY_MS);
}

// 0 = domingo ... 6 = sabado, do dia local informado.
export function weekdayOf(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

// Mes local "AAAA-MM": o primeiro dia do mes e o primeiro dia do mes seguinte, em datas locais
// "AAAA-MM-DD" (intervalo [first, next)).
export function monthBounds(month) {
  const [year, number] = month.split("-").map(Number);
  const next = number === 12 ? `${year + 1}-01-01` : `${year}-${pad(number + 1)}-01`;
  return { first: `${month}-01`, next };
}

// O mes anterior ("2030-01" para "2030-02"; "2029-12" para "2030-01").
export function previousMonthOf(month) {
  const [year, number] = month.split("-").map(Number);
  return number === 1 ? `${year - 1}-12` : `${year}-${pad(number - 1)}`;
}

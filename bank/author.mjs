// Editor only. A pair shares its learning objective and feedback strategy.
// Correct labels live here as text. Only the exchange file uses zero-based indices.
export const points = (x, y, values, kind = 'points') => ({ x, y, kind, points: values });

export function pair(p, name, skill, difficulty, step, error, A, B, meta = {}) {
  return { p, name, skill, difficulty, step, error, A, B, ...meta };
}

export const number = (q, unit, value, solution, extras = {}) =>
  ({ t: 'number', q, unit, value: String(value), solution, places: null, ...extras });

export const single = (q, answer, other, solution, extras = {}) =>
  ({ t: 'single', q, yes: [answer], no: other, solution, ...extras });

// Both conclusions appear twice. A correct conclusion alone is insufficient.
export function explain(q, [claim, reason, trap], [alternative, first, second], solution) {
  return single(q, claim + '. ' + reason, [
    claim + '. ' + trap, alternative + '. ' + first, alternative + '. ' + second
  ], solution);
}

export const multi = (q, yes, no, solution, extras = {}) =>
  ({ t: 'multi', q, yes, no, solution, ...extras });

export const match = (q, pairs, solution, extras = {}) =>
  ({ t: 'match', q, pairs, solution, ...extras });

export const order = (q, sequence, solution, extras = {}) =>
  ({ t: 'order', q, sequence, solution, ...extras });

export function check(item, ...related) {
  return { ...item, mode: 'chapter', related };
}

// A practical is deliberately outside the assessment for its theoretical paragraph.
export function lab(n, reading, conclusion) {
  return [reading, conclusion].map((item, index) => ({
    ...item, mode: 'lab', lab: n, role: index === 0 ? 'reading' : 'conclusion'
  }));
}

export function labCheck(item, ...labs) {
  return { ...item, mode: 'chapter', labs };
}

// A compact way to author two independent data sets for the same experiment.
export function duo(A, B, build) {
  return [build(...A), build(...B)];
}
export const decimal = n => String(n).replace('.', ',');

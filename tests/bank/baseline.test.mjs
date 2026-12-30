// Audit the published snapshot only. Do not load app.js, DOM or network code.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
const revision = '51ee712fac4a862b36a21612af54b89828c06865';

function snapshot(file, expected) {
  const local = new URL(file, root);
  const git = (...args) => execFileSync('git', args, { cwd: fileURLToPath(root), encoding: 'utf8' });
  const src = existsSync(local) && git('hash-object', file).trim() === expected
    ? readFileSync(local, 'utf8')
    : git('show', revision + ':' + file);
  assert.equal(execFileSync('git', ['hash-object', '--stdin'], { input: src, encoding: 'utf8' }).trim(), expected);
  return src;
}

const window = {};
runInNewContext(snapshot('questions.js', '49cc02c4596b38344209f22f041c9bce21aa56bb'),
  { window, atob, TextDecoder }, { timeout: 1500 });
const { paragraphs, questions } = structuredClone(window.PhysicsBank.getAll());
const renderer = snapshot('canvas-renderer.js', '839b35454d7370f3e867baaf32afd4f31de829a7');
const types = ['single', 'multi', 'match', 'number', 'order'];
const structure = [
  [2,1,1,2,0,1], [4,1,0,1,0,1], [4,1,0,1,0,1],
  [3,1,1,1,0,1], [3,1,1,1,0,1], [2,1,1,1,1,0],
  [3,1,1,1,0,1], [3,1,1,1,0,1], [4,1,0,1,0,1],
  [3,0,1,1,1,1], [4,1,1,0,0,0], [2,1,1,1,1,1],
  [4,1,1,0,0,0], [1,1,1,2,1,1], [4,1,1,0,0,1]
];
const normal = s => s.normalize('NFKC').toLowerCase().replaceAll('ё','е').replace(/\s+/g,' ').trim();

test('main 51ee712 · 15 меток и 90 разных заданий, виды и количество по §', () => {
  assert.equal(Object.keys(paragraphs).length, 15);
  assert.equal(questions.length, 90);
  assert.equal(new Set(questions.map(q => normal(q.q))).size, 90);
  for (const [i, target] of structure.entries()) {
    const group = questions.filter(q => q.p === i + 1);
    assert.ok(paragraphs[i+1].startsWith('§ ' + (i+1) + '.'));
    assert.deepEqual(group.map(q => q.id), Array.from({length: 6}, (_, n) => 6*i+n+1));
    assert.deepEqual([...types.map(t => group.filter(q => q.t === t).length),
      group.filter(q => q.diag).length], target);
  }
});

test('main 51ee712 · варианты внутри задания различимы, 12 рисунков определены', () => {
  const diagrams = new Set();
  for (const row of questions) {
    for (const column of [row.o, row.items, row.left, row.right].filter(Boolean)) {
      assert.equal(new Set(column.map(normal)).size, column.length, String(row.id));
    }
    if (row.t === 'match') assert.deepEqual([row.left.length, row.right.length], [4,4]);
    if (row.t === 'order') assert.equal(row.items.length, 4);
    if (row.diag) {
      diagrams.add(row.diag);
      assert.ok(renderer.includes('diagId === "' + row.diag + '"'), row.diag);
    }
  }
  assert.equal(diagrams.size, 12);
});

// One prediction from the physical data for each numerical task, no answer search.
// All results happen to terminate within four decimal places in the stated units.
// q45 uses the peak in canvas-renderer.js. q81 is dimensionless.
const physics = new Map([
  [2, [30 / 15, 'Гц']], [3, [32 / (4 * 2), 'см']],
  [10, [Math.sqrt(10 / 0.10), 'рад/с']], [13, [2 * 4, 'Гц']],
  [21, [25 / 1.25, 'м/с']], [28, [1500 * 0.4 / 2, 'м']],
  [34, [440 * 2, 'Гц']], [39, [Math.sqrt(4e-6 * 50**2 / 0.010), 'А']],
  [45, [100**2 / (2 * 50), 'Вт']], [50, [220 * (150 / 600), 'В']],
  [55, [10**2, 'раз']], [69, [3e8 * 200e-6 / 2 / 1000, 'км']],
  [80, [600 / 1.5, 'нм']], [81, [3e8 / 2e8, '']]
]);

test('main 51ee712 · расчёт и единицы всех 14 числовых ответов по правилам app.js', () => {
  const rows = questions.filter(q => q.t === 'number');
  assert.deepEqual(rows.map(q => q.id), [...physics.keys()]);
  for (const q of rows) {
    const [value, unit] = physics.get(q.id);
    assert.equal(q.unit, unit);
    const answer = Number(value.toFixed(4));
    assert.ok(Math.abs(answer - value) < 1e-9);
    const input = ['PH11_HASH_2026_V2', q.id, q.t, answer].join('::');
    assert.ok(createHash('sha256').update(input, 'utf8').digest('hex') === q.h, 'id ' + q.id);
  }
});

test('Условия из 90 исходных записей не попали в новый банк после замены чисел', async () => {
  const { records } = await import('../../bank/index.mjs');
  const { compare } = await import('./compare.mjs');
  const pattern = s => normal(s).replace(/[−+-]?\d+(?:[.,]\d+)?/gu,' # ')
    .replace(/[^\p{L}#]+/gu,' ').trim();
  const old = new Set(questions.map(q=>pattern(q.q)));
  const bank=records();
  for (const r of bank) assert.ok(!old.has(pattern(r.q)),r.family);
  const result=compare(bank,questions);
  assert.equal(result.otherRows,90);
  for (const k of ['visible','stem','pattern']) assert.equal(result.counts[k],0,k);
  console.log('Сравнение с исходными заданиями',result.counts);
});

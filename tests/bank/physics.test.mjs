import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replay } from './replay.mjs';
import { records } from '../../bank/index.mjs';
import { readdirSync } from 'node:fs';

const cases = new Map();
const dir = new URL('./proofs/',import.meta.url);
for (const file of readdirSync(dir).filter(f => f.endsWith('.mjs'))) {
  const grade = Number(file.split('-')[0]);
  const { default: proofs } = await import(new URL(file,dir));
  for (const [name, check] of Object.entries(proofs)) {
    const id = grade + '/' + name;
    assert.ok(!cases.has(id), id);
    cases.set(id,check);
  }
}
const rows = records().filter(r => r.grade !== 11 || r.p !== 1 || r.mode !== 'section');
const nameOf = r => r.grade + '/' + r.family.split('-').slice(3).join('-');

test('Для каждой новой пары есть отдельная проверка смысла или физического расчёта', () => {
  assert.deepEqual(new Set(rows.map(nameOf)), new Set(cases.keys()));
});

for (const grade of new Set(rows.map(r => r.grade))) {
  const group = rows.filter(r => r.grade === grade);
  test(grade + ' класс · независимая проверка и намеренная порча ' + group.length + ' ответов', () => {
    const problems = [];
    for (const r of group) {
      const check = cases.get(nameOf(r));
      const wrong = r.t === 'number' ? String(+r.key + Math.max(1,Math.abs(+r.key)*0.1)) :
        r.t === 'single' ? (r.key+1)%r.o.length :
        r.t === 'multi' ? r.key.slice(1) : r.key.slice(1).concat(r.key[0]);
      try {
        check(r);
        assert.throws(() => check({...r,key:wrong}), assert.AssertionError);
      } catch (error) {
        problems.push(r.family + '/' + r.form + ' ' + error.message + ' — ' + r.q);
      }
    }
    assert.ok(!problems.length,problems.join('\n'));
  });
}

test('Повторное решение через JSON после перестановок, отклонение других ответов и единиц', () => {
  const result = replay(rows,r=>cases.get(nameOf(r)));
  assert.equal(result.numbers,rows.filter(r=>r.t==='number').length);
  assert.ok(result.shuffled > 0 && result.rejected > rows.length);
  console.log('Повторная проверка, кроме первого комплекта',result);
});

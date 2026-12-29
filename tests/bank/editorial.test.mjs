import { test } from 'node:test';
import assert from 'node:assert/strict';
import { records } from '../../bank/index.mjs';
import { correctText, exchange, question } from '../../bank/records.mjs';

const rows = records();
const normalize = text => text.toLowerCase().normalize('NFC').replaceAll('ё','е')
  .replace(/[+−-]?\d+(?:[,.]\d+)?/gu,' # ')
  .replace(/[^\p{L}#]+/gu,' ').trim();

test('Шаблон условия с заменёнными числами не переходит из одной пары в другую', () => {
  const seen = new Map();
  for (const r of rows) {
    const s = normalize(r.q);
    if (seen.has(s)) assert.equal(seen.get(s),r.family,r.q);
    seen.set(s,r.family);
  }
});

test('Нет подсказки длиной единственного ответа, скрытых переносов и хвостов вычислений', () => {
  for (const r of rows) {
    if (r.t === 'single') {
      const others = r.o.filter((_,i) => i !== r.key);
      assert.ok(r.o[r.key].length <= Math.max(...others.map(s=>s.length))*1.45, r.family+'/'+r.form);
    }
    for (const s of [r.q, r.error, r.solution, r.step, r.skill,
      ...['o','left','right','items'].flatMap(k => r[k] ?? [])]) {
      assert.equal(s,s.trim(),r.family);
      assert.doesNotMatch(s, /\u00ad|\u200b|\u202e|\bInfinity\b|\d[,.]\d{9}|\d\.\d+\b/u,r.family + ' ' + s);
    }
  }
});

test('После обмена редакторские ответы восстанавливаются в текстах и единицах обеих форм', () => {
  for (const r of rows) {
    const clone = JSON.parse(JSON.stringify(exchange(r)));
    assert.deepEqual(correctText(clone),correctText(r));
    for (const key of ['book','p','t','q','o','items','left','right','unit','graph'])
      assert.deepEqual(clone[key], question(r)[key], r.id + '/' + key);
    if (r.t === 'number') assert.equal(String(Number(clone.key)),clone.key,r.id);
  }
});

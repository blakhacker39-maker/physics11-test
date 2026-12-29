import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { records, select, source } from '../../bank/index.mjs';
import { expand, exchange, question } from '../../bank/records.mjs';

const rows = records();
const cli = new URL('../../bank/export.mjs',import.meta.url).pathname;
const run = (...args) => JSON.parse(execFileSync(process.execPath,[cli,...args],{encoding:'utf8',maxBuffer:16e6}));

test('9-й класс, дополнительное чтение на с. 104 выдаётся только самостоятельно', () => {
  const graded = select(rows,{grade:9,chapter:2});
  assert.deepEqual(new Set(graded.map(r=>r.p)),new Set([15,16,17,18,19,20,21,23,24]));
  assert.equal(select(rows,{grade:9,p:22}).length,0);
  const extra = select(rows,{optional:true});
  assert.ok(extra.length >= 4);
  assert.ok(extra.every(r=>r.grade===9 && r.p===22 && r.page===104 && r.status==='optional'));
  assert.deepEqual(run('review','--optional'),extra.map(exchange));
  assert.deepEqual(run('review','--grade','9','--chapter','2'),graded.map(exchange));
  for (const form of ['A','B'])
    assert.deepEqual(run('student','--grade','9','--p','22','--form',form,'--optional'),
      extra.filter(r=>r.form===form).map(question));
  for (const options of [['--p','22'],['--p','21','--optional'],['--check','--optional'],['--labs','--optional']])
    assert.notEqual(spawnSync(process.execPath,[cli,'review','--grade','9',...options]).status,0);
});

test('Дополнительный параграф не попадает в итог как основной или связанный', () => {
  const item=source[9].find(s=>s.p===21 && s.mode!=='chapter');
  assert.ok(item);
  for (const [p,related] of [[22,[]],[21,[22]]])
    assert.throws(()=>expand(9,{...item,p,mode:'chapter',related}),/Out of scope|Unverified/);
  for (const r of rows.filter(r=>r.grade===9 && r.mode!=='section'))
    assert.ok(![r.p,...r.related].includes(22));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { records } from '../../bank/index.mjs';
import { exchange, question, reviewAfterSubmission } from '../../bank/records.mjs';
import { originalScope } from '../../bank/sets/11-01-15.mjs';

const all = records();
const script = fileURLToPath(new URL('../../bank/export.mjs',import.meta.url));
const run = (...args) => spawnSync(process.execPath, [script,...args], {encoding:'utf8'});
const args = ['--set','11-01-15'];
const exported = (...flags) => {
  const x = run(...flags);
  assert.equal(x.status,0,x.stderr);
  return JSON.parse(x.stdout);
};

const tally = list => {
  const counts = {};
  for (const field of list) counts[field] = (counts[field]??0)+1;
  return counts;
};

test('§§ 1–15 · на каждой позиции формы A и B проверяют один навык при одинаковой нагрузке по плану', () => {
  const chosen = originalScope(all);
  assert.equal(chosen.length,60);
  assert.equal(new Set(chosen.map(r=>r.id)).size,60);
  assert.equal(new Set(chosen.map(r=>r.family)).size,30);
  assert.deepEqual(originalScope([...all].reverse()),chosen);
  const sizes = [];
  for (const [index,form] of ['A','B'].entries()) {
    const rows = originalScope(all,form);
    assert.deepEqual(rows,chosen.filter((_,i)=>i%2===index));
    assert.ok(rows.every(r => r.form===form && r.grade===11 && r.mode==='section' &&
      r.status==='verified' && r.isbn==='978-985-03-3623-1' && !r.related.length));
    assert.deepEqual(rows.map(r=>r.p),Array.from({length:30},(_,i)=>1+Math.floor(i/2)));
    assert.deepEqual(tally(rows.map(r=>r.t)),{single:10,multi:4,number:10,match:3,order:3});
    assert.deepEqual(tally(rows.map(r=>r.role)),{apply:12,reason:12,connect:6});
    assert.deepEqual(tally(rows.map(r=>r.difficulty)),{1:4,2:23,3:3});
    assert.deepEqual(tally(rows.filter(r=>r.t==='multi').map(r=>r.key.length)),{2:2,3:2});
    assert.deepEqual(tally(rows.filter(r=>r.t==='number').map(r=>r.places)),{null:9,1:1});
    const graphs = rows.flatMap(r=>r.graph??[]);
    assert.deepEqual(tally(graphs.map(g=>g.kind)),{points:6,line:2,bars:1});
    assert.equal(graphs.flatMap(g=>g.points).length,39);
    const text = rows.map(question).flatMap(r=>[r.q,...['o','left','right','items']
      .flatMap(k=>r[k]??[]),r.unit,r.graphText].filter(Boolean)).join(' ');
    sizes.push({chars:text.length, words:text.split(/\s+/u).length});
  }
  for (let i=0;i<60;i+=2) {
    const [a,b] = chosen.slice(i,i+2);
    for (const k of ['family','skill','page','role','t','criteria','difficulty','unit','places'])
      assert.equal(a[k],b[k],a.id+'/'+k);
    assert.notDeepEqual(question(a).q+JSON.stringify(a.graph),question(b).q+JSON.stringify(b.graph));
  }
  // Keep reading loads close even when numbers, graph tables and labels change.
  for (const field of ['chars','words']) {
    const [a,b]=sizes.map(s=>s[field]);
    assert.ok(Math.abs(a-b)<=Math.min(a,b)*0.03,field+' '+a+'/'+b);
  }
});

test('§§ 1–15 · выгрузка по списку не подменяет основную выборку и разделяет ключи и условия', () => {
  const editor = exported('editor',...args);
  assert.deepEqual(editor, originalScope(all));
  assert.deepEqual(exported('review',...args),editor.map(exchange));
  for (const form of ['A','B']) {
    const rows = editor.filter(r=>r.form===form);
    const student = exported('student',...args,'--form',form);
    assert.deepEqual(student,rows.map(question));
    assert.doesNotMatch(JSON.stringify(student),/"(?:key|skill|step|solution|answer|criteria|error|difficulty|family|role)":/u);
    const ids = student.map(r=>r.id).reverse();
    assert.deepEqual(reviewAfterSubmission(rows,{state:'active',questionIds:ids}),[]);
    const review = reviewAfterSubmission(rows,{state:'submitted',questionIds:ids});
    assert.deepEqual(review.map(r=>r.id),ids);
    assert.throws(()=>reviewAfterSubmission(rows,{
      state:'submitted',questionIds:[editor.find(r=>r.form!==form).id]
    }));
  }
});

test('§§ 1–15 · пропущенная, смешанная, непроверенная или устаревшая пара останавливает выпуск обеих форм', () => {
  const rows = originalScope(all);
  const first = rows[0], second = rows[1];
  for (const bad of [
    rows.slice(0,-1), [...rows,first], [first,first,...rows.slice(2)],
    ...[{book:'other'}, {p:2}, {grade:10}, {form:'C'}, {status:'optional'}, {mode:'chapter'},
        {family:first.family+'-v9'}, {skill:'Иной навык'}, {difficulty:3}, {unit:'с'},
        {places:0}, {related:[2]}, {lab:1}, {id:rows[2].id}, {id:second.id}]
      .map(change=>[{...first,...change},...rows.slice(1)])
  ]) {
    for (const form of [undefined,'A','B']) assert.throws(()=>originalScope(bad,form));
  }
  assert.throws(()=>originalScope(rows,'AB'));
});

test('§§ 1–15 · неизвестные наборы и несовместимые флаги дают пустой стандартный вывод', () => {
  for (const flags of [
    ['student',...args], ['student',...args,'--form','AB'],
    ['review',...args,'--form','A'], ['editor',...args,...args],
    ['review','--set','11-01-16'], ['review','--set='],
    ...[['--grade','11'],['--check'],['--chapter','1'],['--optional'],['--labs'],['--lab','3'],['--p','2']]
      .map(filter=>['review',...args,...filter])
  ]) {
    const result=run(...flags);
    assert.notEqual(result.status,0);
    assert.equal(result.stdout,'');
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { records } from '../../bank/index.mjs';
import { question } from '../../bank/records.mjs';
import { compare } from './compare.mjs';

const rows=records();
const none={visible:0,stem:0,pattern:0,similar:0};
const script=fileURLToPath(new URL('./compare.mjs',import.meta.url));

test('Между разными семействами нет совпадений полных заданий, условий и числовых шаблонов', () => {
  const report=compare(rows);
  for (const k of ['visible','stem','pattern']) assert.equal(report.counts[k],0,k);
  assert.equal(report.within,true);
  assert.equal(report.bankRows,rows.length);
  console.log('Сравнение разных семейств',report.counts);
});

test('Совпадения опознаются без ключей после перестановки списков во всех форматах', () => {
  const publicData=rows.map(r=>{
    const item=question(r);
    for (const k of ['o','left','items']) item[k]?.reverse();
    if (item.right) item.right.push(item.right.shift());
    return {...item,q:'  '+item.q.replaceAll(' ','  ')+'  '};
  });
  const report=compare(rows,publicData);
  assert.equal(report.counts.visible,rows.length);
  assert.equal(report.within,false);
  assert.ok(report.hits.filter(p=>p.kind==='visible').every(p=>p.bank===p.other));
  assert.equal(report.counts.stem,0);
});

test('Изменение оси, точки, единицы, варианта или знака отличается от совпадения видимого задания', () => {
  const original=question(rows.find(r=>r.graph&&r.t==='number'));
  const altered=structuredClone(original.graph);
  altered.points[1][1]+=1;
  const diffs=[
    {graph:altered},{graph:{...original.graph,x:original.graph.y}},
    {unit:'мкВ'}, {q:original.q}, {scheme:'другая схема'}
  ].map((diff,i)=>i===3?diff:{...original,...diff});
  const result=compare([original],diffs);
  assert.deepEqual(result.counts,{...none,stem:diffs.length});
  const simple={q:'Какова сила тока при заданном напряжении?',t:'number',unit:'мА'};
  assert.equal(compare([simple],[{...simple,unit:'МА'}]).counts.stem,1);
  const pick=question(rows.find(r=>r.t==='single'));
  const options=[...pick.o];
  options[0]='Другой вариант';
  assert.equal(compare([pick],[{...pick,o:options}]).counts.stem,1);
  const text={q:'Метка движется со скоростью 3,5 м/с под углом −30° к оси Ox. Найдите её проекцию скорости на Oy.'};
  const tests=[{q:text.q.replace('−30','+30')},{q:text.q.replace('3,5','1,4')},
    {q:text.q.replace('её','ее')},{q:text.q.replace('3,5','3.5').replace('−','-')}];
  assert.deepEqual(compare([text],tests).counts,{...none,stem:1,pattern:3});
});

test('Кандидаты на чтение не превращаются в автоматический запрет, нет зависимости от внешних id', () => {
  const a={q:'По графику найдите путь тележки за весь интервал наблюдения от начала движения до остановки.'};
  const b={q:a.q.replace('тележки','поезда'),id:'внешний номер',key:'служебный текст',family:'проверка'};
  const c={q:'Найдите массу тележки по значениям силы и ускорения на другом участке.'};
  const comparison=compare([a],[c,b]);
  assert.deepEqual(comparison.counts,{...none,similar:1});
  assert.equal(comparison.hits[0].other,2);
  assert.ok(comparison.hits[0].score>=0.6);
  assert.doesNotMatch(JSON.stringify(comparison),/[а-яё]/iu);
  assert.throws(()=>compare([a],[]));
  assert.throws(()=>compare([a],[{q:' '}]));
  assert.throws(()=>compare([a],[{key:'Вместо вопроса'}]));
});

test('Локальная команда выводит только результаты сравнения и отклоняет нечитаемые данные', () => {
  const res=spawnSync(process.execPath,[script,'--within'],{encoding:'utf8'});
  assert.equal(res.status,0);
  assert.equal(JSON.parse(res.stdout).bankRows,rows.length);
  assert.equal(res.stderr,'');
  // A JavaScript file is not a JSON array. It must not be evaluated or echoed.
  const bad=spawnSync(process.execPath,[script,script],{encoding:'utf8'});
  assert.notEqual(bad.status,0);
  assert.equal(bad.stdout,'');
  assert.doesNotMatch(bad.stderr,/node:|compare\.mjs|import |SyntaxError/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { source, select, records } from '../../bank/index.mjs';
import { correctText, exchange, expand, question, reviewAfterSubmission } from '../../bank/records.mjs';

const all = records();
const task = t => all.find(r=>r.t===t);
const graded = id => ({state:'submitted',questionIds:[id]});
const run = (...args) => spawnSync(process.execPath,
  [fileURLToPath(new URL('../../bank/export.mjs',import.meta.url)),...args],
  {encoding:'utf8',maxBuffer:16*1024*1024});
const sameFields = (obj, names, ctx) => assert.deepEqual(Object.keys(obj).sort(),names.sort(),ctx);
const parts = {single:['o'],multi:['o'],number:['unit'],order:['items'],match:['left','right']};

test('Каждое поле редакторского обмена по № 39, в том числе итог, опыты и отдельное чтение', () => {
  const reviewed = new Set();
  for (const [flags,filter] of [
    [[],{}],[['--labs'],{mode:'lab'}],[['--check'],{mode:'chapter'}],[['--optional'],{optional:true}]
  ]) {
    const result = run('review',...flags);
    assert.equal(result.status,0,result.stderr);
    const received = JSON.parse(result.stdout);
    const originals = select(all,filter);
    assert.equal(received.length,originals.length);
    for (const [i, r] of originals.entries()) {
      const data = received[i];
      const names = ['book','p','page','family','form','role','t','skill','q','key','step',...parts[r.t]];
      if (r.graph) names.push('graph');
      if (r.mode==='lab') names.push('lab');
      if (r.mode==='chapter') names.push('final');
      if (r.related.length) names.push('also');
      sameFields(data,names,r.id);
      for (const name of names)
        assert.deepEqual(data[name],r[{final:'chapter',also:'related'}[name]??name],r.id+'/'+name);
      assert.ok(!reviewed.has(r.id),r.id);
      reviewed.add(r.id);
    }
  }
  assert.equal(reviewed.size,all.length);
});

test('Отдельный список ученических полей для каждого формата и числовые пары точек', () => {
  const note = {key:'Служебная заметка для редактора'};
  for (const r of all) {
    const out = question({...r,teacher:note, ...(r.t!=='number'?{unit:note}:{}),
      ...(r.graph?{graph:{...r.graph,comment:note,points:r.graph.points.map(p=>[...p,note])}}:{})});
    const names = ['id','grade','book','p','t','q',...parts[r.t]];
    if (r.graph) names.push('graph','graphText');
    sameFields(out,names,r.id);
    assert.doesNotMatch(JSON.stringify(out),/Служебная заметка|"(?:key|step|skill|answer|error|solution|criteria|yes|no)":/u,r.id);
    for (const field of names.filter(k=>k!=='graphText')) assert.deepEqual(out[field],r[field],r.id);
    if (r.graph) {
      const [heading,...lines] = out.graphText.split('\n');
      assert.deepEqual(heading.split(' | '),[r.graph.x,r.graph.y]);
      const pairs=lines.map(s=>s.split(' | ').map(num=>Number(num.replace(',','.'))));
      assert.deepEqual(pairs,r.graph.points,r.id);
    }
  }
  const r = all.find(r=>r.graph);
  for (const invalid of [
    {...r,q:note}, {...r,graph:{...r.graph,x:note}},
    {...r,graph:{...r.graph,points:[[1,2],[3,note]]}},
    {...r,graph:{...r.graph,kind:'answer'}},
    {...task('number'),unit:note}, {...task('single'),o:[note]}, {...task('order'),items:[note]},
    {...task('match'),right:[note]}, {...task('multi'),o:[,'label']}
  ]) assert.throws(()=>question(invalid),TypeError);
});

test('Неподходящее издание, допуск, режим и попавшая в итог дополнительная тема блокируют выдачу', () => {
  const r = all[0];
  const opt = select(all,{optional:true})[0];
  const final = select(all,{mode:'chapter',grade:9,chapter:2})[0];
  for (const item of [
    ...['hold','draft','optional',undefined,null].map(status=>({...r,status})),
    {...r,page:r.page+1},{...r,book:'another-book'},{...r,mode:'other'},
    {...opt,status:'verified'}, {...opt,mode:'chapter'}, {...final,related:[opt.p]}
  ]) {
    assert.throws(()=>question(item));
    assert.throws(()=>exchange(item));
    assert.throws(()=>reviewAfterSubmission([item],graded(item.id)));
  }
  for (const change of [{mode:'another'},{related:[2]},{mode:'chapter',related:[1]},
    {mode:'chapter',related:[2,2]},{mode:'chapter',related:null}]) {
    assert.throws(()=>expand(11,{...source[11][0],...change}));
  }
});

test('Разбор открывается только после сдачи и сохраняет порядок попытки, единицы и округление', () => {
  const sample = [...all].reverse();
  const ids = sample.map(r=>r.id);
  const ask = {state:'submitted',questionIds:ids};
  for (const state of ['active','saved','paused','expired','timeout','abandoned','finished','Submitted',true,null])
    assert.deepEqual(reviewAfterSubmission(all,{...ask,state}),[]);
  for (const attempt of [null,{}, {state:'submitted'}, {...ask,questionIds:'all'}])
    assert.deepEqual(reviewAfterSubmission(all,attempt),[]);
  assert.throws(()=>reviewAfterSubmission([all[0],all[0]],graded(all[0].id)));
  assert.throws(()=>reviewAfterSubmission(all,{...ask,questionIds:[ids[0],'unknown']}));
  const shown=reviewAfterSubmission(all,ask);
  assert.deepEqual(shown.map(r=>r.id),ids);
  for (const [i,r] of sample.entries()) {
    const out=shown[i];
    for (const name of ['criteria','step','skill','solution','error','page','topicPage'])
      assert.equal(out[name],r[name],r.id);
    if (r.t!=='number' || r.places===null) {
      assert.deepEqual(out.answer,correctText(r),r.id);
    } else {
      const [value] = out.answer.split(' ');
      assert.equal(value.split(',')[1]?.length??0,r.places,r.id);
      assert.equal(Number(value.replace(',','.')),Number(r.key),r.id);
      assert.equal(out.answer.slice(value.length+1),r.unit,r.id);
    }
  }
});

test('Правки копии графика, связей или варианта не меняют второй набор', () => {
  const copy = records();
  copy.find(r=>r.graph).graph.points[0][1] += 100;
  copy.find(r=>r.related.length).related.push(99);
  copy.find(r=>r.labs).labs.push(99);
  copy.find(r=>r.o).o[0] = 'Новый текст';
  assert.deepEqual(records(),all);
});

test('При ошибочных фильтрах и повторных флагах CLI не выдаёт даже часть комплекта', () => {
  for (const args of [
    ['student','--grade','11','--p','1','--form','A','--form','B'],
    ['student','--grade','11','--chapter','1','--check','--p','2','--form','A'],
    ['review','--grade','11','--grade','9'], ['review','--p','1.0','--grade','11'],
    ['review','--grade','0x0b'], ['review','--grade','9','--chapter','2','--check','--optional'],
    ['student','--grade','10','--p','12'], ['student','--grade','9','--p','22','--form','A']
  ]) {
    const result=run(...args);
    assert.notEqual(result.status,0);
    assert.equal(result.stdout,'');
  }
});

test('Счётные слова согласуются с числом в разборе без подмены единицы обмена', () => {
  for (const [unit,key,answer] of [
    ['мер','24','24 меры'],['мер','30','30 мер'],['нейтронов','131','131 нейтрон'],
    ['нейтронов','16','16 нейтронов'],['длин волн','3','3 длины волны'],
    ['шариков','3','3 шарика'],['шариков','4','4 шарика'],
    ['дырок','22','22 дырки'],['циклов','11','11 циклов'],['раз','2','2 раза'],
    ['раз','1.5','1,5 раза'],['раз','10','10 раз'],['10²³ молекул','1.5','1,5 · 10²³ молекул']
  ]) {
    const r=all.find(r=>r.t==='number'&&r.unit===unit&&r.key===key);
    assert.ok(r,answer);
    assert.equal(exchange(r).unit,unit);
    assert.equal(reviewAfterSubmission([r],graded(r.id))[0].answer,answer);
  }
});

test('Подмена учебника, номера главы, формы и связей практикума после сборки блокируется', () => {
  const one=opts=>select(all,{grade:9,form:'A',...opts})[0];
  const section=one({p:1});
  const final=one({mode:'chapter',chapter:2});
  const lab=one({mode:'lab',lab:4});
  const practice=one({mode:'chapter',chapter:5});
  const changes=[
    [section,[
      {isbn:'978-985-03-3804-4'}, {edition:all[0].edition}, {topic:'Другая тема'},
      {chapterTitle:'Иная глава'}, {form:'B'}, {form:'C'}, {id:lab.id}, {family:lab.family},
      {role:'conclusion'}, {mode:'chapter'}, {lab:4}, {labTitle:lab.labTitle}, {topicPage:lab.topicPage}
    ]],
    [final,[
      {chapter:9}, {related:[1]}, {related:[final.p]}, {related:[16,16]}, {related:[,16]},
      {labs:[10],related:[1]}, {related:[22]}, {related:undefined}
    ]],
    [lab,[
      {lab:90}, {lab:'4'}, {lab:1}, {lab:undefined}, {labs:[4]},
      {topicPage:lab.page}, {chapter:2}, {labTitle:'Другая работа'}
    ]],
    [practice,[
      {labs:[]}, {labs:[12]}, {labs:[1,1]}, {labs:[1,,3]}, {labs:undefined}, {lab:1},
      {related:[3]}, {related:[]}, {topicPage:practice.page}, {chapter:1}
    ]]
  ];
  for (const [original,mutations] of changes) {
    const good=JSON.parse(JSON.stringify(original));
    assert.deepEqual(exchange(good),exchange(original));
    for (const mutation of mutations) {
      const item={...good,...mutation};
      const message=original.family+' '+Object.keys(mutation).join(',');
      assert.throws(()=>question(item),message);
      assert.throws(()=>exchange(item),message);
      assert.throws(()=>reviewAfterSubmission([item],graded(item.id)),message);
    }
  }
});

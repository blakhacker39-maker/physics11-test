import { test } from 'node:test';
import assert from 'node:assert/strict';
import { records } from '../../bank/index.mjs';
import { correctText, exchange, question } from '../../bank/records.mjs';

const rows = records();
test('В текущем комплекте только одна редакция каждого семейства', () => {
  const families=new Set(rows.map(r=>r.family));
  const bases=new Set([...families].map(name=>name.replace(/-v\d+$/u,'')));
  assert.equal(bases.size,families.size);
});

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
      assert.ok(r.o[r.key].length*1.45 >= Math.min(...others.map(s=>s.length)), r.family+'/'+r.form);
    }
    for (const s of [r.q, r.error, r.solution, r.step, r.skill,
      ...['o','left','right','items'].flatMap(k => r[k] ?? [])]) {
      assert.equal(s,s.trim(),r.family);
      assert.doesNotMatch(s, /(?<!\p{L})в втор[а-яё]*(?!\p{L})/iu,r.id);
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

test('В заданиях с обоснованием нельзя выбрать единственный ответ только по выводу', () => {
  const reasons=rows.filter(r=>r.family.includes('-explain-'));
  assert.ok(reasons.length>0);
  for (const r of reasons) {
    assert.equal(r.t,'single',r.id);
    assert.match(r.q,/почему|объяснени|обосновани/iu,r.id);
    const claims=new Map();
    const details=new Set();
    for (const option of r.o) {
      const [claim,reason,...rest]=option.split('. ');
      assert.ok(claim && reason?.length>12 && !rest.length,r.id);
      claims.set(claim,(claims.get(claim)??0)+1);
      details.add(reason);
    }
    assert.deepEqual([...claims.values()],[2,2],r.id);
    assert.equal(details.size,4,r.id);
  }
});

// Preserve signs, units, decimal values and order in sequences. The order in which
// checkboxes or the rows in a matching task happen to be shown is immaterial.
function response(row) {
  const canonical = s => s.normalize('NFC').toLowerCase().replaceAll('ё','е')
    .replace(/[−–—]/gu,'-').replace(/\s+/gu,' ').trim();
  const text = correctText(row);
  if (row.t === 'match')
    return text.map(pair => JSON.stringify(pair.map(canonical))).sort();
  if (row.t === 'multi') return text.map(canonical).sort();
  if (row.t === 'order') return text.map(canonical);
  return canonical(text);
}

test('В паре нельзя перенести полный ответ из A в B независимо от расположения элементов', () => {
  const first = new Map(rows.filter(r => r.form === 'A').map(r => [r.family,r]));
  for (const b of rows.filter(r => r.form === 'B')) {
    const a = first.get(b.family);
    assert.notDeepEqual(response(a),response(b),b.family);
  }
});

test('Именованные образцы и пары точек меняют порядок между A и B', () => {
  const labels = r => correctText(r).map(s=>s.split(' · ')[0]);
  const tagged = rows.filter(r=>r.t==='order' && r.items.every(s=>/^[А-Я](?:–[А-Я])? · /u.test(s)));
  const first = new Map(tagged.filter(r=>r.form==='A').map(r=>[r.family,labels(r)]));
  const second = new Map(tagged.filter(r=>r.form==='B').map(r=>[r.family,labels(r)]));
  assert.ok(first.size>=2);
  assert.deepEqual([...first.keys()],[...second.keys()]);
  for (const [family,a] of first) {
    const b=second.get(family);
    assert.equal(new Set(a).size,a.length,family);
    assert.equal(new Set(b).size,b.length,family);
    assert.notDeepEqual(a,b,family);
  }
});

test('Варианты выбора читаются отдельно, порядок и заглавная буква не подсказывают ключ', () => {
  for (const r of rows.filter(r=>r.o)) {
    const starts = new Set();
    for (const s of r.o) {
      assert.doesNotMatch(s,/^(?:этот вывод|эти нейтроны|как сказано выше|предыдущий ответ)|вышеперечислен|упомянут(?:ый|ая|ые) (?:выше|ниже)/iu,r.id);
      if (/^[а-яё]/iu.test(s)) starts.add(s[0]===s[0].toUpperCase());
    }
    assert.ok(starts.size<=1,r.id);
  }
});

test('Множественный выбор не раскрывает число верных пунктов формулировкой или размером списка', () => {
  const sizes = new Map();
  for (const r of rows.filter(r => r.t === 'multi')) {
    const group = [r.grade,r.form,r.o.length].join('/');
    if (!sizes.has(group)) sizes.set(group,new Set());
    sizes.get(group).add(r.key.length);
    assert.doesNotMatch(r.q,/(?:каки[ехм]+|выберите|найдите|отметьте|укажите) (?:ровно )?(?:дв[ае]|двух|три|тр[её]х|[23]) (?:верн|правильн|утвержд|наблюден|вариант|ответ|вывод|объяснен|признак)/iu,r.id);
    assert.doesNotMatch(r.q,/выберите все по (?:двум|тр[её]м) /iu,r.id);
  }
  for (const [group, counts] of sizes) {
    assert.ok(counts.has(2) && counts.has(3), group);
  }
});

test('Числовой ответ согласован с точностью, указанной в условии и в критериях', () => {
  for (const r of rows.filter(r => r.t === 'number')) {
    const precision = r.q.match(/округлите до (десятых|сотых|тысячных|целых)/iu);
    const digits = {целых:0,десятых:1,сотых:2,тысячных:3};
    assert.equal(r.places,precision ? digits[precision[1].toLowerCase()] : null,r.id);
    assert.ok(r.criteria.includes('«'+r.unit+'»'),r.id);
    if (r.places === null) {
      assert.match(r.criteria,/точное/,r.id);
    } else {
      assert.ok(r.criteria.endsWith('— '+r.places+'.'),r.id);
      const written=Number(r.key).toFixed(r.places).replace('.',',');
      assert.ok(r.solution.includes(written+' '+r.unit),r.id);
    }
  }
});

test('Каждое числовое решение показывает полученное значение с правильным знаком', () => {
  for (const r of rows.filter(r=>r.t==='number')) {
    const values = [...r.solution.matchAll(/[−-]?\d+(?:,\d+)?/gu)]
      .map(m=>Number(m[0].replace('−','-').replace(',','.')));
    assert.ok(values.includes(Number(r.key)),r.id);
  }
});

// This set asks for calculations. A direct reading from a future table may
// legitimately repeat a number in the question and would need separate review.
test('В расчётных вопросах нельзя угадать результат, переписав данное из текста', () => {
  for (const r of rows.filter(r=>r.t==='number')) {
    const inputs = [...r.q.matchAll(/[−-]?\d+(?:,\d+)?/gu)]
      .map(m=>Number(m[0].replace('−','-').replace(',','.')));
    assert.ok(!inputs.includes(Number(r.key)),r.id);
  }
});

test('Полный верный пункт из нескольких слов не повторён в самом вопросе', () => {
  // Keep signs and word boundaries. A charge of −15 нКл is not the stated
  // magnitude 15 нКл, and "3 Н влево" is not part of "13 Н влево".
  const tokens=s=>s.normalize('NFC').toLowerCase().replaceAll('ё','е').replaceAll('-','−')
    .match(/[+−]?\d+(?:,\d+)?|[\p{L}]+|[⁰¹²³⁴⁵⁶⁷⁸⁹°%]+/gu)??[];
  const repeated=(question,label)=>{
    const phrase=tokens(label);
    return phrase.length>1 && (' '+tokens(question).join(' ')+' ').includes(' '+phrase.join(' ')+' ');
  };
  assert.ok(repeated('Метка сместилась на 12 см вверх. Как сдвинулось изображение?','На 12 см вверх'));
  assert.ok(!repeated('Модуль заряда 15 нКл.','−15 нКл'));
  assert.ok(!repeated('Действует сила 13 Н влево.','3 Н влево'));
  for (const row of rows.filter(r=>r.o)) {
    for (const i of [row.key].flat()) assert.ok(!repeated(row.q,row.o[i]),row.id);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { books } from '../../bank/books.mjs';
import { source, records, select } from '../../bank/index.mjs';
import { correctText, exchange, question, reviewAfterSubmission } from '../../bank/records.mjs';

const rows = records();
const clean = str => str.normalize('NFC').toLowerCase().replaceAll('ё', 'е')
  .replace(/[−–—]/gu, '-').replace(/\s+/gu, ' ').trim();
const ix = values => values.map((_, i) => i);
const distinct = values => assert.equal(new Set(values).size, values.length);
const listFields = ['o', 'left', 'right', 'items'];
const totalLength = r => [r.q, ...listFields.flatMap(k => r[k] ?? [])].join(' ').length;

function shape(row) {
  const { t, key, o, items, left, right, graph, q } = row;
  const ctx = row.family + '/' + row.form;
  assert.match(row.id, /^a4-\d+-\d+-[a-f0-9]{12}-[AB]$/, ctx);
  assert.ok(['A', 'B'].includes(row.form), ctx);
  assert.ok(['section', 'chapter','lab'].includes(row.mode), ctx);
  assert.ok([1,2,3].includes(row.difficulty), ctx);
  const modes = row.mode === 'chapter' ? ['synthesis','method'] :
    row.mode === 'lab' ? ['reading','conclusion'] : ['reason','apply','connect','extend'];
  assert.ok(modes.includes(row.role), ctx);
  for (const word of [row.skill, row.criteria, row.solution, row.error, row.step, q]) {
    assert.equal(typeof word, 'string', ctx);
    assert.ok(word.trim().length > 6, ctx);
    assert.doesNotMatch(word, /undefined|\bNaN\b|\[object Object\]|\$\{|\bTODO\b|<\/?(?:script|img|a)\b/iu, ctx);
  }
  const fields = {single:['o'],multi:['o'],match:['left','right'],order:['items'],number:[]};
  assert.deepEqual(listFields.filter(k => Object.hasOwn(row,k)), fields[t], ctx);
  for (const k of fields[t]) {
    const items = row[k].map(clean);
    assert.ok(items.every(Boolean), ctx);
    assert.equal(items.length, new Set(items).size, ctx);
    for (const item of items) {
      assert.doesNotMatch(item, /все (?:ответы|перечисленные|указанные|варианты)|(?:первый|второй) вариант|ни один из|правильный ответ|верны оба|\|\||==>/iu, ctx);
    }
  }
  if (t === 'single') {
    assert.equal(o.length, 4, ctx);
    assert.ok(ix(o).includes(key), ctx);
  } else if (t === 'multi') {
    assert.ok(o.length >= 4 && o.length <= 5, ctx);
    assert.ok(key.length >= 2 && key.length < o.length && key.every(i => ix(o).includes(i)), ctx);
    distinct(key);
  } else if (t === 'match' || t === 'order') {
    const values = t === 'match' ? right : items;
    if (left) assert.equal(left.length, right.length, ctx);
    assert.equal(values.length, 4, ctx);
    assert.deepEqual([...key].sort((a,b) => a-b), ix(values), ctx);
    assert.notDeepEqual(key, ix(values), ctx);
  } else {
    assert.ok(row.unit?.trim(), ctx);
    assert.equal(typeof key, 'string', ctx);
    assert.match(key, /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/, ctx);
    assert.ok(Number.isFinite(Number(key)), ctx);
    if (row.places !== null) {
      assert.ok([0,1,2,3,4].includes(row.places), ctx);
      assert.match(q, /округл/iu, ctx);
      assert.equal(Number(Number(key).toFixed(row.places)), Number(key), ctx);
    } else {
      assert.doesNotMatch(q, /округл/iu, ctx);
    }
  }
  if (graph) {
    assert.ok(['points','line','bars'].includes(graph.kind), ctx);
    assert.notEqual(graph.x, graph.y, ctx);
    for (const s of [graph.x, graph.y]) assert.match(s, /.+, .+/, ctx);
    assert.ok(graph.points.length >= 2, ctx);
    graph.points.forEach((pt,i) => {
      assert.equal(pt.length, 2, ctx);
      assert.ok(pt.every(Number.isFinite), ctx);
      if (i) assert.ok(pt[0] > graph.points[i-1][0], ctx);
    });
  }
}

test('Формат, диапазоны, отсутствие повторов и пустых полей', () => {
  assert.ok(rows.length > 0);
  distinct(rows.map(r => r.id));
  distinct(rows.map(r => [r.family,r.form].join('/')));
  distinct(rows.map(r => clean(r.q)));
  for (const row of rows) shape(row);
  assert.deepEqual(records(), rows);
});

test('Нумерация и допуск по конкретному изданию', () => {
  for (const [grade, book] of Object.entries(books)) {
    assert.equal(book.chapters.length, book.starts.length);
    assert.equal(book.starts[0], 1);
    const isbn = book.isbn.replaceAll('-', '');
    assert.match(isbn, /^\d{13}$/);
    assert.equal([...isbn].reduce((s, c, i) => s + Number(c) * (i%2 ? 3 : 1), 0) % 10, 0);
    for (const ns of [book.starts, book.reviewed, book.pages]) {
      assert.ok(ns.every((v,i) => Number.isInteger(v) && v > (ns[i-1] ?? 0)));
    }
    const inGrade = rows.filter(r => r.grade === Number(grade));
    for (const row of inGrade) {
      assert.equal(row.isbn, book.isbn);
      assert.equal(row.book, book.book);
      assert.equal(row.page, book.pages[row.p-1]);
      assert.equal(row.chapter, row.lab || row.labs ? book.practical.chapter : book.starts.filter(n => n <= row.p).length);
      assert.ok(row.chapterTitle && row.edition.includes(grade));
      assert.ok(book.reviewed.includes(row.p));
      if (book.optional.includes(row.p)) assert.equal(row.status,'optional');
      if (row.mode === 'chapter') assert.equal(row.status, 'verified');
    }
    for (const p of book.reviewed) {
      const section = inGrade.filter(r => r.mode === 'section' && r.p === p);
      assert.ok(section.length >= 4, grade + '/' + p);
      assert.ok(new Set(section.map(r => r.skill)).size >= 2, grade + '/' + p);
    }
  }
});

test('Равноценность A/B по навыку, числу действий, формату, размеру ответа и осям', () => {
  const families = new Map();
  for (const r of rows) {
    if (!families.has(r.family)) families.set(r.family, []);
    families.get(r.family).push(r);
  }
  for (const [name, group] of families) {
    assert.deepEqual(group.map(r => r.form), ['A','B'], name);
    const [a,b] = group;
    for (const k of ['book','p','page','skill','role','difficulty','t','mode','unit','places','criteria','related',
      'lab','labTitle','labs','topicPage'])
      assert.deepEqual(a[k], b[k], name + '/' + k);
    for (const k of listFields) assert.equal(a[k]?.length, b[k]?.length, name);
    if (Array.isArray(a.key)) assert.equal(a.key.length, b.key.length, name);
    if (a.t === 'number') assert.notEqual(Number(a.key), Number(b.key), name);
    for (const k of ['kind','x','y']) assert.equal(a.graph?.[k], b.graph?.[k], name);
    assert.equal(a.graph?.points.length, b.graph?.points.length, name);
    if (a.graph) assert.notDeepEqual(a.graph.points, b.graph.points, name);
    assert.notEqual(clean(a.q), clean(b.q), name);
    const ratio = totalLength(a) / totalLength(b);
    assert.ok(ratio >= 1/1.65 && ratio <= 1.65, name + ' ' + ratio);
  }
});

// Answer by the text actually seen, not by the positions in the published key.
function* permutations(xs) {
  if (xs.length === 0) yield [];
  for (let i=0; i < xs.length; i++)
    for (const tail of permutations(xs.filter((_,k) => i !== k))) yield [xs[i], ...tail];
}

test('Все перестановки, включая независимую перестановку обеих колонок', () => {
  let n = 0;
  for (const [grade, items] of Object.entries(source)) {
    const byForm = rows.filter(r => r.grade === Number(grade));
    for (const [i, r] of byForm.entries()) {
      const spec = items[Math.floor(i/2)][r.form];
      const key = correctText(r);
      if (r.t === 'number') continue;
      if (r.t === 'match') {
        const expect = new Map(spec.pairs);
        for (const a of permutations(r.left)) for (const b of permutations(r.right)) {
          const selected = a.map(l => b.indexOf(expect.get(l)));
          assert.deepEqual(a.map((l,j) => [l,b[selected[j]]]).sort(), [...key].sort(), r.id);
          n++;
        }
      } else if (r.t === 'order') {
        for (const list of permutations(r.items)) {
          const selected = spec.sequence.map(v => list.indexOf(v));
          assert.deepEqual(selected.map(k => list[k]), key, r.id);
          n++;
        }
      } else {
        for (const list of permutations(r.o)) {
          const selected = list.filter(v => spec.yes.includes(v));
          assert.deepEqual(selected.sort(), [key].flat().sort(), r.id);
          n++;
        }
      }
    }
  }
  console.log(n + ' перестановок');
});

test('Выдача ученику без ключей, разбор привязан к сданным id', () => {
  const allowed = new Set(['id','grade','book','p','t','q','o','items','left','right','unit','graph','graphText']);
  const submitted = {state:'submitted', questionIds: [rows[0].id, rows.at(-1).id]};
  for (const r of rows) {
    const q = question(r);
    assert.ok(Object.keys(q).every(k => allowed.has(k)));
    if (q.graph) {
      assert.deepEqual(Object.keys(q.graph).sort(), ['kind','points','x','y']);
      assert.equal(q.graphText.split('\n').length, q.graph.points.length + 1);
      q.graph.points[0].push(123);
      assert.equal(r.graph.points[0].length, 2);
    }
    const copy = exchange(r);
    assert.equal(copy.book, r.book);
    assert.deepEqual(copy.key, r.key);
    assert.ok(!('solution' in copy || 'error' in copy));
  }
  for (const state of ['working','paused','expired','saved',null,undefined])
    assert.deepEqual(reviewAfterSubmission(rows, {...submitted,state}), []);
  const review = reviewAfterSubmission(rows, submitted);
  assert.deepEqual(review.map(r => r.id), submitted.questionIds);
  assert.ok(review.every(r => r.solution && r.error && r.step && r.criteria && r.answer));
  assert.throws(() => reviewAfterSubmission(rows,{state:'submitted',questionIds:['unknown']}));
  const hold = {...rows[0],status:'hold'};
  assert.throws(() => question(hold));
  assert.deepEqual(select([hold]), []);
});

test('Экспорт через CLI и отрицательные примеры повреждённых данных', () => {
  const run = (...args) => JSON.parse(execFileSync(process.execPath, [cli, ...args], { encoding:'utf8' }));
  const cli = new URL('../../bank/export.mjs', import.meta.url).pathname;
  const args = ['--grade','11','--p','1'];
  const first = select(rows, {grade:11,p:1});
  assert.deepEqual(run('student', ...args, '--form','B'), first.filter(r => r.form === 'B').map(question));
  assert.deepEqual(run('review', ...args), first.map(exchange));
  for (const bad of [['student'],['review','--form','A'],['editor','--p','1'],['review','--grade','11','--p','88']])
    assert.notEqual(spawnSync(process.execPath,[cli,...bad]).status, 0);
  for (const [t, change] of [
    ['single',{key:4}], ['multi',{key:[0,0]}], ['order',{key:[1,2,3,4]}],
    ['match',{right:['м','М','см','км']}], ['number',{unit:''}], ['number',{key:'NaN'}],
    ['number',{graph:{kind:'line',x:'x, м',y:'t, с',points:[[1,2],[1,3]]}}]
  ]) assert.throws(() => shape({...first.find(q=>q.t===t),...change}));
});

test('Для каждой готовой главы есть отдельные A/B без заимствования заданий параграфов', () => {
  for (const [g, book] of Object.entries(books)) {
    const grade = Number(g);
    for (const [index,start] of book.starts.entries()) {
      const chapter = index + 1;
      const end = (book.starts[index+1] ?? book.pages.length + 1) - 1;
      if (!book.reviewed.includes(end)) continue;
      const ordinary = select(rows,{grade,chapter});
      const ids = new Set(ordinary.map(r => r.family));
      for (const form of ['A','B']) {
        const check = select(rows,{grade,chapter,form,mode:'chapter'});
        assert.ok(check.length >= 2,grade + '/' + chapter);
        distinct(check.map(r => r.family));
        const covered = new Set(check.flatMap(r => [r.p, ...r.related]));
        const target = new Set(ordinary.map(r => r.p));
        assert.deepEqual(covered, target, 'Неполная самопроверка ' + grade + '/' + chapter + '/' + form);
        for (const r of check) {
          assert.ok(!ids.has(r.family));
          const exported = exchange(r);
          assert.equal(exported.final, chapter);
          assert.deepEqual(exported.also ?? [],r.related);
          const all = [r.p,...r.related];
          distinct(all);
          assert.ok(all.every(p => p>=start && p<=end && book.reviewed.includes(p) && !book.optional.includes(p)));
          assert.equal(r.status,'verified');
        }
      }
    }
  }
});

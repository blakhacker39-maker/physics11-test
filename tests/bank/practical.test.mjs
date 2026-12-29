import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { books, locate } from '../../bank/books.mjs';
import { records, select, source } from '../../bank/index.mjs';
import { expand, exchange, question, reviewAfterSubmission } from '../../bank/records.mjs';

const rows = records();
const cli = new URL('../../bank/export.mjs', import.meta.url).pathname;
const run = (...args) => JSON.parse(execFileSync(process.execPath,[cli,...args], {encoding:'utf8', maxBuffer:16e6}));

test('Практикум отделён от параграфа, страницы не перепутаны, в каждом опыте две роли', () => {
  const practicals = select(rows,{mode:'lab'});
  assert.ok(practicals.length);
  assert.ok(select(rows).every(r => !r.lab && !r.labs && !r.topicPage));
  assert.deepEqual(run('review','--labs'),practicals.map(exchange));
  for (const [g,book] of Object.entries(books)) {
    const grade = Number(g);
    const block = book.practical;
    if (!block) continue;
    assert.equal(block.chapter,book.chapters.length+1);
    assert.ok(block.page>book.pages.at(-1));
    for (const [i,entry] of block.labs.entries()) {
      const lab = i+1;
      assert.ok(entry.page>(block.labs[i-1]?.page ?? block.page-1));
      assert.equal(locate(grade,entry.p).status,'verified');
      for (const form of ['A','B']) {
        const tasks = select(rows,{grade,mode:'lab',lab,form});
        assert.deepEqual(tasks.map(r=>r.role).sort(),['conclusion','reading'],g+'/'+lab);
        for (const r of tasks) {
          assert.equal(r.p,entry.p);
          assert.equal(r.page,book.pages[r.p-1]);
          assert.equal(r.chapter,block.chapter);
          assert.equal(r.labTitle,entry.title);
          assert.equal(r.topicPage,entry.page);
          assert.equal(exchange(r).lab,lab);
          assert.ok(!('final' in exchange(r)));
          assert.ok(!('labTitle' in question(r)));
          assert.equal(reviewAfterSubmission(rows,{state:'submitted',questionIds:[r.id]})[0].topicPage,entry.page);
        }
      }
    }
    for (const form of ['A','B']) {
      const exams = select(rows,{grade,mode:'chapter',chapter:block.chapter,form});
      assert.deepEqual(new Set(exams.flatMap(r=>r.labs)),new Set(block.labs.map((_,i)=>i+1)));
      for (const r of exams) {
        const x = exchange(r);
        assert.equal(x.final,block.chapter);
        assert.ok(!('lab' in x || 'labs' in x));
        assert.equal(r.topicPage,block.page);
        assert.deepEqual([r.p,...(x.also ?? [])],[...new Set(r.labs.map(n=>block.labs[n-1].p))]);
        assert.equal(r.status,'verified');
      }
    }
  }
});

test('Ошибки нумерации опытов и смешение режимов отклоняются', () => {
  const A = select(rows,{grade:7,mode:'lab',lab:2,form:'A'});
  assert.deepEqual(run('student','--grade','7','--lab','2','--form','A'),A.map(question));
  const entry = source[7].find(s=>s.lab===2);
  const final = source[7].find(s=>s.labs);
  for (const spec of [
    {...entry,lab:'2'}, {...entry,lab:0}, {...entry,lab:3}, {...entry,mode:'section'},
    {...final,labs:[]}, {...final,labs:[1,1]}, {...final,labs:[99]},
    {...final,related:[1]}, {...final,mode:'section'}
  ]) assert.throws(()=>expand(7,spec));
  for (const flags of [['--lab','2','--check'],['--labs','--p','2'],['--lab','0'],
    ['--labs','--optional'],['--lab','1','--labs'],['--lab','1','--chapter','1']])
    assert.notEqual(spawnSync(process.execPath,[cli,'review','--grade','7',...flags]).status,0);
});

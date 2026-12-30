import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { books } from '../../bank/books.mjs';
import { records, select } from '../../bank/index.mjs';
import { topics } from '../../bank/topics.mjs';

// Numeric snapshot of the separate edition/coverage review in physicslab#39,
// https://github.com/blakhacker39-maker/physicslab/issues/39#issuecomment-8200629589
// "|" divides chapters. Practical entries give paragraph:printed page. For grades
// 10 and 11 practical references were checked against the editions in sources.md.
const reference = {
  7: ['isachenkova-7-2022','978-985-03-3804-4',
    '6 8 11 14 18 21 24|30 34 37 40 43 46|50 52 55 59 64 68 71 76 79 82 85 87 91 95|100 105 108 110 114 119 121 126|132 136 140 144 147 149 153',
    '7:158 4:159 6:160 18:162 20:163 27:165'],
  8: ['isachenkova-8-2024','978-985-03-4116-7',
    '6 8 12 16 18 22 28 32 36 40 44|52 56 60 64 67 70 73 76 79 81 85 88 94 98 102 106 110 114 117 119|124 128 132 136 140 144 148 152 154',
    '2:158 6:159 21:161 22:162 24:164 25:165 37:167'],
  9: ['isachenkova-9-2026','978-985-34-0486-9',
    '6 8 12 16 20 24 28 33 38 42 44 48 55 60|68 72 76 82 86 92 98 104 106 112|118 122 128 134 138 142|148 154 160 166 170 173',
    '8:180 12:182 13:184 19:185 20:187 21:189 25:190 26:192 27:194 29:195 32:197 36:199'],
  10: ['gromyko-10-2019','978-985-599-140-4',
    '7 13 18 24 31 36 49 56 59 63|71 77 83 91 98|112 117 124 126 132 134 141 146 153|165 168|175 180 186 191 197 201 206|217 220 224 229',
    '6:238 6:240 10:242 26:245'],
  11: ['zhilko-11-2021','978-985-03-3623-1',
    '5 14 21 26 32 39|51 59 65 68 71 74 81|88 94 102 110 114 121 127 130 139 141|151 155 158|163 169 177|183 188 195 199 203|208 214 220 224 232 235 241 246 251 258|266',
    '2:274 2:275 2:277 16:278 19:280 21:282']
};
const all = records();
const root = new URL('../../bank/',import.meta.url);
const map = readFileSync(new URL('coverage.md',root),'utf8');
test('Издания, разделение глав, 200 сверенных начал параграфов и 35 привязок практикума', () => {
  assert.deepEqual(Object.keys(books),Object.keys(reference));
  for (const [g,[book,isbn,plan,practical]] of Object.entries(reference)) {
    const grade=Number(g);
    const chapters=plan.split('|').map(s=>s.split(' ').map(Number));
    const pages=chapters.flat();
    const b=books[g];
    assert.deepEqual([b.book,b.isbn],[book,isbn]);
    assert.deepEqual(b.pages,pages);
    assert.deepEqual(b.reviewed,pages.map((_,i)=>i+1));
    assert.deepEqual(b.optional,grade===9?[22]:[]);
    assert.equal(b.practical.chapter,chapters.length+1);
    assert.deepEqual(b.practical.labs.map(l=>l.p+':'+l.page),practical.split(' '));
    assert.equal(topics[g].length,pages.length);
    assert.equal(new Set(topics[g]).size,pages.length);
    let p=0;
    for (const [i,group] of chapters.entries()) {
      assert.equal(b.starts[i],p+1);
      for (const page of group) {
        p++;
        const optional=grade===9&&p===22;
        for (const form of ['A','B']) {
          const tasks=select(all,{grade,p,optional,form});
          assert.ok(tasks.length>=3,g+'/'+p);
          assert.equal(new Set(tasks.map(r=>r.skill)).size,tasks.length);
          for (const r of tasks) {
            assert.deepEqual([r.chapter,r.page,r.book,r.isbn],[i+1,page,book,isbn]);
            assert.equal(r.topic,topics[g][p-1]);
            assert.ok(r.topic.trim().length>4);
          }
        }
      }
    }
  }
});

test('Карта воспроизводима и ссылается на строки тем, опытов и заданий самопроверки', () => {
  const source = new URL('coverage.mjs',root);
  const generated = execFileSync(process.execPath,[fileURLToPath(source)],{encoding:'utf8'});
  assert.ok(map===generated,'Запустите node bank/coverage.mjs > bank/coverage.md');
  assert.equal((map.match(/^### /gm)??[]).length,31);
  assert.equal((map.match(/^\| \[\d+\]\(content\//gm)??[]).length,235);
  assert.equal((map.match(/Вне зачёта/g)??[]).length,1);
  const files=new Map();
  const linked=new Set();
  for (const [,grade,path,line] of map.matchAll(/\(content\/(\d+)\/([\w-]+\.mjs)#L(\d+)\)/g)) {
    const url = new URL('content/'+grade+'/'+path,root);
    if (!files.has(url.href)) files.set(url.href,readFileSync(url,'utf8').split('\n'));
    const target=files.get(url.href)[Number(line)-1];
    const match=target?.match(/\bpair\(\s*(\d+)\s*,\s*'([a-z\d-]+)'/);
    assert.ok(match,path+'#L'+line);
    linked.add(['a4',grade,match[1],match[2]].join('-'));
  }
  for (const r of all.filter(r=>r.mode==='chapter')) assert.ok(linked.has(r.family),r.id);
  assert.doesNotMatch(map,/"(?:key|solution|answer|error)"\s*:/);
});

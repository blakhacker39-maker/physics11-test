// Rebuild the teacher's content map from the same records that produce JSON.
// This file emits Markdown only. No answer text or keys in the report.
import { readFileSync, readdirSync } from 'node:fs';
import { books } from './books.mjs';
import { records, select } from './index.mjs';

const grades = [11,10,7,8,9];
const rows = records();
const items = rows.filter(r=>r.form==='A');
const sources = new Map();
for (const grade of grades) {
  const dir = 'content/'+grade+'/';
  for (const file of readdirSync(new URL(dir,import.meta.url)).filter(f=>f.endsWith('.mjs'))) {
    const text = readFileSync(new URL(dir+file,import.meta.url),'utf8');
    for (const m of text.matchAll(/\bpair\(\s*(\d+)\s*,\s*'([a-z\d-]+)'/g)) {
      const family=['a4',grade,m[1],m[2]].join('-');
      if (sources.has(family)) throw new Error('Duplicate source '+family);
      sources.set(family,dir+file+'#L'+text.slice(0,m.index).split('\n').length);
    }
  }
}
function link(label, item) {
  const target = sources.get(item.family);
  if (!target) throw new Error('Missing source '+item.family);
  return '['+label+']('+target+')';
}
const lines = [];
const write = line=>lines.push(line);
const table = (...cells)=>write('| '+cells.join(' | ')+' |');
const types = {number:'число',single:'один',multi:'несколько',match:'соответствие',order:'порядок'};
function kinds(list) {
  const counts=[];
  for (const [type,label] of Object.entries(types)) {
    const n=list.filter(r=>r.t===type).length;
    if (n) counts.push(n>1?label+' × '+n:label);
  }
  return counts.join(', ');
}
const graphs = list=>list.filter(r=>r.graph).length;
const distinct = (list,k)=>new Set(list.map(r=>r[k])).size;
const count = (list,mode)=>list.filter(r=>r.mode===mode).length;
const join = ns => ns.length ? ns.join(', ') : '—';
const linked = (list,n,key) => join(list.flatMap((r,i)=>
  (key==='labs'?r.labs:[r.p,...r.related]).includes(n) ? [link(i+1,r)] : []));

write('# Карта заданий по физике');
write('');
write('Одна пара даёт по одному заданию в вариантах A и B. В сводке по классам посчитаны обе формы вместе. В таблицах тем и опытов указана нагрузка **одной** формы. График входит в число заданий.');
write('');
write('В столбце «Самопроверка» стоят номера отдельных заданий главы по порядку в банке. Ссылки открывают соответствующие пары в редакторских исходниках. Обозначения «один» и «несколько» относятся к выбору ответов. «Число» означает ввод с заданной единицей.');
write('');
write('[Издания, сверенные страницы и границы тем](sources.md) · [Аудит исходных 90 заданий](audit-90.md) · [Правила выдачи](README.md)');
write('');
table('Класс','§ в зачёте','§ отдельно','Опыты','Самопроверки','Обычные','Отдельно','Практикум','Итоги','Все задания','С графиком');
table('---','---:','---:','---:','---:','---:','---:','---:','---:','---:','---:');
const summary=[];
for (const grade of grades) {
  const group=rows.filter(r=>r.grade===grade);
  const ordinary=select(group), optional=select(group,{optional:true});
  const lab=select(group,{mode:'lab'}), checks=select(group,{mode:'chapter'});
  const totals=[distinct(ordinary,'p'),distinct(optional,'p'),distinct(lab,'lab'),distinct(checks,'chapter'),
    ordinary.length,optional.length,count(group,'lab'),count(group,'chapter'),group.length,graphs(group)];
  summary.push(totals);
  table('['+grade+'](#'+grade+'-класс)',...totals);
}
table('**Всего**',...summary[0].map((_,i)=>'**'+summary.reduce((s,g)=>s+g[i],0)+'**'));
write('');
write('В итоговые работы входит только проверенный основной материал. В 9-м классе § 22 помечен как дополнительное чтение в самом издании. У него своя выборка без связи с зачётом. Для работ 10-го и 11-го классов опорные параграфы выбраны по содержанию опытов.');
for (const grade of grades) {
  const b=books[grade];
  write('');
  write('## '+grade+' класс');
  write('');
  write(b.edition+'. ISBN '+b.isbn+'.');
  const reasons = select(items,{grade}).filter(r=>r.family.includes('-explain-'));
  if (reasons.length) {
    write('');
    write('Выбор вывода вместе с обоснованием — '+reasons.map(r=>link('§ '+r.p,r)).join(', ')+'.');
  }
  for (const [i,title] of [...b.chapters,b.practical.title].entries()) {
    const chapter=i+1;
    const lab = chapter===b.practical.chapter;
    const checks=select(items,{grade,chapter,mode:'chapter'});
    write('');
    write('### '+chapter+'. '+title);
    write('');
    const noun = new Intl.PluralRules('ru').select(checks.length);
    const tasks = {one:'задание',few:'задания',many:'заданий'}[noun];
    write(link('Самопроверка',checks[0])+' в каждой форме содержит '+checks.length+' '+tasks+
      '. Состав — '+kinds(checks)+'.'+(graphs(checks)?' С графиком — '+graphs(checks)+'.':''));
    write('');
    if (!lab) {
      table('§','С.','Тема','Пар A/B','Форматы в одной форме','С графиком','Самопроверка','Опыты');
      table('---:','---:','---','---:','---','---:','---','---');
      const end = (b.starts[i+1]??b.pages.length+1)-1;
      for (let p=b.starts[i];p<=end;p++) {
        const optional=b.optional.includes(p);
        const group=select(items,{grade,p,chapter,optional});
        const first=group[0];
        const refs=b.practical.labs.flatMap((l,n)=>l.p===p?[n+1]:[]);
        table(link(p,first),first.page,first.topic+(optional?' **Вне зачёта**':''),group.length,
          kinds(group),graphs(group),linked(checks,p),join(refs));
      }
    } else {
      table('Опыт','С.','Тема','Опорный §','Пар A/B','Форматы в одной форме','С графиком','Самопроверка');
      table('---:','---:','---','---:','---:','---','---:','---');
      for (const [i,entry] of b.practical.labs.entries()) {
        const n=i+1;
        const group=select(items,{grade,lab:n,mode:'lab'});
        table(link(n,group[0]),entry.page,entry.title,entry.p,group.length,kinds(group),graphs(group),linked(checks,n,'labs'));
      }
    }
  }
}
process.stdout.write(lines.join('\n')+'\n');

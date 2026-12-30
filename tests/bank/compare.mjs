// Offline cross-bank triage. The second bank may consist of bare {q} entries.
// Never load modules from it. Never print statements, answers or external ids.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { records } from '../../bank/index.mjs';

const columns={single:['o'],multi:['o'],order:['items'],match:['left','right'],number:[]};
const exact = s => {
  if (typeof s!=='string'||!s.trim()) throw new TypeError('Expected text');
  return s.normalize('NFC').replaceAll('−','-').replace(/(\d)\.(?=\d)/gu,'$1,')
    .replace(/\s+/gu,' ').trim();
};

// A complete comparison keeps case-sensitive units, signs, graph order and
// repeated items. Only the display order of response lists is irrelevant.
function visible({q,t,o,items,left,right,unit,graph,diag,figure,scheme,diagram}) {
  if (!Object.hasOwn(columns,t)||diag||figure||scheme||diagram) return null;
  const choices={o,items,left,right};
  const lists=[];
  for (const key of columns[t]) {
    if (!Array.isArray(choices[key])||!choices[key].length) return null;
    lists.push(choices[key].map(exact).sort());
  }
  if (t==='number'&&!unit) return null;
  let chart=null;
  if (graph) {
    const {kind,x,y,points}=graph;
    if (!Array.isArray(points)||!points.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)))
      throw new TypeError('Expected graph points');
    chart=[exact(kind),exact(x),exact(y),points];
  }
  return JSON.stringify([exact(q),t,lists,unit?exact(unit):null,chart]);
}

function describe(input) {
  const stem=exact(input.q);
  const words=stem.toLowerCase().replaceAll('ё','е').replace(/[+-]?\d+(?:,\d+)?/gu,' # ')
    .match(/[\p{L}]+|#|[%°²³]/gu)??[];
  if (!words.length) throw new TypeError('Expected a question');
  const phrases=new Set(words.slice(1).map((w,i)=>words[i]+' '+w));
  return {stem,pattern:words.join(' '),phrases,visible:visible(input)};
}

function compareOne(a,b) {
  if (a.stem===b.stem)
    return {kind:a.visible!==null&&a.visible===b.visible?'visible':'stem'};
  if (a.pattern===b.pattern) return {kind:'pattern'};
  // Sørensen–Dice similarity of adjacent word pairs. This is only a shortlist
  // for human review. Shared subject terminology alone is insufficient.
  if (Math.min(a.phrases.size,b.phrases.size)<6) return;
  let count=0;
  for (const text of a.phrases) if (b.phrases.has(text)) count++;
  const score=2*count/(a.phrases.size+b.phrases.size);
  if (score>=0.60) return {kind:'similar',score:Number(score.toFixed(3))};
}

export function compare(bank, other) {
  const within=other===undefined;
  const rows=within?bank:other;
  if (![bank,rows].every(a=>Array.isArray(a)&&a.length>0)) throw new TypeError('Expected nonempty arrays');
  const ref=bank.map(describe);
  const input=within?ref:rows.map(describe);
  const counts={visible:0,stem:0,pattern:0,similar:0};
  const hits=[];
  // Index complete patterns and bigrams so a short or single-word question
  // cannot vanish. All classes and modes are compared with one another.
  const index=new Map();
  for (const [i,row] of ref.entries()) {
    for (const token of ['='+row.pattern,...row.phrases]) {
      if (!index.has(token)) index.set(token,[]);
      index.get(token).push(i);
    }
  }
  for (const [j,row] of input.entries()) {
    const candidates=new Set(index.get('='+row.pattern));
    for (const phrase of row.phrases)
      for (const i of index.get(phrase)??[]) candidates.add(i);
    for (const i of candidates) {
      if (within&&(i>=j||bank[i].family&&bank[i].family===bank[j].family)) continue;
      const found=compareOne(ref[i],row);
      if (!found) continue;
      counts[found.kind]++;
      hits.push({bank:i+1,other:j+1,...found});
    }
  }
  return {bankRows:ref.length,otherRows:input.length,within,counts,hits};
}

if (process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args=process.argv.slice(2);
  try {
    if (args.length!==1) throw new TypeError('Expected one argument');
    const rows=records();
    const external=args[0]==='--within'?undefined:JSON.parse(readFileSync(args[0],'utf8'));
    const result=compare(rows,external);
    for (const pair of result.hits) {
      pair.id=rows[pair.bank-1].id;
      if (result.within) pair.otherId=rows[pair.other-1].id;
    }
    process.stdout.write(JSON.stringify(result,null,2)+'\n');
  } catch {
    // Invalid JSON can contain sensitive text in the parser error.
    process.stderr.write('Укажите --within или один файл с непустым JSON-массивом условий с полем q.\n');
    process.exitCode=1;
  }
}

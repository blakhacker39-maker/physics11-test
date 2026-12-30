import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'spectrum-zero': calc('нм',([known,first,second])=>known+(second-first)),
  rare: calc('случаев',([n,k,base])=>base*k/n),
  nucleus: choice(/сосредоточен.*массивной/,/почти назад/),
  neutral: mapping((l,r,[n],[q],{v:[e]})=>r.startsWith('+')&&close(q,n*e)),
  gap: calc('эВ',([a,b])=>a-b),
  ionize: choice((s,[e],{v:[,b]})=>close(e,-b)&&s.includes('до нуля')),
  'cascade-v2': ranked(([a,b])=>a-b),
  'dark-lines-v2': choice((s,[l],{g})=>{
    const i=g.findIndex(([x])=>x===l);
    return i>0&&i+1<g.length&&g[i][1]<Math.min(g[i-1][1],g[i+1][1]);
  }),
  fingerprint: choice((s,_,{v:[a,b,b2,c,d,e,...seen]})=>{
    const ref={'К':[a,b],'Л':[b2,c],'М':[d,e]};
    const m=/^([КЛ]) и ([ЛМ]),/.exec(s);
    if (!m) return false;
    const union=new Set([...ref[m[1]],...ref[m[2]]]);
    return seen.length===union.size&&seen.every(l=>union.has(l));
  }),
  spectra: links([[/металлическая|твёрдая/,/Непрерывный/],[/светящиеся атомы|разреженного атомарного/,/Отдельные/],
    [/молекул/,/полос/],[/перед|на сплошном/,/Тёмные/]]),
  inversion: calc('атомов',([l,h])=>Array.from({length:l+1},(_,i)=>i).find(i=>h+i>l-i)),
  stimulated: choice((s,[e],{v})=>/^Два согласованных/.test(s)&&e===v[0]&&s.includes('исходном')),
  'spontaneous-v3': choice(/являются спонтанными|не заданы общей|После испускания энергия атома меньше/,
    /является индуцированным|Направление распространения совпадает|Энергия атома уменьшается/),
  divergence: calc('мм/м',([a,b],g)=>(g.find(p=>p[0]===b)[1]-g.find(p=>p[0]===a)[1])/(b-a)),
  cavity: choice(/зеркала.*возвращающие/,/вернулась на усиление/),
  beam: links([[/Пятно|Направления/,/расходимость/],[/Спектральная|Частоты/,/монохроматичность/],
    [/фаз|полосы/,/Когерентность/],[/мощность|энергия/,/интенсивность/]]),
  'chapter-scatter-v3': choice((s,_,{v:[n,x,m,y]})=>x*m>n*y?s.startsWith('Доля выше для первой'):
    x*m<n*y&&s.startsWith('У второй больше,')),
  'chapter-levels': calc('эВ',([total,first])=>total-first),
  'chapter-amplify': sequence([/накачку|большинство/,/посылают|вводят/,/растёт|инициирует/,/зеркало/]),
  'chapter-energy': calc('эВ',([n,a,b])=>n*a-n*b)
};

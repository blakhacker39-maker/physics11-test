import { calc, choice, links, ranked } from '../oracle.mjs';

export default {
  'interactions-v2': links([[/орбите|звёзд/,/^Гравитационное/],[/электрона|капель/,/^Электромагнитное/],
    [/Связь нуклонов|Удержание протонов/,/^Сильное/],[/распад|Превращение/,/^Слабое/]]),
  'intensity-scale-v2': calc('порядков',([base],g,_,q)=>{
    const labels = q.match(/по порядку — ([а-яё, ]+)\./u)[1].split(', ');
    const exponents = Object.fromEntries(g.map(([i,k])=>[labels[i-1],k]));
    if (exponents.слабое!==10 || exponents.гравитационное!==38 || exponents.электромагнитное!==2) return NaN;
    const [a,b]=q.match(/порядков (\S+) взаимодействие интенсивнее, чем (\S+)\?/u).slice(1);
    return Math.log10(base**(-exponents[a])/base**(-exponents[b]));
  }),
  unification: choice(/^Электромагнитное и слабое$/, /^Включить также сильное/),
  'reach-v2': choice(/^Гравитационное притяжение|^Сильное взаимодействие.*малый радиус/,/компенсируют друг друга|Тяготение действует и на расстояниях/),
  'chapter-scales-of-matter': choice(/^Электромагнитное, затем сильное/,/^Гравитационное, затем слабое/),
  'chapter-rank-v2': ranked((_,s,{q,v})=>{
    const scale={сильное:1,электромагнитное:1e-2,слабое:1e-10,гравитационное:1e-38};
    const names=[...q.matchAll(/(сильн|электромагнитн|слаб|гравитационн)ого/gu)].map(m=>m[1]+'ое');
    if (names.length!==4 || v.length!==4 || names.some((n,i)=>Math.log10(scale[n])!==v[i])) return NaN;
    const [a,b]=s.toLowerCase().split(' и ').map(label=>scale[label]);
    return q.includes('по убыванию') ? Math.min(a/b,b/a) : Math.max(a/b,b/a);
  }),
  'chapter-history-v3': choice(/теории поля расширило|Квантовые представления понадобились|^Классические расчёты/,
    /Классика сохраняет|явления привели к развитию полевого|потребовалась квантовая теория/)
};

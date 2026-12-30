import { calc, choice, links, ranked, sequence } from '../oracle.mjs';

export default {
  'spare-length': calc('мм',(_,g)=>g.reduce((left,[i,x])=>left+(i===1?10:-10)*x,0)),
  'two-way': choice(/обнаружили.*движения/,/выявили.*колебания/),
  'research-question': choice(/звучание.*ударе/,/размер.*пятна/),
  neighbours: choice(/физики|математика/,/Физика|Математика/),
  categories: links([[/^Шарик/,/^тело/],[/^Стекло/,/вещество/],[/Скат/,/явление/],[/Время/,/величина/]],
    [[/^Ложка/,/^тело/],[/^Алюминий/,/вещество/],[/Нагрев/,/явление/],[/Температура/,/величина/]]),
  'same-material': choice(/^Медный диск и медный кубик$/, /^Восковой и стальной шарики$/),
  properties: choice(/путь|Время/,/Масса|Объём/),
  investigation: sequence([/^Заметить/,/^Предположить/,/^Сравнить/,/^Решить/],
    [/^Заметить/,/^Предположить/,/^С одной/,/^Сопоставить/]),
  isolate: choice(/Светлая и тёмная.*равных/,/разных высот.*одной/),
  'evidence-v2': choice(/появились|стала шире|проступили/,/пересекала|оказался|тень стала короче/),
  'direct-v2': choice(/по линейке|по шкале|по показанию секундомера/,/по обнулённому|по делениям|по линейке/),
  reference: calc('мер',([len,n])=>len*n/(len/2)),
  box: calc('см³',([a,b,c])=>a*b*c),
  notation: links([[/^[mt]$/,/обозначение величины/],[/^\d+$/,/числовое/],[/^[гс]$/,/обозначение единицы/],[/Масса|Время/,/название/]]),
  basic: choice(/ (м|с|кг)$/),
  'custom-scale': calc('м',([a,b])=>a*b/100),
  difference: calc('см',([a,b])=>(1000*a-b)/10),
  'dimension-v2': choice((s,[a,b,c])=>{
    const degree=t=>t.endsWith('см²')?2:t.endsWith('см')?1:0;
    const [l,op,r,,v]=s.match(/(\d+(?: см²?)?) ([:·+−]) (\d+(?: см²?)?) (=) (.+)/u).slice(1);
    if (op==='·') return a*b===c&&degree(l)+degree(r)===degree(v);
    if (op===':') return b*c===a&&degree(l)-degree(r)===degree(v);
    return degree(l)===degree(r)&&degree(l)===degree(v)&&(op==='+'?a+b:a-b)===c;
  }),
  'length-order-v2': ranked(([n],s)=>n*(s.endsWith('мм')?1:s.endsWith('см')?10:1000)),
  'intervals-v2': calc('мл',([a,b,n])=>(b-a)/(n+1)),
  precision: choice((s,[r,d],{v:[length], options})=>r>=length &&
    options.every(z=>{const [limit,price]=z.match(/\d+(?:,\d+)?/g).map(x=>+x.replace(',','.'));return limit<length||d<=price;})),
  'half-step': calc('°C',([a,b,n])=>(b-a)/(2*n)),
  'field-work': links([[/Секундомер|Рулетка/,/средство/],[/Взлёт|Падение/,/явление/],
    [/Длительность|Длина/,/величина/],[/Птица|Отколовшийся/,/тело/]]),
  'fair-test': choice(/Один листок.*одна высота.*секундомеру/,/Одинаковые.*равное время.*термометром/),
  frame: calc('см²',([a,b])=>a*b*10),
  'scale-bound': calc('мл',([a,b,n,k])=>(2*n*k+b-a)/(2*n))
};

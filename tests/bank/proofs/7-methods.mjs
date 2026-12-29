import { calc, choice, links, ranked, sequence } from '../oracle.mjs';

export default {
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
  evidence: choice(/появились|стала шире/,/пересекала|оказался/),
  direct: choice(/по линейке|по шкале/,/по обнулённому|по делениям/),
  reference: calc('мер',([len,n])=>len*n/(len/2)),
  box: calc('см³',([a,b,c])=>a*b*c),
  notation: links([[/^[mt]$/,/обозначение величины/],[/^\d+$/,/числовое/],[/^[гс]$/,/обозначение единицы/],[/Масса|Время/,/название/]]),
  basic: choice(/ (м|с|кг)$/),
  'custom-scale': calc('м',([a,b])=>a*b/100),
  difference: calc('см',([a,b])=>(1000*a-b)/10),
  dimension: choice((s,[a,b,c])=>s.includes('·') ? c===a*b && /см²$/.test(s) :
    s.includes(':') && !s.startsWith(a+' см²') && /\d$/.test(s) && c*b===a),
  'length-order': ranked(([n],s)=>n*(s.endsWith('мм')?1:s.endsWith('см')?10:1000)),
  intervals: calc('мл',([a,b,n])=>(b-a)/(n+1)),
  precision: choice((s,[r,d],{v:[length], options})=>r>=length &&
    options.every(z=>{const [limit,price]=z.match(/\d+(?:,\d+)?/g).map(x=>+x.replace(',','.'));return limit<length||d<=price;})),
  'half-step': calc('°C',([a,b,n])=>(b-a)/(2*n)),
  'field-work': links([[/Секундомер|Рулетка/,/средство/],[/Взлёт|Падение/,/явление/],
    [/Длительность|Длина/,/величина/],[/Птица|Отколовшийся/,/тело/]]),
  'fair-test': choice(/Один листок.*одна высота.*секундомеру/,/Одинаковые.*равное время.*термометром/),
  frame: calc('см²',([a,b])=>a*b*10),
  'scale-bound': calc('мл',([a,b,n,k])=>(2*n*k+b-a)/(2*n))
};

import { calc, choice, links, sequence } from '../oracle.mjs';
export default {
  'inner-sum': calc('Дж',([kinetic,potential])=>kinetic+potential),
  'rest-energy': choice(/Частицы.*двигаться и взаимодействовать/),
  conversion: calc('Дж',([all,other])=>all-other),
  'transfer-only': calc('Дж',([inKJ,outJ])=>(inKJ-outJ/1000)*1000),
  'work-or-heat': choice(/трении|сгибаниях/,/на тёплой плите|в чашке/),
  'thermal-direction': choice((s,_,{v:[a,b]})=>s.startsWith(a>b?'От первого ко второму':'От второго к первому')),
  conduction: choice(/передают энергию соседям/),
  insulation: choice(/войлоке задерживается|волокнах задерживается|Замена части воздуха/,/в мелких порах|Слой замедляет/),
  'conductivity-data': choice((s,_,{v:[a,b]})=>s.includes(a<b?'первый':'второй')&&s.includes('раньше')),
  natural: sequence([/^Слой/,/расширяется/,/поднимается/,/^Место/]),
  'heater-position': choice(/^Внизу.*поднималась/),
  flow: choice(/струя воздуха|Тёплая вода/,/поднимается|Насос/),
  vacuum: choice(/^Излучением/),
  absorber: choice((s,_,{q})=>s.startsWith('Больше')&&s.endsWith(q.match(/(пластина М|полоска К)/)[1])),
  'heat-modes': links([[/Сгибают|сжимают/,/работа/],[/металлическое дно|прутка/,/теплопроводность/],
    [/поднимается/,/конвекция/],[/пустоту|через вакуум/,/излучение/]])
};

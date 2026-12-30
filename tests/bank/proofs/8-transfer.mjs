import { calc, choice, links, sequence } from '../oracle.mjs';
export default {
  'inner-sum': calc('Дж',([kinetic,potential])=>kinetic+potential),
  'rest-energy-v2': choice(/Частицы.*двигаться и взаимодействовать/,/средние энергии теплового движения частиц различаются/),
  conversion: calc('Дж',([all,other])=>all-other),
  'transfer-only': calc('Дж',([inKJ,outJ])=>(inKJ-outJ/1000)*1000),
  'work-or-heat-v2': choice(/трении|сгибаниях|быстром сжатии/,/на тёплой плите|в чашке|горячим песком/),
  'thermal-direction': choice((s,_,{v:[a,b]})=>s.startsWith(a>b?'От первого ко второму':'От второго к первому')),
  'conduction-v2': choice(/передают энергию соседям/,/отдаёт энергию более холодному концу/),
  'insulation-v2': choice(/войлоке задерживается|волокнах задерживается|Замена части воздуха/,/в мелких порах|Слой замедляет/),
  'conductivity-data': choice((s,_,{v:[a,b]})=>s.includes(a<b?'первый':'второй')&&s.includes('раньше')),
  natural: sequence([/^Слой/,/расширяется/,/поднимается/,/^Место/]),
  'heater-position': choice(/^Внизу.*поднималась/),
  'flow-v2': choice(/струя воздуха|Тёплая вода|Течение переносит/,/поднимается|Насос|вентилятором/),
  'vacuum-v2': choice(/^Излучением/,/сократить передачу энергии излучением/),
  'absorber-v2': choice((s,_,{q})=>s.startsWith('Больше')&&s.endsWith(q.match(/(пластина М|полоска К)/)[1])),
  'heat-modes': links([[/Сгибают|сжимают/,/работа/],[/металлическое дно|прутка/,/теплопроводность/],
    [/поднимается/,/конвекция/],[/пустоту|через вакуум/,/излучение/]])
};

import { calc, choice, sequence } from '../oracle.mjs';

export default {
  'water-kit-v2': calc('шариков',([h,o])=>h+o-3*Math.min(Math.floor(h/2),o)),
  identity: choice(/^Сохранить.*состав/,/^Оставить.*состава/),
  discrete: choice(/очень много|распределиться/,/множество|разных пробах/),
  diffusion: choice(/расплывается.*неподвижной/,/Граница.*размывается/),
  warm: choice((s,[n],{v})=>n===Math.max(...v)&&s.endsWith('тепловое движение быстрее')),
  'compare-media': choice(/проникновение|больше времени/,/беспорядочно|без работы/),
  repulsion: choice(/сближении.*преобладает отталкивание/),
  'contact-v2': choice(/Больше частиц.*малом/,/меньше пар частиц сближается/),
  'neighbours-force': choice(/сжатии преобладает отталкивание|растяжении преобладает притяжение/,
    /преобладает притяжение|взаимодействуют слабо/),
  capacity: calc('мл',([capacity,water])=>capacity+water),
  state: choice(/Твёрдое.*форма|Твёрдое.*форму/,/твёрдое тело.*форма/),
  structure: choice(/находятся близко|менять ближайших/,/больших расстояниях|Между столкновениями/),
  clearance: calc('мм',([gap,cm,mm])=>10*cm+gap-mm),
  expansion: choice(/увеличились расстояния/,/расстояние.*больше/),
  liquids: choice((s,[mm],{v:[a,b,c,d]})=>mm===Math.max(b-a,d-c)&&s.includes(b-a>d-c?'первой':'второй')),
  thermometer: calc('°C',([a,b,n,k])=>((n-k)*a+k*b)/n),
  senses: choice(/установившееся.*термометра/,/постоянного.*термометра/),
  zero: calc('°C',([century,level])=>level/century*100),
  'vapour-v2': choice((s,_,{v:[a,b]})=>b>a
    ? /Число.*сохранилось|расстояние.*увеличилось|Состав каждой молекулы/.test(s)
    : /промежутки.*уменьшились|Атомы кислорода сохранились|столько же/.test(s)),
  study: sequence([/^Налить/,/^Термометрами/,/^Одновременно/,/^Сравнить/]),
  'air-water-v2': choice(/промежутки больше.*мешает отталкивание/,/Вода, её частицы уже близки/),
  column: calc('°C',([a,b,h,x])=>x*(b-a)/h)
};

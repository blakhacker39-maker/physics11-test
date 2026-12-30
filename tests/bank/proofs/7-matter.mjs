import { calc, choice, sequence, mapping } from '../oracle.mjs';

export default {
  'expansion-map': mapping((_,r,[a,b],[gap],{q,v:[initial]})=>q.includes('укоротились')?gap-a-b===initial:gap+a+b===initial),
  'neighbour-gap': calc('мм',([n,x,y])=>Math.abs(y/(n-1)-x/(n-1))),
  'diffusion-times': calc('мин',(_,g,form,q)=>{
    const other=q.includes('первом и третьем')?3:2;
    return Math.abs(g.find(([n])=>n===other)[1]-g[0][1]);
  }),
  'water-kit-v2': calc('шариков',([h,o])=>h+o-3*Math.min(Math.floor(h/2),o)),
  identity: choice(/^Сохранить.*состав/,/^Оставить.*состава/),
  discrete: choice(/очень много|распределиться/,/множество|разных пробах/),
  diffusion: choice(/расплывается.*неподвижной/,/Граница.*размывается/),
  warm: choice((s,[n],{v})=>n===Math.max(...v)&&s.endsWith('тепловое движение быстрее')),
  'compare-media-v2': choice(/проникновение|больше времени/,/беспорядочно|без работы/),
  'repulsion-v2': choice(/сближении.*преобладает отталкивание/,/^Притяжение станет сильнее отталкивания/),
  'contact-v3': choice(/Больше частиц.*малом/,/меньше пар частиц сближается/),
  'neighbours-force': choice(/сжатии преобладает отталкивание|растяжении преобладает притяжение/,
    /преобладает притяжение|взаимодействуют слабо/),
  capacity: calc('мл',([capacity,water])=>capacity+water),
  state: choice(/Твёрдое.*форма|Твёрдое.*форму/,/твёрдое тело.*форма/),
  'structure-v2': choice(/находятся близко|менять ближайших/,/больших расстояниях|Между столкновениями/),
  clearance: calc('мм',([gap,cm,mm])=>10*cm+gap-mm),
  expansion: choice(/увеличились расстояния/,/расстояние.*больше/),
  'liquids-v2': choice((s,[mm],{v:[a,b,c,d]})=>mm===Math.max(b-a,d-c)&&s.includes(b-a>d-c?'первой':'второй')),
  thermometer: calc('°C',([a,b,n,k])=>((n-k)*a+k*b)/n),
  'senses-v2': choice(/установившееся.*термометра/,/постоянного.*термометра/),
  zero: calc('°C',([century,level])=>level/century*100),
  'vapour-v2': choice((s,_,{v:[a,b]})=>b>a
    ? /Число.*сохранилось|расстояние.*увеличилось|Состав каждой молекулы/.test(s)
    : /промежутки.*уменьшились|Атомы кислорода сохранились|столько же/.test(s)),
  'study-v2': sequence([/^Налить/,/^Термометрами/,/^Одновременно/,/^Сравнить/],[/^Проверить/,/^Внести/,/^В заданный момент/,/^Сравнить/]),
  'air-water-v3': choice(/промежутки больше.*мешает отталкивание/,/Вода, её частицы уже близки/),
  column: calc('°C',([a,b,h,x])=>x*(b-a)/h)
};

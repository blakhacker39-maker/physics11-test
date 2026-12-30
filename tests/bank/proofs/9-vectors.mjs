import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'axis-reversal':choice((s,[result],{v:[start,end]})=>result+end===start&&s.includes('знак разности')),
  'shifted-origin':calc('м',([t,x,u,y,o,at])=>(at===t?x:at===u?y:NaN)-o),
  'whole-body-clearance':calc('м',([a,b],_,form)=>{
    const [body,exit]=form==='A'?[b,a]:[a,b];
    const rearAtStart=-body;
    return exit-rearAtStart;
  }),
  'model-scale':choice(/на карте его маршрут/,/положение с точностью/),
  'translation-v2': choice(/Кабина|платформа лифта|Сани перемещаются/,/Держатель|Ящик скользит|Книга на ленте/),
  'rigid-test':choice((s,[d],{v:[a,b,t]})=>s.startsWith('Нет')&&d===Math.abs(a-b)&&d>2*t),
  'frame-parts':links([[/Площадка|Вагон/,/Тело отсчёта/],[/Оси|Размеченные/,/Система координат/],
    [/Секундомер|Часы/,/Измеритель времени/],[/Шайба|Шарик/,/Изучаемое тело/]]),
  'different-paths':choice((s,[u,v],{v:[d]})=>u===0&&v===d),
  'relative-track-v2': choice(/описала окружность|начало и конец траектории метки различны/,/снова заняла исходное положение|оказалась в другой точке/),
  'vector-data-v2': choice(/Сила|Скорость/),
  'vector-difference-v2': choice('От В к А','От К к М'),
  'perpendicular-vectors':calc('см',([a,b])=>Math.sqrt(a*a+b*b)),
  'projection-endpoints':calc('см',([a,b])=>b-a),
  'projection-angle':mapping((l,r,[a],[x],{v:[F]})=>close(x,F*Math.cos(a*Math.PI/180))),
  'projection-sum':ranked(([a,b])=>a+b),
  'excess-path':calc('м',(_,g)=>{
    const dist=([x,y],[X,Y])=>Math.hypot(x-X,y-Y);
    return g.slice(1).reduce((s,p,i)=>s+dist(p,g[i]),0)-dist(g[0],g.at(-1));
  }),
  'same-endpoint-v3': choice((s,[x],{v:[d]})=>s.includes('перемещения у них одинаковы')||(x===d&&s.includes('не менее'))),
  'route-constraints':calc('м',([s,d])=>s-(s+d)/2)
};

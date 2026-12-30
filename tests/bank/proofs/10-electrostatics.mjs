import { calc, choice, close, mapping, ranked } from '../oracle.mjs';

const slope = g => (g.at(-1)[1]-g[0][1])/(g.at(-1)[0]-g[0][0]);

export default {
  'line-charge': calc('нКл',([q,n,m],_,form,text)=>(text.includes('заканчиваются')?-m:m)*q/n),
  midpoint: choice(/^Была нулевой, стала направлена вправо, так как оба вклада направлены вправо$/, /^Было направлено влево, стало нулевым, так как равные вклады теперь противоположны$/),
  'probe-support': calc('мН',([weight,tension])=>-(tension-weight)),
  'electron-loss': calc('электронов',([a,,b,,e])=>(b*1e-18-a*1e-18)/(e*1e-19)),
  conserved: choice((s,[q],{v:[a,b,c]})=>q+c===a+b && s.includes('сохранился')),
  'discrete-v2': choice((s,[q],{v:[,,e]})=>close(Math.round(q/e)*e,q)),
  dielectric: calc('мН',([r,F,d,k])=>F*r*r/(k*d*d)),
  'coulomb-order-v2': ranked(([q,r])=>Math.abs(q)/r**2),
  'opposite-sides': choice((s,[v],{v:[f],q})=>v===2*f&&s.includes(q.includes('Слева находится положительный')?'вправо':'влево')),
  probe: choice(/Маленький заряженный.*почти не сдвигающий/,/Уменьшить заряд и размеры/),
  'source-v3': choice(/существует и в отсутствие|вновь внесённым/,/Поле самого шарика осталось прежним|наблюдается отталкивание/),
  'evidence-field-v3': choice(/В Б есть электрическое поле.*в А.*не обнаружена/,/обнаружено в М.*в Н.*скомпенсироваться/),
  'field-slope': calc('Н/Кл',(_,g)=>slope(g)*1e3),
  orthogonal: calc('Н/Кл',([x,y])=>Math.hypot(x,y)),
  'negative-probe': mapping((s,t,[q],[f],{v:[e]})=>f/q===e),
  tangent: choice(/^на юг, против/,/^на восток, против/),
  'field-sketch-v2': choice(/не пересекаются|от плюса к минусу|силе на положительный/,
    /Стрелки указывают к заряду|густота линий выше|направление одной линии однозначно/),
  'density-rank-v2': ranked(([n,d])=>n/d),
  potential: calc('В',([q,w])=>w/q),
  path: choice((s,[x],{v:[w,y]})=>x+y===w&&s.includes('не зависит')),
  equipath: mapping((s,t,[d],[w],{q,v:[,f]})=>{
    const same=q.includes('вправо')?'вправо':'вверх';
    return w===f*d*(s.includes('поперёк') ? 0 : s.includes(same) ? 1 : -1);
  }),
  'voltage-gradient': calc('В/м',(_,g)=>Math.abs(slope(g))*100),
  'zero-shift': choice((s,[u],{v:[a,b,k]})=>/^Работа поля/.test(s) || s.startsWith('Новое напряжение')&&u===(a+k)-(b+k)),
  displacement: choice((s,[u],{v:[e,x]})=>u*100===e*x&&s.includes('проекция')),
  'cap-slope': calc('мкФ',(_,g)=>slope(g)),
  isolated: choice(/^Заряд прежний.*уменьшилось втрое/,/^Заряд удвоился.*прежнее/),
  plates: ranked(([S,d])=>S/d),
  discharge: calc('мкДж',([c,a,b])=>c*(a+b)*(a-b)/2),
  stored: choice(/^Энергия удвоилась, сохраняется заряд/,/^Энергия уменьшилась вдвое, сохраняется напряжение/),
  'energy-map': mapping((s,t,[q,u],[w])=>2*w===q*u),
  'chapter-contact': choice((s,[x],{v:[p,q]})=>2*x===p+q&&s.includes('отталкивание')),
  'chapter-probe': choice((s,[g],{v:[q,f,r]})=>s.startsWith('Линия') ?
    s.includes(f/q>0?'вправо':'влево') : g*q===r*f),
  'chapter-drop': calc('мкДж',([q,a,b],g)=>q*(a-b)*slope(g)),
  'chapter-recharge': calc('мкДж',([u],g)=>u*(u*slope(g))/2)
};

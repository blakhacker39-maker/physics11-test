import { calc, choice, close, ranked, mapping } from '../oracle.mjs';

export default {
  'length-systems': mapping((label,_,[given],[candidate],{v:[speed]})=>{
    const [own,lab] = label.startsWith('Собственная') ? [given,candidate] : [candidate,given];
    return lab<own && close(lab**2+(speed*own)**2,own**2);
  }),
  'relative-speed': calc('м/с',([w],g)=>(g[2][1]-g[0][1])/(g[2][0]-g[0][0])-w),
  interferometer: choice(/различие времён.*не обнаружено/,/Положение полос/),
  'galileo-v2': choice(/^Промежуток времени|^Изменение вектора|^Длина вагона/,
    /^Расстояние между|^Разность векторов|^Время от начала/),
  'proper-time': choice((s,[dt],{v:[r,t]})=>close(dt*dt+t*t*r*r,t*t)&&s.includes('в системе маяка')),
  contract: calc('м',([b,l])=>Math.sqrt(l*l-(b*l)**2)),
  'postulates-v2': choice((s,_,{q})=>s.includes('проекция')?
    s.endsWith(q.includes('назад')?'−c':'+c'):/одинаков|один и тот же/.test(s)),
  'rest-v2': calc('нг',([kJ,c])=>kJ*1000*1e12/(c*1e8)**2),
  'limit-v2': choice(/Скорость меньше c.*уменьшаются/,/ниже c.*наклон.*уменьшается/),
  'heat-mass-v2': ranked(([received,out])=>received-out),
  'chapter-signals': choice((s,[u],{v:[a,b]})=>s.endsWith(' и c')&&u-b===a),
  'chapter-clock': calc('мкс',([b,n,T])=>n*T/Math.sqrt((1-b)*(1+b))),
  'chapter-store': calc('кДж',([a,b,c],g)=>{
    const mass=t=>g.find(([x])=>x===t)[1]*1e-12;
    return (mass(b)-mass(a))*(c*1e8)**2/1e3;
  })
};

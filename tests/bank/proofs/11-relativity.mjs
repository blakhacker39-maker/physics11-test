import { calc, choice, close, ranked } from '../oracle.mjs';

export default {
  'relative-speed': calc('м/с',([w],g)=>(g[2][1]-g[0][1])/(g[2][0]-g[0][0])-w),
  interferometer: choice(/различие времён.*не обнаружено/,/Положение полос/),
  galileo: choice(/^Промежуток времени|^Изменение вектора скорости/),
  'proper-time': choice((s,[dt],{v:[r,t]})=>close(dt*dt+t*t*r*r,t*t)&&s.includes('в системе маяка')),
  contract: calc('м',([b,l])=>Math.sqrt(l*l-(b*l)**2)),
  postulates: choice(/модуль равен c$/),
  rest: calc('нг',([kJ,c])=>kJ*1000*1e12/(c*1e8)**2),
  limit: choice(/Скорость меньше c.*уменьшаются/),
  'heat-mass': ranked(([received,out])=>received-out),
  'chapter-signals': choice((s,[u],{v:[a,b]})=>s.endsWith(' и c')&&u-b===a),
  'chapter-clock': calc('мкс',([b,n,T])=>n*T/Math.sqrt((1-b)*(1+b))),
  'chapter-store': calc('кДж',([a,b,c],g)=>{
    const mass=t=>g.find(([x])=>x===t)[1]*1e-12;
    return (mass(b)-mass(a))*(c*1e8)**2/1e3;
  })
};

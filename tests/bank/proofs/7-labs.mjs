import { calc, choice, close, mapping, ranked } from '../oracle.mjs';
export default {
  'practical-displacement-map': mapping((_,r,[n,final],[volume],{v:[start]})=>start+n*volume===final),
  'practical-speed-order': ranked(([s,t])=>s/(100*t)),
  'lab-scale': calc('мм',([a,b,n,k])=>10*((n-k)*a+k*b)/n),
  'lab-limit': choice((s,[x],{v:[,,,n,m]})=>s.includes(n>m?'первой':'второй')&&x===5/Math.max(n,m)),
  'lab-ruler': calc('см',([L,k,a,b])=>L*k+b-a),
  'lab-span-v2': choice((s,[x],{v:[n,a,m,b]})=>x===n*a&&x===m*b&&s.includes('Оба')),
  'lab-displace': calc('см³',([a,n,b])=>(b-a)/n),
  'lab-meniscus-v2': choice(/высоте глаз|убрать прилипшие|Дождаться покоя/,
    /остался.*пузырь|выплеснулась|Часть гайки оставили/),
  'lab-track': calc('см/с',([d,a,b])=>d/(b-a)),
  'lab-slope': choice((s,[x],{v:[L,a,b]})=>/^Средняя/.test(s)&&close(x*a*b,L*(a-b))),
  'lab-density': calc('г/см³',([a,b,V,W])=>(a+b)/(W-V)),
  'lab-wet': choice(/больше из-за завышенной массы/,/Меньше из-за завышенного объёма/),
  'lab-friction': calc('Н',(_,g)=>g.reduce((a,[,v])=>a+v,0)/g.length),
  'lab-surfaces': choice((s,[x],{v:[n]})=>s.startsWith('Равномерное скольжение')&&x===n),
  'practical-length': calc('см',([k,L,n,m,d])=>Math.abs(k*m*d-L*n)/k),
  'practical-volume': choice((s,[v,d],{v:[x,y,z,m,a,b]})=>v===x*y*z&&v===b-a&&v*d===m),
  'practical-speed-v3': choice((s,_,{v:[L,a,b]})=>L/a!==L/b&&s.includes('разное время'),
    (s,_,{v:[t,L,u,D]})=>L*u!==D*t&&s.includes('разные пути'))
};

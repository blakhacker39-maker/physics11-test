import { calc, choice, close, mapping, ranked } from '../oracle.mjs';

export default {
  'practical-water-map': mapping((_,r,[m,t],[heat],{v:[c]})=>m*t*c===heat*1000),
  'practical-resistance-order': ranked(([i,U],_,{g})=>1000*U/g.find(([n])=>n===i)[1]),
  'lab-water':calc('Дж',([m,h,c,t,k])=>m*k/1000*(h+c-2*t)),
  'lab-water-loss':choice((s,[d],{v:[a,b]})=>s.includes('вместе получили')&&close(d+b,a)),
  'lab-metal':calc('Дж/(кг·°C)',([m,t,M,T,f,c])=>m*c*(f-t)/(M*(T-f)),1),
  'lab-capacity-bias-v2': choice((s,[q,x],{v:[w,k]})=>s.startsWith('Результат занижен')&&q===w+k&&x===w),
  'lab-ammeter':calc('мА',([a,b,n,k])=>Math.min(a,b)*k/n),
  'lab-polarity-v2': choice(/стало противоположным|Ток по-прежнему входит|остаётся включённым последовательно/,
    /развернуть стрелку|поменять местами соединения|без разветвления/),
  'lab-resistance':calc('Ом',([U,I,r])=>Math.abs(1000*U/I-r)),
  'lab-meter-effect-v2': choice((s,_,{v:[u,r,i]})=>u/i<u/r&&s.includes('уменьшится, делитель станет больше'),
    (s,_,{v:[i,u,v]})=>v/i>u/i&&s.includes('числитель стал больше')),
  'lab-series':calc('мВ',([a,b,m])=>Math.abs(a+b-m)*1000),
  'lab-serial-test':choice((s,[i,j,a,b],{v:[U]})=>i===j&&a+b===U),
  'lab-parallel':calc('Ом',([i,j,u])=>1000*u/(i+j)),
  'lab-branch-test':choice((s,[x],{v:[i,j,U]})=>/общей части/.test(s)?x===i+j:x===U),
  'lab-screen':calc('дптр',([a,b])=>100/(b-a)),
  'lab-focus-v4': choice(/Первый, лучи от каждой далёкой точки почти параллельны/,/Во втором опыте.*почти параллельны/),
  'practical-balance':calc('Дж/(кг·°C)',([a,b,m,t,f])=>1000*(a+b)/m/(t-f)),
  'practical-meters-v2': calc('Ом',([n,k,U])=>1000*U/n/k),
  'practical-topology':choice((s,_,{v:[a,b,x,y]})=>x===a+b&&close(1/y,1/a+1/b)
    ? s.startsWith('Сначала последовательно') : y===a+b&&close(1/x,1/a+1/b)&&s.startsWith('Сначала параллельно')),
  'practical-lenses':calc('дптр',([a,b,c,d])=>100/(b-a)-100/(d-c))
};

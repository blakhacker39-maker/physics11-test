import { calc, choice, mapping, ranked } from '../oracle.mjs';

export default {
  'level-change': choice(/^Прирост один и тот же.*подъём над столом одинаков$/, /^Они равны.*промежуток между полками один$/),
  'power-claims': choice((s,_,{v:[a,b,c,d],q})=>{
    const [x,t,y,u] = q.includes('двигатель') ? [a,b,c,d] : [b,a,d,c];
    return x*u===y*t ? /^Нет, работа и время/.test(s) : x*u<y*t && /^Да, работа выросла/.test(s);
  }),
  'efficiency-loss': choice((s,_,{q,v:[shared,x,y]})=>{
    const [u1,u2,l1,l2]=q.includes('подъёмника')?[shared,shared,x,y]:[x,y,shared,shared];
    return u1*l2>u2*l1 ? /^У первого выше.*меньших затрат/.test(s) : /^У второго выше.*меньшую долю/.test(s);
  }),
  along: calc('Дж',([F,a,b])=>(b-a)*F*1000),
  'sign-work-v2': choice((s,[n],{v:[x,F]})=>s.includes('равна нулю')||(/^Работа тяги/.test(s)?n===F*x:/^Работа трения/.test(s)&&n===-F*x)),
  'braking-work': calc('Дж',([x,F])=>-F*x/100),
  useful: calc('%',([A,l])=>100-l/(A*10)),
  input: calc('Дж',([p,k])=>100*p/k),
  machines: ranked(([u,A])=>u/A),
  'power-plot': calc('Вт',([a,b],g)=>1000*(g.at(-1)[1]-g[1][1])/(b-a)),
  motor: calc('Н',([v,N])=>3600*N/v),
  'motor-time': mapping((l,r,[t],[A],{v:[N]})=>A===N*60*t),
  kinetic: calc('Дж',([m,v])=>m*v*v/2000),
  'velocity-square-v2': choice((s,[n],{v:[a,b]})=>n*a*a===b*b&&/квадрату отношения/.test(s)),
  'stop-force': calc('Н',([m,v,x])=>m*v*v/(2*x)),
  'stored-v2': choice(/Поднимают противовес|Сжимают первоначально|Изгибают упругую/,
    /Растягивают|Поднимают груз|Сжимают пружину/),
  interaction: choice(/положение частей/,/положения груза и Земли/),
  'lift-order': calc('Дж',([a,b])=>a+b),
  'zero-level': calc('Дж',([m,h,y,g])=>m*g*(h-y)/100),
  centre: calc('Дж',([H,m,a,g])=>(2*H+a)*m*g/200),
  'deformation-v2': ranked(([x,y],_,{v:[l]})=>Math.abs(l+x-y)),
  fall: calc('Дж',([m,a,b,g])=>g*m*a-g*m*b),
  'exchange-energy': calc('Дж',([x],g)=>g[0][1]-g.find(([d])=>d===x)[1]),
  dissipation: choice((s,[n],{v:[E,K,U]})=>n+K+U===E&&/трения/.test(s)),
  climb: calc('м',([v,g])=>v*v/(2*g)),
  'lift-performance': calc('Вт',([F,d,t,k])=>F*(d/t)*k/100),
  'double-demand-v2': calc('раз',([m,v,M,u])=>(M/m)*(u/v)**2),
  'spring-release-v2': choice(/Кинетическая.*растёт|Потенциальная.*убывает|Сумма энергий.*сохраняется/,
    /Потенциальная.*увеличивается|Кинетическая.*уменьшается|Сумма энергий.*сохраняется/),
  'two-heights-v2': calc('м/с',([a,b,g])=>Math.sqrt(2*g*(a-b)))
};

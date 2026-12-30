import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'rebound':calc('Н·с',([m,u,v])=>-(v+u)*m/1000),
  'impact-time':mapping((l,r,[F],[p],{v:[t]})=>close(1000*p,F*t)),
  'system-boundary':choice((s,[p],{v:[m,u,M,w]})=>s.includes('друг с другом')||
    (p===m*u-M*w&&s.includes('вправо'))),
  'coupling':calc('м/с',([a,u,b,v])=>u-b*(v+u)/(a+b)),
  'separation':choice((s,[w],{v:[m,v,M]})=>s.startsWith('Вправо')&&M*w===m*v),
  'isolation':choice(/всё время направлены вертикально|импульс внешних сил меньше допуска/),
  'oblique-work':calc('Дж',([s,F,angle])=>F*s*Math.cos(angle*Math.PI/180)),
  'power-speed':calc('кВт',([v,F])=>F*v/3600),
  'perpendicular-work':choice(/тяжести|Нормальная/),
  'elastic-change':calc('Дж',([k,a,b])=>k*(a+b)*(b-a)/20000),
  'zero-level':choice((s,[Q],{v:[m,H,h,g]})=>Q===m*g*h&&s.startsWith('Обе энергии уменьшатся')),
  'gravity-work':ranked(([a,b])=>a-b),
  'kinetic-work':calc('Дж',([m,u,v])=>m*(u+v)*(v-u)/2000),
  'kinetic-scaling':mapping((l,r,ns,[y])=>{
    const [m,v]=l.split(', '), coef=s=>Number(s.match(/[0-9]+/)?.[0]||1)**(s.includes('/')?-1:1);
    return close(coef(m)*coef(v)**2,coef(r));
  }),
  'full-ledger':choice((s,[E,T],{v:[k,u,w]})=>E===k+u&&T-E===w),
  'energy-loss':calc('Дж',([m,h,v,g])=>m*(g*h-v**2/2)),
  'fall-exchange':calc('м/с',([H,h,g])=>Math.sqrt(2*g*H-2*g*h)),
  'energy-graph':choice((s,[t,x],{g})=>s.includes('увеличилась')?
    t===g[1][0]&&x===g[0][1]-g[1][1]:s.includes('осталась прежней')),
  'loss-coupling':calc('Дж',([m,v,M])=>v**2/(2*(1/m+1/M))),
  'lifting-power':calc('Вт',([t,m,h,Q,g])=>(m*g*h+Q)/t),
  'spring-cart':choice((s,[A,v],{v:[m,x,k]})=>close(2*A,m*v*v)&&close(A*20000,k*x*x)),
  'longer-cushion':choice((s,[x],{v:[m,v]})=>s.startsWith('Работа')?2*x===-m*v*v:
    s.startsWith('Модуль импульса')&&x===m*v)
};

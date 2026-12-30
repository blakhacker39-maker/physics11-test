import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'reverse-time':calc('с',([v,a])=>Math.abs(v)/a),
  'reverse-interval-v2': choice((s,[t],{g})=>{
    const [[x,u],[y,v],[z,w]]=g;
    const a=(w-u)/(z-x);
    if (s.startsWith('Проекция')) return close(v,u+a*(y-x))&&(s.includes('положительна')?a>0:a<0);
    if (s.startsWith('До ')) return t===y&&v===0&&(s.includes('положительном')?u>0:u<0);
    if (s.startsWith('После')) return t===y&&v===0&&a*w>0;
    if (s.startsWith('При t')) return a===0;
    return u*w>0;
  }),
  'new-speed-v2': ranked(([u,a],s,{v:[t]})=>u+a*t),
  'last-second':calc('м',([a,t])=>a*(t-0.5)),
  'motion-shift':choice((s,[p],{v:[_,x,u,a,t]})=>2*(p-x)===(u+(u+a*t))*t),
  'vertex-data-v2': choice((s,[x],{g:[[t,a],[u,b],[w,c]]})=>{
    if (s.startsWith('Разворот')) return x===b&&(b-a)*(c-b)<0;
    if (s.startsWith('Проекция')) return a===c;
    if (s.startsWith('Путь составил')) return x===Math.abs(b-a)+Math.abs(c-b);
    if (s.startsWith('Всё время')) return a<b&&b<c;
    return a===b&&b===c;
  }),
  'rpm':calc('рад/с',([n,pi])=>pi*n/30),
  'two-marks-v2': choice((s,[n],{v:[a,b]})=>/^(Периоды|Частота)|обе точки поворачиваются/.test(s)||
    s.includes('линейной')&&n*a===b),
  'periods':mapping((l,r,[t],[T],{v:[n]})=>n*T===t),
  'normal-speed':calc('м',([v,a])=>v**2/a),
  'normal-direction-v2': choice(/^влево, к центру/,/^вверх, к центру/),
  'centripetal-order-v2': ranked(([r,w])=>(r*w)**2/r),
  'camera-v2': choice(/^Положение метки на ободе.*основанием/,/^По изменению направления на неподвижный столб/),
  'map-sum':calc('м',([x,y,z])=>Math.hypot(x-z,y)),
  'passing-graph-v2': calc('с',([_,x,v],[[t,a],[u,b]])=>(a-x)/(v-(b-a)/(u-t))),
  'closed-run-v2': choice((s,[v],{v:[t,d]})=>{
    if (s.includes('второго меньше')) return d/t<v;
    return s.startsWith('У обоих')?t*v===d:s.includes('перемещения нулевая');
  }),
  'drift-direction':choice((s,[x,y],{v:[u,v]})=>s.includes('против')&&x===u&&x*x+y*y===v*v),
  'turn-graph':choice((s,[p,l],{v:[x],g})=>{
    const dx=g.slice(1).map(([t,v],i)=>(t-g[i][0])*(g[i][1]+v)/2);
    return p===x+dx[0]+dx[1]&&l===dx.map(Math.abs).reduce((a,b)=>a+b);
  }),
  'same-belt-v2': choice((s,_,{v:[r,R,k],q})=>{
    const radius=q.includes('точки меньшего колеса')?r/R:R/r;
    const factor=/скорости движения|линейной скорости/.test(s)?1:
      /^(Время|Путь|Период)/.test(s)?radius:1/radius;
    return close(factor,k);
  })
};

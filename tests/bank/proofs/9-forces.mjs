import { calc, choice, close, links, mapping, ranked, sequence } from '../oracle.mjs';

export default {
  'radial-resultant':choice((s,_,{q})=>{
    const toward=q.includes('восточной точке')?'На запад':q.includes('северной точке')?'На юг':null;
    return Boolean(toward)&&s.startsWith(toward)&&s.includes('ускорение');
  }),
  'force-free-v2': choice((s,[u],{v:[v],q})=>u===v&&s.includes(q.includes('на юг')?'на юг':'на восток')),
  'reference-inertia':choice((s,_,{q})=>s.includes('остаётся нулевой')||
    (s.includes('шайба начинает двигаться')&&s.endsWith(q.includes('вперёд')?'назад':'влево'))),
  'equilibrant':calc('Н',([p,n])=>-(p-n)),
  'mass-compare':calc('г',([m,f,F])=>F/(f/m)),
  'equal-accel':choice((s,[x],{v:[a,b]})=>s.startsWith('Вторая')&&x*a===b),
  'mass-properties':choice((s,[x],{v:[a,b,k]})=>/с образцом/.test(s)?x===a+b:/Показание.*уменьшится/.test(s)&&x===k),
  'resultant':calc('м/с²',([m,p,n])=>1000*(p-n)/m),
  'mass-from-slope':calc('кг',(_,[,[x,y],[X,Y]])=>(X-x)/(Y-y)),
  'rescale-force':mapping((l,r,[f=1],[a=1],{v:[p]})=>close(f/p,r.includes('/')?1/a:a)),
  'action-partner':choice(/^Книга действует на стол.*вниз/,/^Груз тянет пружину.*вниз/),
  'unequal-inertia':calc('м/с²',([m,M,a])=>-a/(M/m)),
  'galileo-v2': choice(/одинаковых внутренних условиях|Законы механики одинаковы/,/в обоих случаях мяч падает вертикально|по времени падения внутри каюты эти режимы не различить/iu),
  'loaded-length':calc('Н/м',([a,b,F])=>F*100/(b-a)),
  'signed-hooke':mapping((l,r,[x],[F],{v:[k]})=>100*F+k*x===0),
  'elasticity-range-v3': choice((s,[k],{v:[f,F,x,y,r]})=>{
    if (s.includes('Н/м')) return k*x===1000*f;
    if (s.startsWith('Первые')||s.startsWith('В обоих случаях')) return f*y===F*x;
    if (s.startsWith('Одно значение')) return f*y!==F*x;
    if (s.includes('есть остаточная')) return r>0;
    return s.includes('остаточного удлинения нет')&&r===undefined;
  }),
  'static-limit':choice((s,[x],{v:[limit,f]})=>f<limit&&x===f&&s.includes('влево')),
  'sliding-after-load':calc('Н',([n,f,N])=>N*f/n),
  'relative-drag':choice((s,[v],{v:[u,w]})=>s.includes('влево со скоростью')?v===u-w:s.endsWith('направлено вправо')&&u>w)
};
